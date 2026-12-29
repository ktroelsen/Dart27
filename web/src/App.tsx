import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth';
import Layout from './components/Layout';
import Admin from './pages/Admin';
import Chat from './pages/Chat';
import Home from './pages/Home';
import Join from './pages/Join';
import Live from './pages/Live';
import MatchPage from './pages/MatchPage';
import PlayerPage from './pages/PlayerPage';
import Music from './pages/Music';
import Players from './pages/Players';
import Standings from './pages/Standings';
import Tree from './pages/Tree';
import { StateProvider } from './state';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Join />;
  return (
    <StateProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="kamp/:id" element={<MatchPage />} />
          <Route path="live" element={<Live />} />
          <Route path="chat" element={<Chat />} />
          <Route path="traeet" element={<Tree />} />
          <Route path="stilling" element={<Standings />} />
          <Route path="musik" element={<Music />} />
          <Route path="spillere" element={<Players />} />
          <Route path="spiller/:id" element={<PlayerPage />} />
          <Route path="admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </StateProvider>
  );
}
