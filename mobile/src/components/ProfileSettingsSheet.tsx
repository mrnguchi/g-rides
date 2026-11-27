import { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import type { useProfile, ProfilePanel } from "../contexts/ProfileContext";
import type { Language, NotificationKey } from "../services/profile";
import { colors, fonts } from "../theme";
import { AppIcon } from "./AppIcon";
import { ProfileAvatar } from "./ProfileAvatar";
import { CircleLoader } from "./CircleLoader";

const notificationLabels: Record<NotificationKey, string> = {
  bookings: "Booking updates",
  reminders: "Pickup and return reminders",
  payments: "Payment and payout updates",
  services: "Service updates",
  messages: "Messages",
  vehicleDocuments: "Vehicle document reminders",
};
const titles: Record<Exclude<ProfilePanel, 'security'>, string> = {
  personal: "Personal information",
  language: "Language",
  notifications: "Notifications",
  owner: "Public profile",
};

export function ProfileSettingsSheet({
  account,
  panel,
  onClose,
}: {
  account: ReturnType<typeof useProfile>;
  panel: Exclude<ProfilePanel, 'security'>;
  onClose: () => void;
}) {
  const { profile, t } = account;
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(profile?.fullName ?? "");
  // undefined keeps the saved photo, null removes it, and an asset previews a replacement.
  const [pendingPhoto, setPendingPhoto] =
    useState<ImagePicker.ImagePickerAsset | null>();
  const [language, setLanguage] = useState<Language>(account.language);
  const [notifications, setNotifications] = useState(profile?.notifications);
  const [owner, setOwner] = useState(
    profile?.owner ?? { displayName: "", city: "", introduction: "" },
  );
  const [operation, setOperation] = useState<"picking" | "saving" | null>(null);
  const busy = operation !== null;
  const saving = operation === "saving";
  const [error, setError] = useState("");
  const locked = useRef(false);
  const initialized = useRef(!!profile);
  useEffect(() => {
    if (profile && !initialized.current) {
      initialized.current = true;
      setName(profile.fullName);
      setLanguage(profile.language);
      setNotifications(profile.notifications);
      setOwner(profile.owner);
    }
  }, [profile]);
  const run = async (kind: "picking" | "saving", work: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setOperation(kind);
    setError("");
    try {
      await work();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("Unable to save your profile. Please try again."),
      );
    } finally {
      locked.current = false;
      setOperation(null);
    }
  };
  const close = () => {
    if (!locked.current) {
      Keyboard.dismiss();
      onClose();
    }
  };
  const save = () =>
    run("saving", async () => {
      if (panel === "personal") {
        if (name.trim().length < 2 || name.trim().length > 100)
          throw new Error(t("Enter a name between 2 and 100 characters."));
        const nameChanged = name.trim() !== profile?.fullName;
        if (nameChanged) await account.save({ fullName: name.trim() });
        try {
          if (pendingPhoto === null) await account.removePhoto();
          else if (pendingPhoto) await account.upload(pendingPhoto);
          setPendingPhoto(undefined);
        } catch (cause) {
          const detail =
            cause instanceof Error
              ? cause.message
              : t("Unable to save your profile. Please try again.");
          throw new Error(
            nameChanged
              ? `${t("Your name was saved, but your photo could not be saved.")} ${detail}`
              : detail,
          );
        }
      } else if (panel === "language") await account.save({ language });
      else if (panel === "notifications") await account.save({ notifications });
      else await account.saveOwner(owner);
      Keyboard.dismiss();
      onClose();
    });
  const pickPhoto = () =>
    run("picking", async () => {
      const selected = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (selected.canceled) return;
      const asset = selected.assets[0];
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024)
        throw new Error(t("Choose a JPEG, PNG or WebP photo up to 5 MB."));
      setPendingPhoto(asset);
    });
  const field = (
    label: string,
    value: string,
    change: (value: string) => void,
    maxLength: number,
    multiline = false,
  ) => (
    <View style={s.field}>
      <Text style={s.label}>{t(label)}</Text>
      <TextInput
        accessibilityLabel={t(label)}
        editable={!busy}
        value={value}
        onChangeText={change}
        maxLength={maxLength}
        multiline={multiline}
        style={[s.input, multiline && s.multiline]}
        returnKeyType={multiline ? "default" : "done"}
        onSubmitEditing={multiline ? undefined : Keyboard.dismiss}
      />
    </View>
  );

  return (
    <Modal transparent animationType="slide" visible onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={s.root}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Close")}
          onPress={close}
          style={s.backdrop}
        />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={s.handle} />
          <View style={s.header}>
            <Text style={s.title}>{t(titles[panel])}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Close")}
              disabled={busy}
              onPress={close}
              style={s.close}
            >
              <AppIcon name="close" size={22} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={s.content}
          >
            {account.loading && !profile ? (
              <CircleLoader accessibilityLabel={t("Loading your profile…")} />
            ) : !profile ? (
              <View>
                <Text style={s.error}>{account.error}</Text>
                <Pressable
                  onPress={() => void account.reload()}
                  style={s.secondary}
                >
                  <Text style={s.link}>{t("Try again")}</Text>
                </Pressable>
              </View>
            ) : (
              <>
                {panel === "personal" && (
                  <>
                    <View style={s.photo}>
                      <ProfileAvatar
                        name={profile.fullName}
                        uri={
                          pendingPhoto === undefined
                            ? profile.photoUrl
                            : pendingPhoto?.uri
                        }
                        size={88}
                      />
                      <View style={s.flex}>
                        <Pressable
                          disabled={busy}
                          onPress={pickPhoto}
                          style={s.secondary}
                        >
                          <Text style={s.link}>{t("Change photo")}</Text>
                        </Pressable>
                        {(pendingPhoto === undefined
                          ? profile.photoUrl
                          : pendingPhoto) && (
                          <Pressable
                            disabled={busy}
                            onPress={() => {
                              setPendingPhoto(null);
                              setError("");
                            }}
                            style={s.secondary}
                          >
                            <Text style={s.remove}>{t("Remove photo")}</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                    <Text style={s.hint}>
                      {t("Choose a JPEG, PNG or WebP photo up to 5 MB.")}
                    </Text>
                    {field("Full name", name, setName, 100)}
                    {(
                      [
                        ["Email", profile.email, profile.emailVerified],
                        ["Phone number", profile.phone, profile.phoneVerified],
                      ] as const
                    ).map(([label, value, verified]) => (
                      <View key={label} style={s.contact}>
                        <Text style={s.label}>{t(label)}</Text>
                        <Text selectable style={s.value}>
                          {value}
                        </Text>
                        <View style={s.status}>
                          <AppIcon
                            name={verified ? "check" : "info"}
                            size={16}
                            color={colors.primaryBrandBlue}
                          />
                          <Text style={s.hint}>
                            {t(verified ? "Verified" : "Not verified")}
                          </Text>
                        </View>
                      </View>
                    ))}
                    <Text style={s.hint}>
                      {t(
                        "Contact changes require verification and will be available in a future update.",
                      )}
                    </Text>
                  </>
                )}
                {panel === "owner" && (
                  <>
                    <Text style={s.hint}>
                      {t(
                        "Only your name, photo and public introduction are shown to renters.",
                      )}
                    </Text>
                    {field(
                      "Display name",
                      owner.displayName,
                      (displayName) => setOwner({ ...owner, displayName }),
                      100,
                    )}
                    {field(
                      "City",
                      owner.city,
                      (city) => setOwner({ ...owner, city }),
                      100,
                    )}
                    {field(
                      "Introduction",
                      owner.introduction,
                      (introduction) => setOwner({ ...owner, introduction }),
                      400,
                      true,
                    )}
                  </>
                )}
                {panel === "language" && (
                  <>
                    {(["en", "fr"] as const).map((value) => (
                      <Pressable
                        key={value}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: language === value }}
                        disabled={busy}
                        onPress={() => setLanguage(value)}
                        style={[s.language, language === value && s.selected]}
                      >
                        <Text style={s.value}>
                          {value === "en" ? "English" : "Français"}
                        </Text>
                        {language === value && (
                          <AppIcon
                            name="check"
                            size={21}
                            color={colors.primaryBrandBlue}
                          />
                        )}
                      </Pressable>
                    ))}
                  </>
                )}
                {panel === "notifications" && notifications && (
                  <>
                    {(Object.keys(notificationLabels) as NotificationKey[])
                      .filter(
                        (key) =>
                          key !== "vehicleDocuments" ||
                          profile.roles.some(
                            (role) =>
                              role.role === "owner" && role.status === "active",
                          ),
                      )
                      .map((key) => (
                        <View key={key} style={s.toggle}>
                          <Text style={[s.label, s.flex]}>
                            {t(notificationLabels[key])}
                          </Text>
                          <Switch
                            disabled={busy}
                            accessibilityLabel={t(notificationLabels[key])}
                            value={notifications[key]}
                            onValueChange={(value) =>
                              setNotifications({
                                ...notifications,
                                [key]: value,
                              })
                            }
                            trackColor={{ true: colors.primaryBrandBlue }}
                          />
                        </View>
                      ))}
                    <Text style={s.hint}>
                      {t(
                        "Your preferences are saved to your account. Push notifications will be available in a future update.",
                      )}
                    </Text>
                  </>
                )}
              </>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            )}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            disabled={busy || !profile}
            onPress={save}
            style={[s.save, (busy || !profile) && { opacity: 0.55 }]}
          >
            {saving && (
              <CircleLoader
                color={colors.white}
                size={20}
                accessibilityLabel={t("Saving…")}
              />
            )}
            <Text style={s.saveText}>
              {t(saving ? "Saving…" : "Save changes")}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(15,23,42,0.45)",
  },
  sheet: {
    maxHeight: "92%",
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    backgroundColor: colors.borderGray,
    marginBottom: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  title: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 19,
    color: colors.textPrimary,
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundLight,
    justifyContent: "center",
    alignItems: "center",
  },
  content: { paddingBottom: 24, gap: 8 },
  photo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    marginBottom: 8,
  },
  flex: { flex: 1 },
  secondary: { minHeight: 44, justifyContent: "center", paddingVertical: 8 },
  link: {
    fontFamily: fonts.medium,
    color: colors.primaryBrandBlue,
    fontSize: 14,
  },
  remove: { fontFamily: fonts.regular, color: colors.error, fontSize: 13 },
  hint: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 20,
  },
  field: { marginTop: 12, gap: 8 },
  label: { color: colors.textPrimary, fontFamily: fonts.medium, fontSize: 13 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.borderGray,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.textPrimary,
    fontFamily: fonts.regular,
    fontSize: 15,
    backgroundColor: colors.backgroundLight,
  },
  multiline: { minHeight: 110, textAlignVertical: "top" },
  contact: {
    padding: 16,
    marginTop: 8,
    gap: 6,
    borderRadius: 16,
    backgroundColor: colors.backgroundLight,
  },
  value: { color: colors.textPrimary, fontFamily: fonts.regular, fontSize: 14 },
  status: { flexDirection: "row", alignItems: "center", gap: 6 },
  language: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 18,
    borderWidth: 1,
    borderColor: colors.borderGray,
    borderRadius: 16,
    marginTop: 8,
  },
  selected: {
    borderColor: colors.primaryBrandBlue,
    backgroundColor: "#EFF3FF",
  },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
  },
  error: {
    color: colors.error,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
  },
  save: {
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: colors.primaryBrandBlue,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  saveText: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 15 },
});
