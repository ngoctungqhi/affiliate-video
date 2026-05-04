import React, { createContext, useContext } from 'react';
import { useInfluencers } from '../hooks/useInfluencers';
import type { AIInfluencer } from '../types';

type InfluencerContextValue = {
  influencers: AIInfluencer[];
  projects: { id: string; name: string; status?: string }[];
  categories: { id: string; name: string; code: string }[];
  influencerView: 'list' | 'create';
  setInfluencerView: (v: 'list' | 'create') => void;
  infName: string; setInfName: (v: string) => void;
  infDescription: string; setInfDescription: (v: string) => void;
  infMood: string; setInfMood: (v: string) => void;
  infVoice: string; setInfVoice: (v: string) => void;
  infAccent: string; setInfAccent: (v: string) => void;
  infEmotionalRange: string; setInfEmotionalRange: (v: string) => void;
  infAspectRatio: string; setInfAspectRatio: (v: string) => void;
  infTrustRole: string; setInfTrustRole: (v: string) => void;
  infPersonaType: string; setInfPersonaType: (v: string) => void;
  infLocale: string; setInfLocale: (v: string) => void;
  infCategoryId: string; setInfCategoryId: (v: string) => void;
  infGeneratedImage: string | null;
  isGeneratingInfluencer: boolean;
  selectedInfluencerId: string | null;
  genError: string | null;
  pickerInfluencerId: string | null;
  targetProjectId: string;
  setTargetProjectId: (v: string) => void;
  projectAssignError: string | null;
  handleGenerateInfluencer: () => Promise<void>;
  handleEditInfluencer: (inf: AIInfluencer) => void;
  handleResetInfluencerForm: () => void;
  handleSaveInfluencer: () => Promise<void>;
  handleDeleteInfluencer: (id: string) => Promise<void>;
  handleOpenProjectPicker: (inf: AIInfluencer) => void;
  handleCloseProjectPicker: () => void;
  handleConfirmUseInProject: () => Promise<void>;
};

const InfluencerContext = createContext<InfluencerContextValue | null>(null);

export function InfluencerProvider({ children }: { children: React.ReactNode }) {
  const value = useInfluencers();
  return <InfluencerContext.Provider value={value}>{children}</InfluencerContext.Provider>;
}

export function useInfluencerContext() {
  const ctx = useContext(InfluencerContext);
  if (!ctx) throw new Error('useInfluencerContext must be used within InfluencerProvider');
  return ctx;
}
