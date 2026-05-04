import React, { createContext, useContext } from 'react';
import { useProjectList } from '../hooks/useProjectList';
import type { ProjectSummary } from '../types';

type ProjectListContextValue = {
  projects: ProjectSummary[];
  setProjects: React.Dispatch<React.SetStateAction<ProjectSummary[]>>;
  fetchProjects: () => Promise<void>;
  isNamingModalOpen: boolean;
  setIsNamingModalOpen: (v: boolean) => void;
  namingModalMode: 'create' | 'rename';
  tempProjectName: string;
  setTempProjectName: (v: string) => void;
  handleCreateProject: () => void;
  handleRenameProject: (id: string, currentName: string) => void;
  handleConfirmNaming: () => void;
};

const ProjectListContext = createContext<ProjectListContextValue | null>(null);

export function ProjectListProvider({ children }: { children: React.ReactNode }) {
  const value = useProjectList();
  return <ProjectListContext.Provider value={value}>{children}</ProjectListContext.Provider>;
}

export function useProjectListContext() {
  const ctx = useContext(ProjectListContext);
  if (!ctx) throw new Error('useProjectListContext must be used within ProjectListProvider');
  return ctx;
}
