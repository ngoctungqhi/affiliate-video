import { useProjectListContext } from '../contexts/ProjectListContext';
import { HomeView } from '../components/HomeView';

export function HomePage() {
  const {
    projects, setProjects,
    handleCreateProject, handleRenameProject, fetchProjects,
  } = useProjectListContext();

  return (
    <HomeView
      projects={projects}
      setProjects={setProjects}
      handleCreateProject={handleCreateProject}
      handleRenameProject={handleRenameProject}
      fetchProjects={fetchProjects}
    />
  );
}
