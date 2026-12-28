import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { getProfile } from "../services/profileService";
import DeleteAccount from "../components/DeleteAccount";
import PageHeader from "../ui/PageHeader";

const authFeatures = [
  "Carry your entire collection and values in your pocket",
  "Organize 9-pocket digital binders, wishlists, and trade lists",
  "Sync your cards automatically across phone and desktop",
];

const accountNextSteps = [
  {
    title: "Add your first cards",
    description: "Search Pokémon cards or upload photos to build your collection.",
    to: "/collection",
    action: "Open Collection",
  },
  {
    title: "Organize your binders",
    description: "Set up Main, Showcase, Trade, Graded, or custom digital binders.",
    to: "/binder",
    action: "Open Binders",
  },
  {
    title: "Set up your profile",
    description: "Add your collector name, photo, bio, and favorite TCG.",
    to: "/profile",
    action: "Edit Profile",
  },
];

const WEB_AUTH_REDIRECT = "https://beacon-collect.vercel.app/auth";

function getAuthRedirectUrl() {
  if (
    typeof window !== "undefined" &&
    (window.location.protocol === "capacitor:" ||
      window.location.protocol === "ionic:")
  ) {
    return WEB_AUTH_REDIRECT;
  }
  return `${window.location.origin}/auth`;
}

