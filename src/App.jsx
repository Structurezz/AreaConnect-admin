import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { nextPath } from './utils/nextPath';
import { SocketProvider } from './context/SocketContext';
import { CallProvider } from './context/CallContext';
import CallOverlay from './components/calls/CallOverlay';
import Calls from './pages/Calls';
import CallCredits from './pages/CallCredits';
import AppLayout from './components/layout/AppLayout';
import { LoadingScreen } from './components/ui/Spinner';
import { Toaster } from 'react-hot-toast';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import AdminDashboard from './pages/Dashboard';
import AdminEstates from './pages/Estates';
import Onboarding from './pages/Onboarding';
import EstateDetail from './pages/EstateDetail';
import Plans from './pages/Plans';
import Analytics from './pages/Analytics';
import Finance from './pages/Finance';
import AdminUsers from './pages/Users';
import Operations from './pages/Operations';
import PitchDeck from './pages/PitchDeck';
import ProspectsDemo from './pages/ProspectsDemo';
import Campaigns from './pages/Campaigns';
import CampaignBuilder from './pages/CampaignBuilder';
import DefaultTracks from './pages/DefaultTracks';
import PodcastHub from './pages/PodcastHub';
import Visitors from './pages/Visitors';
import HostStudioResumePill from './components/HostStudioResumePill';
import MarketplaceRevenue from './pages/MarketplaceRevenue';
import Social from './pages/Social';
import SocialPost from './pages/SocialPost';
import AiTeam from './pages/AiTeam';
import TeamCall from './pages/TeamCall';

function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!user) {
    const here = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={here === '/dashboard' ? '/login' : `/login?next=${encodeURIComponent(here)}`} replace />;
  }
  if (user.role !== 'super_admin') {
    return (
      <div className="min-h-screen flex items-center justify-center text-center p-8" style={{ background: '#F8FAFC' }}>
        <div className="glass-card p-8 max-w-sm">
          <p className="font-semibold mb-2" style={{ color: '#DC2626' }}>Access Denied</p>
          <p className="text-sm" style={{ color: '#94A3B8' }}>This portal is for Super Admins only.</p>
        </div>
      </div>
    );
  }
  return <AppLayout>{children}</AppLayout>;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;

  return (
    <Routes>
      <Route path="/login" element={user?.role === 'super_admin' ? <Navigate to={nextPath(location.search)} replace /> : <Login redirectTo="/dashboard" allowedRole="super_admin" />} />
      <Route path="/register" element={user?.role === 'super_admin' ? <Navigate to="/dashboard" replace /> : <Register />} />
      <Route path="/dashboard" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
      <Route path="/estates" element={<RequireAdmin><AdminEstates /></RequireAdmin>} />
      <Route path="/onboarding" element={<RequireAdmin><Onboarding /></RequireAdmin>} />
      <Route path="/estates/new" element={<Navigate to="/onboarding" replace />} />
      <Route path="/estates/:estateId" element={<RequireAdmin><EstateDetail /></RequireAdmin>} />
      <Route path="/plans" element={<RequireAdmin><Plans /></RequireAdmin>} />
      <Route path="/subscriptions" element={<Navigate to="/finance?tab=billing" replace />} />
      <Route path="/analytics" element={<RequireAdmin><Analytics /></RequireAdmin>} />
      <Route path="/finance" element={<RequireAdmin><Finance /></RequireAdmin>} />
      <Route path="/revenue" element={<Navigate to="/finance" replace />} />
      <Route path="/users" element={<RequireAdmin><AdminUsers /></RequireAdmin>} />
      <Route path="/operations" element={<RequireAdmin><Operations /></RequireAdmin>} />
      <Route path="/pitch-deck" element={<RequireAdmin><PitchDeck /></RequireAdmin>} />
      <Route path="/prospects-demo" element={<RequireAdmin><ProspectsDemo /></RequireAdmin>} />
      <Route path="/campaigns" element={<RequireAdmin><Campaigns /></RequireAdmin>} />
      <Route path="/campaigns/new" element={<RequireAdmin><CampaignBuilder /></RequireAdmin>} />
      <Route path="/campaigns/:id" element={<RequireAdmin><CampaignBuilder /></RequireAdmin>} />
      <Route path="/email-campaigns" element={<Navigate to="/campaigns?channel=email" replace />} />
      <Route path="/lounge-defaults" element={<RequireAdmin><DefaultTracks /></RequireAdmin>} />
      <Route path="/podcast" element={<RequireAdmin><PodcastHub /></RequireAdmin>} />
      <Route path="/visitor-insights" element={<RequireAdmin><Visitors /></RequireAdmin>} />
      <Route path="/withdrawals" element={<Navigate to="/finance?tab=payouts" replace />} />
      <Route path="/marketplace" element={<RequireAdmin><MarketplaceRevenue /></RequireAdmin>} />
      <Route path="/team" element={<RequireAdmin><AiTeam /></RequireAdmin>} />
      <Route path="/team/call" element={<RequireAdmin><TeamCall /></RequireAdmin>} />
      <Route path="/team/:section" element={<RequireAdmin><AiTeam /></RequireAdmin>} />
      <Route path="/social" element={<RequireAdmin><Social /></RequireAdmin>} />
      <Route path="/social/:id" element={<RequireAdmin><SocialPost /></RequireAdmin>} />
      <Route path="/calls" element={<RequireAdmin><Calls /></RequireAdmin>} />
      <Route path="/call-credits" element={<RequireAdmin><CallCredits /></RequireAdmin>} />
      <Route path="/transactions" element={<Navigate to="/finance?tab=transactions" replace />} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <CallProvider>
          <CallOverlay />
          <AppRoutes />
          <HostStudioResumePill />
          <Toaster position="top-right" toastOptions={{
            style: {
              background: '#FFFFFF',
              color: '#0F172A',
              border: '1px solid #E2E8F0',
              borderRadius: '10px',
              fontSize: '0.875rem',
              boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
            },
            success: { iconTheme: { primary: '#10B981', secondary: '#ECFDF5' } },
            error:   { iconTheme: { primary: '#EF4444', secondary: '#FEF2F2' } },
          }} />
          </CallProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
