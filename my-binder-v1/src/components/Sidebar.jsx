import { useContext } from "react";
import Logo from "./Logo";
import { NavLink } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { DialogContext } from "../context/DialogContext";

function Sidebar() {
  const { showToast } = useContext(DialogContext);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      showToast(error.message || "Could not log out.", "error");
    } else {
      showToast("Logged out.", "success");
    }
  }

  return (
    <aside className="sidebar">
      <Logo />

      <nav>
        <NavLink to="/">🏠 Dashboard</NavLink>
        <NavLink to="/collection">🃏 Collection</NavLink>
        <NavLink to="/binder">📚 Binders</NavLink>
        <NavLink to="/trade-list">🔁 Trade &amp; Sale</NavLink>
        <NavLink to="/profile">👤 Profile</NavLink>
        <NavLink to="/auth">🔐 Account</NavLink>
        <NavLink to="/feedback">💬 Feedback</NavLink>
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-logout-button"
          onClick={handleLogout}
        >
          Log Out
        </button>

        <small>Beacon Collect</small>
        <p>Find. Track. Connect.</p>

        <div className="sidebar-legal-links">
          <NavLink to="/privacy">Privacy</NavLink>
          <NavLink to="/terms">Terms</NavLink>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