function Auth() {
  const { user, authLoading, recovering, setRecovering, linkFailed } = useContext(AuthContext);

  const [authMode, setAuthMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTermsAndAge, setAcceptedTermsAndAge] = useState(false);
  const [accountPassword, setAccountPassword] = useState("");
  const [confirmAccountPassword, setConfirmAccountPassword] = useState("");
  const [message, setMessage] = useState(linkFailed ?
    "That email link is invalid or expired. Request a new reset email or enter the latest code." : "");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(linkFailed);
  const [nonce, setNonce] = useState("");
  const [verifyChange, setVerifyChange] = useState(false);
  const [profile, setProfile] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const isSignup = authMode === "signup";
  const accountType = profile?.account_type || "Collector";
  const username = profile?.username || "Set up your username";
  const accountCreatedAt = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Account active";

  useEffect(() => {
    async function loadProfile() {
      if (!user) {
        setProfile(null);
        return;
      }

      setIsLoadingProfile(true);

      try {
        const savedProfile = await getProfile(user.id);
        setProfile(savedProfile || null);
      } catch {
        setProfile(null);
      }

      setIsLoadingProfile(false);
    }

    loadProfile();
  }, [user]);

  function getCleanEmail() {
    return email.trim().toLowerCase();
  }

  function validateEmailAndPassword() {
    if (!getCleanEmail()) {
      setMessage("Enter your email first.");
      return false;
    }

    if (!password) {
      setMessage("Enter your password.");
      return false;
    }

    if (isSignup && password.length < 8) {
      setMessage("Your password needs to be at least 8 characters.");
      return false;
    }

    if (isSignup && password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return false;
    }

    if (isSignup && !acceptedTermsAndAge) {
      setMessage(
        "Please confirm you are at least 13 years old and agree to the Terms of Use and Privacy Policy."
      );
      return false;
    }

    return true;
  }

  async function handlePasswordAuth(event) {
    event.preventDefault();

    if (!validateEmailAndPassword()) {
      return;
    }

    setIsSending(true);
    setMessage("");

    const authRequest = isSignup
      ? supabase.auth.signUp({
          email: getCleanEmail(),
          password,
          options: {
            emailRedirectTo: getAuthRedirectUrl(),
            data: {
              age_confirmed_13_plus: true,
              terms_accepted_at: new Date().toISOString(),
            },
          },
        })
      : supabase.auth.signInWithPassword({
          email: getCleanEmail(),
          password,
        });

    const { error } = await authRequest;

    setIsSending(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    if (isSignup) {
      setMessage(
        "Account created. Check your email if Beacon asks you to confirm your address."
      );
      return;
    }

    setMessage("Signed in successfully.");
  }

  async function handlePasswordReset() {
    if (!getCleanEmail()) {
      setMessage("Enter your email first, then request a password setup link.");
      return;
    }

    setIsSending(true);
    setMessage("");

    const { error } = await supabase.auth.resetPasswordForEmail(getCleanEmail(), {
      redirectTo: getAuthRedirectUrl(),
    });

    setIsSending(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setShowCode(true);
    setMessage("Check your newest reset email. Use its code here or open its link once.");
  }

  async function verifyCode() {
    if (!getCleanEmail() || !code.trim()) {
      setMessage("Enter your email and the code from your latest reset email.");
      return;
    }
    setIsSending(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: getCleanEmail(), token: code.trim(), type: "recovery",
      });
      if (error || !data.session) {
        setMessage("Code invalid or expired. Request a new reset email and use only its code.");
        return;
      }
      setRecovering(true);
    } catch {
      setMessage("Could not verify the code. Check your connection.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleUpdatePassword(event) {
    event.preventDefault();

    if (accountPassword.length < 8) {
      setMessage("Your new password needs to be at least 8 characters.");
      return;
    }

    if (accountPassword !== confirmAccountPassword) {
      setMessage("New passwords do not match.");
      return;
    }

    setIsUpdatingPassword(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.updateUser({
        password: accountPassword,
        ...(verifyChange ? { nonce: nonce.trim() } : {}),
      });
      if (error?.code === "reauthentication_needed") {
        const result = await supabase.auth.reauthenticate();
        if (result.error) throw result.error;
        setVerifyChange(true);
        setMessage("Enter the verification code sent to your email and submit again.");
        return;
      }
      if (error) throw error;
    } catch (error) {
      setMessage(error.message);
      return;
    } finally {
      setIsUpdatingPassword(false);
    }
    setVerifyChange(false);
    setNonce("");
    setAccountPassword("");
    setConfirmAccountPassword("");
    setMessage("Password updated. You can now sign in with email and password.");
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setMessage("Signed out.");
  }

  if (authLoading) {
    return (
      <div>
        <PageHeader
          label="BEACON COLLECT ACCOUNT"
          title="Checking account"
          description="Loading your Beacon Collect account status."
        />
      </div>
    );
  }

  if (user) {
    const passwordPanel = <>
      <form className="account-password-panel" onSubmit={handleUpdatePassword}>
            <div>
              <p className="page-label">PASSWORD</p>
              <h3>Set or change your password for {user.email}</h3>
              <p>
                If you signed in with an email link, create a password here so
                you can sign in normally next time.
              </p>
            </div>

            <label className="auth-field">
              <span>New password</span>
              <input
                type="password"
                placeholder="At least 8 characters"
                value={accountPassword}
                onChange={(event) => setAccountPassword(event.target.value)}
                autoComplete="new-password"
              />
            </label>

            <label className="auth-field">
              <span>Confirm new password</span>
              <input
                type="password"
                placeholder="Re-enter your new password"
                value={confirmAccountPassword}
                onChange={(event) => setConfirmAccountPassword(event.target.value)}
                autoComplete="new-password"
              />
            </label>

            {verifyChange && <label className="auth-field">Verification code
              <input autoComplete="one-time-code" value={nonce} onChange={e => setNonce(e.target.value)} required />
            </label>}
            <button
              className="primary-button"
              type="submit"
              disabled={isUpdatingPassword}
            >
              {isUpdatingPassword ? "Updating Password..." : "Update Password"}
            </button>
          </form>
      {message && <p className="auth-message" role="status">{message}</p>}
    </>;
    if (recovering) return <div className="auth-card">
      {passwordPanel}
      <button type="button" onClick={() => { setRecovering(false); window.location.replace("/auth"); }}>Back to account</button>
    </div>;
    return (
      <div>
        <PageHeader
          label="BEACON COLLECT ACCOUNT"
          title="Your account is ready"
          description="You can now save your collection, profile, binders, and community activity."
        />

        <div className="auth-card signed-in-card account-home-card">
          <div className="account-home-header">
            <div>
              <p className="page-label">SIGNED IN</p>
              <h2>{username}</h2>
              <p>
                Your Beacon account is active. Manage your profile, collection,
                binders, wishlist items, and community activity from one place.
              </p>
            </div>

            <span className="account-type-pill">{accountType}</span>
          </div>

          <div className="account-summary-grid">
            <div>
              <span>Email</span>
              <strong>{user.email}</strong>
            </div>

            <div>
              <span>Account Type</span>
              <strong>{isLoadingProfile ? "Loading..." : accountType}</strong>
            </div>

            <div>
              <span>Status</span>
              <strong>Active</strong>
            </div>

            <div>
              <span>Created</span>
              <strong>{accountCreatedAt}</strong>
            </div>
          </div>

          <div className="auth-action-row">
            <Link className="primary-button" to="/profile">
              Open Profile
            </Link>

            <Link className="secondary-button" to="/">
              Go to Dashboard
            </Link>

            <button
              className="danger-button"
              type="button"
              onClick={handleSignOut}
            >
              Log Out
            </button>
          </div>

          {passwordPanel}
          <section className="account-next-steps">
            <div>
              <p className="page-label">NEXT STEPS</p>
              <h3>Keep building your Beacon account</h3>
            </div>

            <div className="account-next-step-grid">
              {accountNextSteps.map((step) => (
                <Link to={step.to} key={step.title}>
                  <strong>{step.title}</strong>
                  <span>{step.description}</span>
                  <small>{step.action}</small>
                </Link>
              ))}
            </div>
          </section>

          <DeleteAccount />
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page-wrapper">
      <div className="auth-top-brand">
        <img
          className="beacon-logo-mark"
          src="/favicon.svg"
          alt="Beacon Collect logo"
          width="52"
          height="52"
        />
        <div>
          <p className="page-label">BEACON COLLECT</p>
          <h1>{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p>
            {isSignup
              ? "Sign up to track your collection, build your profile, and connect with collectors."
              : "Sign in to access your cards, digital binders, and collector profile."}
          </p>
        </div>
      </div>

      <section className="auth-launch-layout">
        <div className="auth-brand-panel">
          <p className="page-label">A HOME FOR COLLECTORS</p>
          <h2>Your collection, always in your pocket.</h2>
          <p>
            Beacon Collect keeps your cards, digital binders, wishlists, and
            trade lists clean, fast, and synced across every device.
          </p>

          <div className="auth-feature-list">
            {authFeatures.map((feature) => (
              <div key={feature}>
                <span aria-hidden="true">✓</span>
                <strong>{feature}</strong>
              </div>
            ))}
          </div>
        </div>

        <form className="auth-card" onSubmit={handlePasswordAuth}>
          <div className="auth-tabs" aria-label="Account action">
            <button
              className={isSignup ? "active-auth-tab" : ""}
              type="button"
              onClick={() => {
                setAuthMode("signup");
                setMessage("");
              }}
            >
              Create Account
            </button>

            <button
              className={!isSignup ? "active-auth-tab" : ""}
              type="button"
              onClick={() => {
                setAuthMode("signin");
                setMessage("");
              }}
            >
              Sign In
            </button>
          </div>

          <p className="page-label">
            {isSignup ? "NEW ACCOUNT" : "WELCOME BACK"}
          </p>

          <h2>{isSignup ? "Join Beacon Collect" : "Sign in to Beacon"}</h2>

          <p>
            {isSignup
              ? "Create an account with your email and password. Then you will set your username and account type."
              : "Use the email and password connected to your Beacon account."}
          </p>

          <label className="auth-field">
            <span>Email</span>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={isSignup ? "new-password" : "current-password"}
            />
          </label>

          {isSignup && (
            <>
              <label className="auth-field">
                <span>Confirm password</span>
                <input
                  type="password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                />
              </label>

              <label className="auth-consent-row">
                <input
                  type="checkbox"
                  checked={acceptedTermsAndAge}
                  onChange={(event) => setAcceptedTermsAndAge(event.target.checked)}
                />
                <span>
                  I confirm I am at least <strong>13 years old</strong> and agree to the{" "}
                  <a href="/terms" target="_blank" rel="noopener">Terms of Use</a> and{" "}
                  <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.
                </span>
              </label>
            </>
          )}

          <button className="primary-button" type="submit" disabled={isSending}>
            {isSending
              ? "Working..."
              : isSignup
                ? "Create Account"
                : "Sign In"}
          </button>

          {!isSignup && (
            <button
              className="auth-link-button"
              type="button"
              onClick={handlePasswordReset}
              disabled={isSending}
            >
              Forgot or need to create your password?
            </button>
          )}

          {!isSignup && (showCode ? <div>
            <label className="auth-field">Password reset code
              <input autoComplete="one-time-code" inputMode="numeric" value={code}
                onChange={e => setCode(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (!isSending) verifyCode(); } }} />
            </label>
            <button type="button" disabled={isSending} onClick={verifyCode}>Verify reset code</button>
          </div> : <button type="button" className="auth-link-button" onClick={() => setShowCode(true)}>I have a reset code</button>)}

          {message && <p className="auth-message">{message}</p>}
          <p className="auth-legal-row"><a href="/privacy" target="_blank" rel="noopener">Privacy policy</a> · <a href="/terms" target="_blank" rel="noopener">Terms of use</a></p>
        </form>
      </section>
    </div>
  );
}

export default Auth;