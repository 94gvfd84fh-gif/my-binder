import { useContext, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { DialogContext } from "../context/DialogContext";
import { supabase } from "../lib/supabaseClient";
import { STORAGE_KEYS } from "../constants/storageKeys";

export default function DeleteAccount() {
  const { user } = useContext(AuthContext);
  const { confirmAction } = useContext(DialogContext);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (busy || confirmation !== "DELETE") return;
    const confirmed = await confirmAction({
      title: "Delete account permanently?",
      message:
        "Permanently delete " +
        user.email +
        " and all Beacon Collect data? This cannot be undone.",
      confirmLabel: "Delete account",
      danger: true,
    });
    if (!confirmed) return;
    setBusy(true);
    setError("");
    const { error: failure } = await supabase.rpc("delete_my_beacon_account", { confirmation, expected_user: user.id });
    if (failure) {
      setError(failure.code === "PGRST202" ? "Account deletion is not available yet. Contact support." : failure.message);
      setBusy(false);
      return;
    }
    try {
      for (const key of ["savedEvents", "savedShops", "followedCollectors"]) {
        localStorage.removeItem(STORAGE_KEYS[key] + ":" + user.id);
      }
      for (const key of ["notificationsPrefix", "readNotificationsPrefix"]) {
        localStorage.removeItem(STORAGE_KEYS[key] + "-" + user.id);
      }
    } finally {
      await supabase.auth.signOut({ scope: "local" });
      window.location.replace("/auth");
    }
  }

  return <details className="account-password-panel">
    <summary>Delete account</summary>
    <p>This permanently removes your sign-in, profile, cards, binders, events, feedback and preferences. Export your collection first if you want a copy.</p>
    <p>Sign in again if your session is more than 10 minutes old.</p>
    <label className="auth-field">Type DELETE to confirm
      <input autoComplete="off" disabled={busy} value={confirmation} onChange={e => setConfirmation(e.target.value)} />
    </label>
    <button type="button" className="danger-button" disabled={busy || confirmation !== "DELETE"} onClick={remove}>
      {busy ? "Deleting…" : "Delete my account permanently"}
    </button>
    {error && <p role="alert">{error}</p>}
  </details>;
}
