import { Navigate, useParams } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { useProjectEditorContext } from '../contexts/ProjectEditorContext';
import { AssetPickerModal } from '../components/modals/AssetPickerModal';
import { InputStep } from '../components/ProjectEditor/InputStep';
import { ScriptStep } from '../components/ProjectEditor/ScriptStep';
import { StoryboardStep } from '../components/ProjectEditor/StoryboardStep';
import { VideoStep } from '../components/ProjectEditor/VideoStep';
import ReviewStep from '../components/ProjectEditor/ReviewStep';
import PublishStep from '../components/ProjectEditor/PublishStep';
import { useAssetContext } from '../contexts/AssetContext';

export function ProjectEditorPage() {
  const { id, step } = useParams<{ id: string; step: string }>();

  // Redirect bare /projects/:id to /projects/:id/brief
  if (!step) {
    return <Navigate to={`/projects/${id}/brief`} replace />;
  }

  return <StepContent step={step} />;
}

function StepContent({ step }: { step: string }) {
  const ed = useProjectEditorContext();
  const { assets } = useAssetContext();

  if (ed.isLoading) {
    return (
      <div className="h-full flex items-center justify-center text-slate-500 text-sm">
        Loading project...
      </div>
    );
  }

  return (
    <div className="p-10 h-full">
      {step === 'brief' && <InputStep />}
      {step === 'script' && <ScriptStep />}
      {step === 'storyboard' && <StoryboardStep />}
      {step === 'render' && <VideoStep />}
      {step === 'review' && <ReviewStep />}
      {step === 'publish' && <PublishStep />}

      {/* Project-scoped asset picker modal */}
      <AnimatePresence>
        {ed.isAssetPickerOpen && (
          <AssetPickerModal
            assetPickerType={ed.assetPickerType}
            assets={assets}
            productImages={ed.productImages}
            influencerImages={ed.influencerImages}
            handleProjectAssetSelect={ed.handleProjectAssetSelect}
            setIsAssetPickerOpen={ed.setIsAssetPickerOpen}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
