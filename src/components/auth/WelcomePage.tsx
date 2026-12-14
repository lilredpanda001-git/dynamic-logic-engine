import { useState } from "react";
import AuthModalOrPage, { type AuthView } from "./AuthModalOrPage";

const features = [
  {
    icon: "⌘",
    name: "Relational Graph",
    description: "Map alliances, expose rivalries, and see every connection in your universe.",
  },
  {
    icon: "◇",
    name: "Power Matrix",
    description: "Tune character stats and keep your roster balanced as your world grows.",
  },
  {
    icon: "ϟ",
    name: "Logic Simulator",
    description: "Catch continuity and world-rule conflicts while you write.",
  },
];

export default function WelcomePage() {
  const [authView, setAuthView] = useState<AuthView | null>(null);

  return (
    <main className="welcome-page">
      <header className="welcome-nav">
        <a className="welcome-brand" href="#" aria-label="Dynamic Logic Engine home">
          <span className="welcome-logo">DL</span>
          <span>
            <strong>Dynamic Logic</strong>
            <small>ENGINE</small>
          </span>
        </a>
        <div className="welcome-nav-actions">
          <button className="welcome-signin" onClick={() => setAuthView("login")}>
            Sign In
          </button>
          <button className="primary" onClick={() => setAuthView("register")}>
            Get Started
          </button>
        </div>
      </header>
      <section className="welcome-hero">
        <div className="welcome-glow" />
        <p className="eyebrow">
          <span /> BUILT FOR WORLDS THAT HOLD TOGETHER
        </p>
        <h1>
          Keep your world consistent.
          <br />
          <span>Make every character count.</span>
        </h1>
        <p className="welcome-subtitle">
          A creative workspace for game developers, storytellers, and worldbuilders. Connect your
          canon, balance your roster, and catch contradictions before they break the world.
        </p>
        <div className="welcome-hero-actions">
          <button className="primary welcome-cta" onClick={() => setAuthView("register")}>
            Get Started <span>→</span>
          </button>
          <button className="secondary" onClick={() => setAuthView("login")}>
            Sign In
          </button>
        </div>
        <div className="welcome-preview" aria-hidden="true">
          <div className="preview-toolbar">
            <span />
            <span />
            <span />
            <i>YOUR UNIVERSE · LIVE</i>
          </div>
          <div className="preview-canvas">
            <div className="preview-node faction">DAWN ORDER</div>
            <div className="preview-node character">VAEL · TIER S</div>
            <div className="preview-node faction other">IRON COVENANT</div>
            <svg viewBox="0 0 640 190" preserveAspectRatio="none">
              <line x1="120" y1="48" x2="312" y2="122" />
              <line x1="312" y1="122" x2="518" y2="48" />
            </svg>
          </div>
        </div>
      </section>
      <section className="welcome-features">
        <div className="welcome-section-heading">
          <p className="eyebrow">YOUR CREATIVE TOOLKIT</p>
          <h2>More than a place to write.</h2>
          <p>Keep the systems behind your story as imaginative as the story itself.</p>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.name}>
              <span className="feature-icon">{feature.icon}</span>
              <h3>{feature.name}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="welcome-footer">
        <span>Dynamic Logic Engine</span>
        <span>Make every detail belong.</span>
      </footer>
      {authView && <AuthModalOrPage initialView={authView} onClose={() => setAuthView(null)} />}
    </main>
  );
}
