import { useContext, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { DialogContext } from "../context/DialogContext";
import AddCardModal from "./AddCardModal";
import "./mobileNav.css";

const tabs = [
  ["/", "Home", "M3 10 12 3l9 7v11h-6v-7H9v7H3Z"],
  ["/collection", "Collection", "M8 5h12v16H8zM4 17V2h12"],
  [null, "Add", "M12 4v16M4 12h16"],
  ["/binder", "Binders", "M4 3h16v18H4zM9 3v18M3 8h3M3 16h3"],
  ["/profile", "Profile", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20a8 8 0 0 1 16 0"],
];

export default function MobileNav() {
  const menu = useRef(null);
  const [adding, setAdding] = useState(false);
  const { showToast } = useContext(DialogContext);

  async function handleLogout() {
    menu.current.close();
    const { error } = await supabase.auth.signOut();
    if (error) {
      showToast(error.message || "Could not log out.", "error");
    } else {
      showToast("Logged out.", "success");
    }
  }

  return <>
    <button className="phone-menu" aria-haspopup="dialog" onClick={() => menu.current.showModal()}>
      <span aria-hidden="true">☰</span> Menu
    </button>
    <dialog className="phone-sheet" ref={menu} aria-label="More pages">
      <form method="dialog"><strong>More pages</strong><button>Close</button></form>
      {[
        ["/trade-list", "Trade & sale"],
        ["/u/collector", "Public view"],
        ["/auth", "Account"],
        ["/feedback", "Feedback"],
        ["/privacy", "Privacy"],
        ["/terms", "Terms"],
      ].map(([to, label]) => <NavLink key={to} to={to} onClick={() => menu.current.close()}>{label}</NavLink>)}
      <button type="button" className="menu-logout-button" onClick={handleLogout}>
        Log Out
      </button>
    </dialog>
    <nav className="phone-tabs" aria-label="Main navigation">
      {tabs.map(([to, label, path]) => {
        const content = <>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
          {label}
        </>;
        return to ? <NavLink key={to} to={to}>{content}</NavLink> :
          <button key={label} aria-label="Add card" onClick={() => setAdding(true)}>{content}</button>;
      })}
    </nav>
    {adding && <AddCardModal onClose={() => setAdding(false)} />}
  </>;
}
