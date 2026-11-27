import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import type { AuthUser } from "../services/auth";
import {
  getProfile,
  updateProfile,
  updateOwnerProfile,
  removeProfilePhoto,
  uploadProfilePhoto,
  type Language,
  type ProfileUpdate,
  type UserProfile,
} from "../services/profile";
import { translateProfile } from "../i18n/profile";
import { ProfileSettingsSheet } from "../components/ProfileSettingsSheet";
import { SecuritySettingsSheet } from "../components/SecuritySettingsSheet";

export type ProfilePanel = "personal" | "language" | "notifications" | "owner" | "security";
type Context = {
  profile: UserProfile | null;
  language: Language;
  loading: boolean;
  error: string;
  t: (text: string) => string;
  open: (panel: ProfilePanel) => void;
  reload: () => Promise<void>;
  save: (value: ProfileUpdate) => Promise<void>;
  saveOwner: (value: UserProfile["owner"]) => Promise<void>;
  upload: (asset: {
    uri: string;
    mimeType?: string;
    fileName?: string | null;
  }) => Promise<void>;
  removePhoto: () => Promise<void>;
};
const ProfileContext = createContext<Context | null>(null);

export function ProfileProvider({
  user,
  onChange,
  children,
}: {
  user: AuthUser | null;
  onChange: (profile: UserProfile) => void;
  children: ReactNode;
}) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [language, setLanguage] = useState<Language>("en");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<ProfilePanel>();
  const currentUserId = useRef(user?.id);
  currentUserId.current = user?.id;
  const changed = useRef(onChange);
  changed.current = onChange;
  const accept = async (next: UserProfile) => {
    if (currentUserId.current !== next.id) return;
    setProfile(next);
    setLanguage(next.language);
    setError("");
    changed.current(next);
    await SecureStore.setItemAsync(
      `grides.language.${next.id}`,
      next.language,
    ).catch(() => undefined);
  };
  const reload = async () => {
    const id = currentUserId.current;
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      await accept(await getProfile());
    } catch (cause) {
      if (id === currentUserId.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to load your profile.",
        );
    } finally {
      if (id === currentUserId.current) setLoading(false);
    }
  };
  useEffect(() => {
    setProfile(null);
    setPanel(undefined);
    setError("");
    setLanguage("en");
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const cached = await SecureStore.getItemAsync(
        `grides.language.${user.id}`,
      ).catch(() => null);
      if (!cancelled && (cached === "en" || cached === "fr"))
        setLanguage(cached);
      if (!cancelled) await reload();
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);
  const value: Context = {
    profile,
    language,
    loading,
    error,
    t: (text) => translateProfile(language, text),
    open: setPanel,
    reload,
    save: async (input) => accept(await updateProfile(input)),
    saveOwner: async (input) => accept(await updateOwnerProfile(input)),
    upload: async (asset) => accept(await uploadProfilePhoto(asset)),
    removePhoto: async () => accept(await removeProfilePhoto()),
  };
  return (
    <ProfileContext.Provider value={value}>
      {children}
      {panel === 'security' && <SecuritySettingsSheet account={value} onClose={() => setPanel(undefined)} />}
      {panel && panel !== 'security' && (
        <ProfileSettingsSheet
          account={value}
          key={panel}
          panel={panel}
          onClose={() => setPanel(undefined)}
        />
      )}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error("ProfileProvider is missing");
  return context;
}
