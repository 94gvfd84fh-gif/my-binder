import { useContext, useEffect, useState } from "react";
import { Routes, Route, Navigate, Link } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import NotificationCenter from "./components/NotificationCenter";
import Dashboard from "./pages/Dashboard";
import Collection from "./pages/Collection";
import Binder from "./pages/Binder";
import Marketplace from "./pages/Marketplace";
import Community from "./pages/Community";
import TradeList from "./pages/TradeList";
import CardDetails from "./pages/CardDetails";
import Profile from "./pages/Profile";
import PublicProfile from "./pages/PublicProfile";
import CollectorProfile from "./pages/CollectorProfile";
import CommunityProfile from "./pages/CommunityProfile";
import PublicBinder from "./pages/PublicBinder";
import PublicCardDetails from "./pages/PublicCardDetails";
import Auth from "./pages/Auth";
import Feedback from "./pages/Feedback";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Onboarding from "./pages/Onboarding";
import { AuthContext } from "./context/AuthContext";
import { getProfile } from "./services/profileService";
import "./App.css";
import MobileNav from "./components/MobileNav";

function App() {
  const { user, authLoading, recovering } = useContext(AuthContext);
  const userId = user?.id;
  const [profileFailed, setProfileFailed] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [isCheckingProfile, setIsCheckingProfile] = useState(true);

  useEffect(() => {
    async function checkProfile() {
      if (!userId) {
        setHasProfile(false);
        setIsCheckingProfile(false);
        return;
      }

      setIsCheckingProfile(true);

      try {
        const profile = await getProfile(userId);
        setProfileFailed(false);
        setHasProfile(Boolean(profile));
      } catch {
        setProfileFailed(true);
      }

      setIsCheckingProfile(false);
    }

    checkProfile();
  }, [userId]);

  if (recovering && user) return <main className="app-auth-shell"><Auth /></main>;

  if (authLoading) {
    return (
      <div className="app-auth-shell">
        <div className="auth-card">
          <p className="page-label">BEACON COLLECT</p>
          <h2>Loading your account</h2>
          <p>Checking your Beacon Collect session.</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-auth-shell">
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="/privacy" element={<main className="content"><Link to="/auth">Back to sign in</Link><Privacy /></main>} />
          <Route path="/terms" element={<main className="content"><Link to="/auth">Back to sign in</Link><Terms /></main>} />
          <Route path="*" element={<Navigate to="/auth" replace />} />
        </Routes>
      </div>
    );
  }

  if (isCheckingProfile) {
    return (
      <div className="app-auth-shell">
        <div className="auth-card">
          <p className="page-label">BEACON COLLECT</p>
          <h2>Loading your profile</h2>
          <p>Getting your Beacon profile ready.</p>
        </div>
      </div>
    );
  }

  if (profileFailed) {
    return <main className="app-auth-shell"><div className="auth-card">
      <p role="alert">We couldn't load your profile. Check your connection and try again.</p>
      <button onClick={() => window.location.reload()}>Try again</button>
    </div></main>;
  }

  if (!hasProfile) {
    return (
      <div className="app-auth-shell">
        <Routes>
          <Route
            path="/onboarding"
            element={<Onboarding onComplete={() => setHasProfile(true)} />}
          />
          <Route path="*" element={<Navigate to="/onboarding" replace />} />
        </Routes>
      </div>
    );
  }

  return (
    <div className="app">
      <Sidebar />
      <MobileNav />

      <main className="content">
        <div className="app-topbar">
          <NotificationCenter />
        </div>

        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/onboarding" element={<Navigate to="/" replace />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/collection" element={<Collection />} />
          <Route path="/collection/:id" element={<CardDetails />} />
          <Route path="/binder" element={<Binder />} />
          <Route path="/trade-list" element={<TradeList />} />

          <Route path="/community" element={<Community />} />
          <Route
            path="/community/profile/:profileId"
            element={<CommunityProfile />}
          />
          <Route
            path="/community/collector/:collectorId"
            element={<CollectorProfile />}
          />
          <Route
            path="/community/collector/:collectorId/binder"
            element={<PublicBinder />}
          />
          <Route
            path="/community/collector/:collectorId/card/:cardId"
            element={<PublicCardDetails />}
          />

          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/u/collector" element={<PublicProfile />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;