import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ProjectSummary } from '../types';

export function useProjectList() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);

  // Naming Modal State
  const [isNamingModalOpen, setIsNamingModalOpen] = useState(false);
  const [namingModalMode, setNamingModalMode] = useState<'create' | 'rename'>('create');
  const [tempProjectName, setTempProjectName] = useState('');
  const [targetRenameId, setTargetRenameId] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    try {
      const data = await fetch('/api/creative-projects').then(r => r.json());
      setProjects(data);
    } catch (err) {
      console.error('Failed to fetch projects:', err);
    }
  }, []);

  React.useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleCreateProject = () => {
    setNamingModalMode('create');
    setTempProjectName('');
    setIsNamingModalOpen(true);
  };

  const handleRenameProject = (id: string, currentName: string) => {
    setNamingModalMode('rename');
    setTempProjectName(currentName);
    setTargetRenameId(id);
    setIsNamingModalOpen(true);
  };

  const handleConfirmNaming = async () => {
    if (!tempProjectName.trim()) return;

    if (namingModalMode === 'create') {
      try {
        const res = await fetch('/api/creative-projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: tempProjectName.trim() }),
        });
        const newProject = await res.json();
        await fetchProjects();
        setIsNamingModalOpen(false);
        setTempProjectName('');
        navigate(`/projects/${newProject.id}/brief`);
      } catch (err) {
        console.error('Failed to create project:', err);
      }
      return;
    }

    if (namingModalMode === 'rename' && targetRenameId) {
      try {
        await fetch(`/api/creative-projects/${targetRenameId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: tempProjectName.trim() }),
        });
        setProjects(prev =>
          prev.map(p => p.id === targetRenameId ? { ...p, name: tempProjectName.trim() } : p)
        );
      } catch (err) {
        console.error('Failed to rename project:', err);
      }
    }

    setIsNamingModalOpen(false);
    setTempProjectName('');
    setTargetRenameId(null);
  };

  return {
    projects,
    setProjects,
    fetchProjects,
    isNamingModalOpen,
    setIsNamingModalOpen,
    namingModalMode,
    tempProjectName,
    setTempProjectName,
    handleCreateProject,
    handleRenameProject,
    handleConfirmNaming,
  };
}
