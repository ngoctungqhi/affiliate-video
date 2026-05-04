import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { HomePage } from './routes/HomePage';
import { AssetsPage } from './routes/AssetsPage';
import { InfluencersPage } from './routes/InfluencersPage';
import { ProjectEditorPage } from './routes/ProjectEditorPage';
import AnalyticsDashboard from './components/AnalyticsDashboard';

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'assets', element: <AssetsPage /> },
      { path: 'influencers', element: <InfluencersPage /> },
      { path: 'analytics', element: <AnalyticsDashboard /> },
      { path: 'projects/:id', element: <Navigate to="brief" replace /> },
      { path: 'projects/:id/:step', element: <ProjectEditorPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
