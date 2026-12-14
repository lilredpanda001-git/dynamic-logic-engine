import { AuthProvider, useAuth } from "./context/AuthContext";
import {
  firebaseAuth,
  firebaseConfigured,
  firebaseDatabase,
  firebaseInitializationError,
  missingFirebaseVariables,
} from "./lib/firebase";
import FirebaseSetupBanner from "./components/auth/FirebaseSetupBanner";
import WelcomePage from "./components/auth/WelcomePage";
import { UniverseProvider } from "./context/UniverseContext";
import MainLayout from "./components/layout/MainLayout";

export default function App() {
  if (!firebaseConfigured || !firebaseAuth || !firebaseDatabase) {
    return (
      <FirebaseSetupBanner
        missing={missingFirebaseVariables}
        setupError={firebaseInitializationError}
      />
    );
  }

  return (
    <AuthProvider auth={firebaseAuth} database={firebaseDatabase}>
      <AuthenticatedApp database={firebaseDatabase} />
    </AuthProvider>
  );
}

function AuthenticatedApp({ database }: { database: NonNullable<typeof firebaseDatabase> }) {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <main className="auth-loading">
        <div className="loading-mark">DL</div>
        <p>Connecting to your universe...</p>
      </main>
    );
  }
  if (!currentUser) return <WelcomePage />;

  return (
    <UniverseProvider userId={currentUser.uid} database={database}>
      <MainLayout />
    </UniverseProvider>
  );
}
