import { useState, type FormEvent } from "react";
import { FirebaseError } from "firebase/app";
import { useAuth } from "../../context/AuthContext";
import type { CreatorRole } from "../../types/universe";

export type AuthView = "login" | "register";

const roles: CreatorRole[] = [
  "Lead Narrative Designer",
  "Game Developer",
  "Indie Author",
  "Worldbuilder",
];

function firebaseMessage(error: unknown): string {
  if (!(error instanceof FirebaseError)) {
    return error instanceof Error ? error.message : "Something went wrong. Please try again.";
  }
  switch (error.code) {
    case "auth/email-already-in-use":
      return "An account already exists for this email. Sign in instead.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "That email and password combination could not be verified.";
    case "auth/weak-password":
      return "Choose a password with at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a moment and try again.";
    case "auth/network-request-failed":
      return "Unable to reach Firebase. Check your internet connection and try again.";
    default:
      return error.message;
  }
}

export default function AuthModalOrPage({
  initialView,
  onClose,
}: {
  initialView: AuthView;
  onClose: () => void;
}) {
  const { loginWithEmail, registerWithEmail } = useAuth();
  const [view, setView] = useState<AuthView>(initialView);
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<CreatorRole>("Worldbuilder");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (view === "register" && !displayName.trim()) {
      setError("Enter your name or creator handle.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (view === "register") {
        await registerWithEmail(email, password, displayName, role);
      } else {
        await loginWithEmail(email, password);
      }
      onClose();
    } catch (submitError) {
      setError(firebaseMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  const switchView = (nextView: AuthView) => {
    setError("");
    setView(nextView);
  };

  return (
    <div
      className="auth-overlay"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-heading">
        <button className="auth-close" onClick={onClose} aria-label="Close sign in">
          ×
        </button>
        <span className="welcome-logo auth-logo">DL</span>
        <p className="eyebrow">
          {view === "register" ? "START BUILDING YOUR UNIVERSE" : "WELCOME BACK"}
        </p>
        <h2 id="auth-heading">
          {view === "register" ? "Create your account" : "Sign in to your workspace"}
        </h2>
        <p className="auth-description">
          {view === "register"
            ? "Your universe starts with a single idea."
            : "Pick up where your world left off."}
        </p>
        <form onSubmit={submit}>
          {view === "register" && (
            <>
              <label className="auth-field">
                Full Name / Handle
                <input
                  autoComplete="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="How should we address you?"
                />
              </label>
              <label className="auth-field">
                Creator Role
                <select
                  value={role}
                  onChange={(event) => setRole(event.target.value as CreatorRole)}
                >
                  {roles.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label className="auth-field">
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label className="auth-field">
            Password
            <input
              type="password"
              autoComplete={view === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 6 characters"
            />
          </label>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary auth-submit" type="submit" disabled={submitting}>
            {submitting ? "Please wait..." : view === "register" ? "Create Account" : "Sign In"}
          </button>
        </form>
        <p className="auth-switch">
          {view === "register" ? "Already have an account?" : "New to Dynamic Logic?"}
          <button onClick={() => switchView(view === "register" ? "login" : "register")}>
            {view === "register" ? "Sign In" : "Create Account"}
          </button>
        </p>
      </section>
    </div>
  );
}
