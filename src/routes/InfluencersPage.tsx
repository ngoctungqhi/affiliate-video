import { useInfluencerContext } from '../contexts/InfluencerContext';
import { InfluencerView } from '../components/InfluencerView';

export function InfluencersPage() {
  const inf = useInfluencerContext();

  return (
    <InfluencerView
      influencerView={inf.influencerView}
      setInfluencerView={inf.setInfluencerView}
      influencers={inf.influencers}
      projects={inf.projects}
      categories={inf.categories}
      infName={inf.infName} setInfName={inf.setInfName}
      infDescription={inf.infDescription} setInfDescription={inf.setInfDescription}
      infMood={inf.infMood} setInfMood={inf.setInfMood}
      infVoice={inf.infVoice} setInfVoice={inf.setInfVoice}
      infAccent={inf.infAccent} setInfAccent={inf.setInfAccent}
      infEmotionalRange={inf.infEmotionalRange} setInfEmotionalRange={inf.setInfEmotionalRange}
      infAspectRatio={inf.infAspectRatio} setInfAspectRatio={inf.setInfAspectRatio}
      infTrustRole={inf.infTrustRole} setInfTrustRole={inf.setInfTrustRole}
      infPersonaType={inf.infPersonaType} setInfPersonaType={inf.setInfPersonaType}
      infLocale={inf.infLocale} setInfLocale={inf.setInfLocale}
      infCategoryId={inf.infCategoryId} setInfCategoryId={inf.setInfCategoryId}
      infGeneratedImage={inf.infGeneratedImage}
      isGeneratingInfluencer={inf.isGeneratingInfluencer}
      selectedInfluencerId={inf.selectedInfluencerId}
      pickerInfluencerId={inf.pickerInfluencerId}
      targetProjectId={inf.targetProjectId}
      setTargetProjectId={inf.setTargetProjectId}
      projectAssignError={inf.projectAssignError}
      handleGenerateInfluencer={inf.handleGenerateInfluencer}
      handleEditInfluencer={inf.handleEditInfluencer}
      handleResetInfluencerForm={inf.handleResetInfluencerForm}
      handleSaveInfluencer={inf.handleSaveInfluencer}
      handleDeleteInfluencer={inf.handleDeleteInfluencer}
      handleOpenProjectPicker={inf.handleOpenProjectPicker}
      handleCloseProjectPicker={inf.handleCloseProjectPicker}
      handleConfirmUseInProject={inf.handleConfirmUseInProject}
    />
  );
}
