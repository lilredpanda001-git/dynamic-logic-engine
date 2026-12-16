import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { get, ref, set, update, type Database } from "firebase/database";
import { SAMPLE_UNIVERSE } from "../data/sampleUniverse";
import type { CreatorRole, UserProfile } from "../types/universe";

interface AuthContextValue {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  profileError: string | null;
  registerWithEmail: (
    email: string,
    password: string,
    displayName: string,
    role: CreatorRole,
  ) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUserAccountProfile: (
    profile: Pick<UserProfile, "displayName" | "role" | "avatarColor" | "photoDataUrl">,
  ) => Promise<void>;
}

const creatorRoles: CreatorRole[] = [
  "Lead Narrative Designer",
  "Game Developer",
  "Indie Author",
  "Worldbuilder",
];

const AuthContext = createContext<AuthContextValue | null>(null);

function profileFromValue(value: unknown, user: User): UserProfile {
  const profile = value && typeof value === "object" ? (value as Partial<UserProfile>) : {};
  const role = creatorRoles.includes(profile.role as CreatorRole)
    ? (profile.role as CreatorRole)
    : "Worldbuilder";
  return {
    displayName:
      profile.displayName?.trim() || user.displayName || user.email?.split("@")[0] || "Creator",
    role,
    avatarColor: /^#[0-9a-f]{6}$/i.test(profile.avatarColor ?? "")
      ? profile.avatarColor!
      : "#6366F1",
    photoDataUrl:
      typeof profile.photoDataUrl === "string" && profile.photoDataUrl
        ? profile.photoDataUrl
        : null,
    email: user.email ?? profile.email ?? "",
  };
}

export function AuthProvider({
  auth,
  database,
  children,
}: {
  auth: Auth;
  database: Database;
  children: ReactNode;
}) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    let generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const currentGeneration = ++generation;
      setCurrentUser(user);
      setProfileError(null);
      if (!user) {
        setUserProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const snapshot = await get(ref(database, `users/${user.uid}/profile`));
        if (currentGeneration !== generation) return;
        setUserProfile(profileFromValue(snapshot.val(), user));
      } catch (error) {
        if (currentGeneration !== generation) return;
        console.error("Unable to load your profile from Firebase.", error);
        setProfileError(
          "Your profile could not be loaded from Firebase. Check your connection and refresh.",
        );
        setUserProfile(profileFromValue(null, user));
      } finally {
        if (currentGeneration === generation) setLoading(false);
      }
    });
    return () => {
      generation += 1;
      unsubscribe();
    };
  }, [auth, database]);

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string, role: CreatorRole) => {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const profile: UserProfile = {
        displayName: displayName.trim(),
        role,
        avatarColor: "#6366F1",
        photoDataUrl: null,
        email: credential.user.email ?? email.trim(),
      };
      try {
        await updateProfile(credential.user, { displayName: profile.displayName });
        const sampleProject = { ...SAMPLE_UNIVERSE, updatedAt: Date.now() };
        await Promise.all([
          set(ref(database, `users/${credential.user.uid}/profile`), {
            ...profile,
            photoDataUrl: profile.photoDataUrl ?? "",
          }),
          set(
            ref(database, `users/${credential.user.uid}/projects/${sampleProject.id}`),
            sampleProject,
          ),
          set(ref(database, `users/${credential.user.uid}/activeProjectId`), sampleProject.id),
        ]);
      } catch (error) {
        try {
          await signOut(auth);
        } catch (signOutError) {
          console.error("Unable to end the incomplete registration session.", signOutError);
        }
        throw error;
      }
      setUserProfile(profile);
    },
    [auth, database],
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    [auth],
  );

  const logout = useCallback(async () => {
    await signOut(auth);
  }, [auth]);

  const updateUserAccountProfile = useCallback(
    async (profile: Pick<UserProfile, "displayName" | "role" | "avatarColor" | "photoDataUrl">) => {
      if (!currentUser) throw new Error("You must be signed in to edit your profile.");
      const nextProfile: UserProfile = {
        ...profile,
        displayName: profile.displayName.trim(),
        email: currentUser.email ?? userProfile?.email ?? "",
      };
      await updateProfile(currentUser, { displayName: nextProfile.displayName });
      await update(ref(database, `users/${currentUser.uid}/profile`), {
        ...nextProfile,
        photoDataUrl: nextProfile.photoDataUrl ?? "",
      });
      setUserProfile(nextProfile);
      setProfileError(null);
    },
    [currentUser, database, userProfile?.email],
  );

  const value = useMemo(
    () => ({
      currentUser,
      userProfile,
      loading,
      profileError,
      registerWithEmail,
      loginWithEmail,
      logout,
      updateUserAccountProfile,
    }),
    [
      currentUser,
      userProfile,
      loading,
      profileError,
      registerWithEmail,
      loginWithEmail,
      logout,
      updateUserAccountProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider.");
  return context;
}
