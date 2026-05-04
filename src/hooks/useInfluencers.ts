import React, { useState } from 'react';
import type { AIInfluencer, CreatorPersona } from '../types';
import { generateInfluencerImage } from '../lib/gemini';

type ProjectOption = {
  id: string;
  name: string;
  status?: string;
};

type CategoryOption = {
  id: string;
  name: string;
  code: string;
};

function personaToInfluencer(p: CreatorPersona): AIInfluencer {
  return {
    id: p.id,
    name: p.displayName,
    description: p.biography || '',
    imageUrl: p.imageUrl || '',
    createdAt: new Date(p.createdAt).getTime(),
    trustRole: p.trustRole || undefined,
    personaType: p.personaType || undefined,
    locale: p.locale || undefined,
    categoryIds: p.categoryIds || [],
    voiceModulation: p.voiceProfile?.modulation || undefined,
    accent: p.voiceProfile?.accent || undefined,
    emotionalRange: p.voiceProfile?.emotionalRange || undefined,
    aspectRatio: p.aspectRatio || undefined,
    mood: p.mood || undefined,
  };
}

export function useInfluencers() {
  const [influencers, setInfluencers] = useState<AIInfluencer[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [influencerView, setInfluencerView] = useState<'list' | 'create'>('list');

  const [infName, setInfName] = useState('');
  const [infDescription, setInfDescription] = useState('A 25-year-old Asian woman with long straight black hair, wearing trendsetter casual clothes in a modern living room');
  const [infMood, setInfMood] = useState('Friendly and energetic');
  const [infVoice, setInfVoice] = useState('Natural');
  const [infAccent, setInfAccent] = useState('American');
  const [infEmotionalRange, setInfEmotionalRange] = useState('Energetic');
  const [infAspectRatio, setInfAspectRatio] = useState('1:1');
  const [infTrustRole, setInfTrustRole] = useState('recommender');
  const [infPersonaType, setInfPersonaType] = useState('ai_generated');
  const [infLocale, setInfLocale] = useState('en-US');
  const [infCategoryId, setInfCategoryId] = useState('');
  const [infGeneratedImage, setInfGeneratedImage] = useState<string | null>(null);
  const [isGeneratingInfluencer, setIsGeneratingInfluencer] = useState(false);
  const [selectedInfluencerId, setSelectedInfluencerId] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const [pickerInfluencerId, setPickerInfluencerId] = useState<string | null>(null);
  const [targetProjectId, setTargetProjectId] = useState('');
  const [projectAssignError, setProjectAssignError] = useState<string | null>(null);

  const handleResetInfluencerForm = () => {
    setSelectedInfluencerId(null);
    setInfName('');
    setInfDescription('A 25-year-old Asian woman with long straight black hair, wearing trendsetter casual clothes in a modern living room');
    setInfMood('Friendly and energetic');
    setInfVoice('Natural');
    setInfAccent('American');
    setInfEmotionalRange('Energetic');
    setInfAspectRatio('1:1');
    setInfTrustRole('recommender');
    setInfPersonaType('ai_generated');
    setInfLocale('en-US');
    setInfCategoryId('');
    setInfGeneratedImage(null);
    setGenError(null);
  };

  const handleGenerateInfluencer = async () => {
    setIsGeneratingInfluencer(true);
    setGenError(null);
    try {
      const imageUrl = await generateInfluencerImage(infDescription, infAspectRatio);
      setInfGeneratedImage(imageUrl);
    } catch (error: any) {
      setGenError(error.message);
    } finally {
      setIsGeneratingInfluencer(false);
    }
  };

  const handleEditInfluencer = (inf: AIInfluencer) => {
    setSelectedInfluencerId(inf.id);
    setInfName(inf.name);
    setInfDescription(inf.description);
    setInfMood(inf.mood || 'Friendly and energetic');
    setInfVoice(inf.voiceModulation || 'Natural');
    setInfAccent(inf.accent || 'American');
    setInfEmotionalRange(inf.emotionalRange || 'Energetic');
    setInfAspectRatio(inf.aspectRatio || '1:1');
    setInfTrustRole(inf.trustRole || 'recommender');
    setInfPersonaType(inf.personaType || 'ai_generated');
    setInfLocale(inf.locale || 'en-US');
    setInfCategoryId(inf.categoryIds?.[0] || '');
    setInfGeneratedImage(inf.imageUrl);
    setInfluencerView('create');
  };

  const handleSaveInfluencer = async () => {
    if (!infGeneratedImage || !infName) return;

    const personaData = {
      displayName: infName,
      biography: infDescription,
      imageUrl: infGeneratedImage,
      voiceModulation: infVoice,
      accent: infAccent,
      emotionalRange: infEmotionalRange,
      mood: infMood,
      trustRole: infTrustRole,
      personaType: infPersonaType,
      locale: infLocale || null,
      aspectRatio: infAspectRatio,
      categoryIds: infCategoryId ? [infCategoryId] : [],
    };

    try {
      if (selectedInfluencerId) {
        await fetch(`/api/creator-personas/${selectedInfluencerId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(personaData),
        });
        setInfluencers(prev => prev.map((inf) => (
          inf.id === selectedInfluencerId
            ? {
                ...inf,
                name: infName,
                description: infDescription,
                imageUrl: infGeneratedImage,
                voiceModulation: infVoice,
                accent: infAccent,
                emotionalRange: infEmotionalRange,
                mood: infMood,
                trustRole: infTrustRole,
                personaType: infPersonaType,
                locale: infLocale,
                aspectRatio: infAspectRatio,
                categoryIds: infCategoryId ? [infCategoryId] : [],
              }
            : inf
        )));
      } else {
        const res = await fetch('/api/creator-personas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(personaData),
        });
        const created = await res.json();
        const newInfluencer: AIInfluencer = {
          id: created.id,
          name: infName,
          description: infDescription,
          imageUrl: infGeneratedImage,
          createdAt: Date.now(),
          trustRole: infTrustRole,
          personaType: infPersonaType,
          locale: infLocale,
          categoryIds: infCategoryId ? [infCategoryId] : [],
          voiceModulation: infVoice,
          accent: infAccent,
          emotionalRange: infEmotionalRange,
          aspectRatio: infAspectRatio,
          mood: infMood,
        };
        setInfluencers(prev => [newInfluencer, ...prev]);
      }

      setInfluencerView('list');
      handleResetInfluencerForm();
    } catch (err) {
      console.error('Failed to save persona:', err);
    }
  };

  const handleDeleteInfluencer = async (id: string) => {
    try {
      await fetch(`/api/creator-personas/${id}`, { method: 'DELETE' });
      setInfluencers(prev => prev.filter((inf) => inf.id !== id));
    } catch (err) {
      console.error('Failed to delete persona:', err);
    }
  };

  const handleOpenProjectPicker = (inf: AIInfluencer) => {
    setProjectAssignError(null);
    setPickerInfluencerId(inf.id);
    setTargetProjectId((prev) => prev || projects[0]?.id || '');
  };

  const handleCloseProjectPicker = () => {
    setPickerInfluencerId(null);
    setProjectAssignError(null);
  };

  const handleConfirmUseInProject = async () => {
    if (!pickerInfluencerId || !targetProjectId) {
      setProjectAssignError('Select a project to attach this persona.');
      return;
    }

    try {
      const res = await fetch(`/api/creative-projects/${targetProjectId}/personas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creatorPersonaId: pickerInfluencerId, role: 'primary' }),
      });
      if (!res.ok) throw new Error('Failed to attach persona to project');
      handleCloseProjectPicker();
    } catch (err: any) {
      console.error('Failed to attach persona to project:', err);
      setProjectAssignError(err.message || 'Failed to attach persona to project.');
    }
  };

  React.useEffect(() => {
    fetch('/api/creator-personas')
      .then(res => res.json())
      .then((data: CreatorPersona[]) => setInfluencers(data.map(personaToInfluencer)))
      .catch(err => console.error('Failed to fetch personas:', err));

    fetch('/api/creative-projects')
      .then(res => res.json())
      .then((data: ProjectOption[]) => {
        setProjects(data);
        setTargetProjectId(data[0]?.id || '');
      })
      .catch(err => console.error('Failed to fetch projects:', err));

    fetch('/api/product-categories')
      .then(res => res.json())
      .then((data: CategoryOption[]) => setCategories(data))
      .catch(err => console.error('Failed to fetch categories:', err));
  }, []);

  return {
    influencers,
    setInfluencers,
    projects,
    categories,
    influencerView,
    setInfluencerView,
    infName,
    setInfName,
    infDescription,
    setInfDescription,
    infMood,
    setInfMood,
    infVoice,
    setInfVoice,
    infAccent,
    setInfAccent,
    infEmotionalRange,
    setInfEmotionalRange,
    infAspectRatio,
    setInfAspectRatio,
    infTrustRole,
    setInfTrustRole,
    infPersonaType,
    setInfPersonaType,
    infLocale,
    setInfLocale,
    infCategoryId,
    setInfCategoryId,
    infGeneratedImage,
    setInfGeneratedImage,
    isGeneratingInfluencer,
    selectedInfluencerId,
    genError,
    pickerInfluencerId,
    targetProjectId,
    setTargetProjectId,
    projectAssignError,
    handleGenerateInfluencer,
    handleEditInfluencer,
    handleResetInfluencerForm,
    handleSaveInfluencer,
    handleDeleteInfluencer,
    handleOpenProjectPicker,
    handleCloseProjectPicker,
    handleConfirmUseInProject,
  };
}
