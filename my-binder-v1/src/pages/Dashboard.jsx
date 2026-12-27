import GettingStarted from "../components/GettingStarted";
import Stats from "../components/Stats";
import QuickActions from "../components/QuickActions";
import RecentCards from "../components/RecentCards";
import CollectionTimeline from "../components/CollectionTimeline";
import CollectionAnalytics from "../components/CollectionAnalytics";
import ValueAnalytics from "../components/ValueAnalytics";

function Dashboard() {
  return (
    <div>
      <div className="dashboard-hero">
        <p className="page-label">A HOME FOR COLLECTORS</p>
        <h1>Your Collection</h1>
        <p>Track your cards, organize digital binders, and carry your hobby anywhere.</p>
      </div>

      <GettingStarted />
      <Stats />
      <QuickActions />
      <RecentCards />
      <ValueAnalytics />
      <CollectionAnalytics />
      <CollectionTimeline />
    </div>
  );
}

export default Dashboard;