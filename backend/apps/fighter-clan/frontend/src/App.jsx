import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import Overview from './pages/Overview.jsx';
import Bases from './pages/Bases.jsx';
import Events from './pages/Events.jsx';
import Notes from './pages/Notes.jsx';
import Recurring from './pages/Recurring.jsx';
import Activity from './pages/Activity.jsx';
import Tools from './pages/Tools.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/war/overview" replace />} />
      <Route
        path="/war"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="overview" element={<Overview />} />
        <Route path="bases" element={<Bases />} />
        <Route path="events" element={<Events />} />
        <Route path="notes" element={<Notes />} />
        <Route path="recurring" element={<Recurring />} />
        <Route path="activity" element={<Activity />} />
        <Route path="tools" element={<Tools />} />
        <Route index element={<Navigate to="/war/overview" replace />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
