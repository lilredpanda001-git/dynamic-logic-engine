export default function FirebaseSetupBanner({
  missing,
  setupError,
}: {
  missing: readonly string[];
  setupError?: string | null;
}) {
  return (
    <main className="setup-page">
      <section className="setup-card">
        <div className="brand-mark">
          <span>DL</span>
        </div>
        <p className="eyebrow">DYNAMIC LOGIC ENGINE</p>
        <h1>Connect your Firebase project</h1>
        <p className="setup-copy">
          Authentication and cloud sync need Firebase settings before the workspace can start. Add
          the missing values to <code>.env.local</code> in the project root, then restart Vite.
          {setupError && <> Firebase initialization error: {setupError}</>}
        </p>
        {missing.length > 0 && (
          <div className="setup-variables">
            {missing.map((variable) => (
              <code key={variable}>{variable}</code>
            ))}
          </div>
        )}
        <p className="setup-note">
          Use <code>.env.example</code> as a template. Enable Email/Password in Firebase
          Authentication and configure user-scoped Realtime Database rules. Never commit your
          private environment file.
        </p>
      </section>
    </main>
  );
}
