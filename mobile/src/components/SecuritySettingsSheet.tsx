import { useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from "react-native-safe-area-context";
import type { useProfile } from "../contexts/ProfileContext";
import { colors, fonts } from "../theme";
import { AppIcon } from "./AppIcon";
import { AuthTextField } from "./AuthTextField";
import { AuthKeyboardToolbar } from "./AuthKeyboardToolbar";
import { CircleLoader } from "./CircleLoader";
import {
  getAccountSessions,
  changePassword,
  revokeSession,
  revokeOtherSessions,
  requestContactCode,
  verifyContactCode,
  type AccountSession,
} from "../services/security";
import {
  finishPasswordRecovery,
  request,
  type Challenge,
  type Channel,
} from "../services/auth";
import { ForgotPasswordScreen } from "../screens/ForgotPasswordScreen";
import { VerifyCodeScreen } from "../screens/VerifyCodeScreen";
import { ResetPasswordScreen } from "../screens/ResetPasswordScreen";

type Flow = "forgot" | "recovery-code" | "reset" | "contact";
export function SecuritySettingsSheet({
  account,
  onClose,
}: {
  account: ReturnType<typeof useProfile>;
  onClose: () => void;
}) {
  const { profile, reload, t, language } = account;
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [editing, setEditing] = useState(false);
  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [sessionError, setSessionError] = useState("");
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [flow, setFlow] = useState<Flow>();
  const [challenge, setChallenge] = useState<Challenge>();
  const [verifiedContacts, setVerifiedContacts] = useState<Channel[]>([]);
  const [recovery, setRecovery] = useState({
    identifier: "",
    challengeId: "",
    code: "",
  });
  const alive = useRef(true);
  const lock = useRef(false);
  const date = (value: string) =>
    new Date(value).toLocaleString(language === "fr" ? "fr-CM" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  const message = (cause: unknown) =>
    t(
      cause instanceof Error
        ? cause.message
        : "Something went wrong. Please try again.",
    );

  async function refreshSessions() {
    setLoadingSessions(true);
    setSessionError("");
    try {
      const result = await getAccountSessions();
      if (alive.current)
        setSessions(
          result.sessions.sort((a, b) => Number(b.current) - Number(a.current)),
        );
    } catch (cause) {
      if (alive.current) setSessionError(message(cause));
    } finally {
      if (alive.current) setLoadingSessions(false);
    }
  }
  useEffect(() => {
    alive.current = true;
    void refreshSessions();
    void reload();
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active" && !lock.current) void refreshSessions();
    });
    return () => listener.remove();
  }, []);

  async function run(key: string, action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (cause) {
      if (alive.current) {
        if (key === "password") setError(message(cause));
        else Alert.alert(t("Unable to update security"), message(cause));
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(undefined);
    }
  }
  const clearPasswords = () => {
    setCurrent("");
    setPassword("");
    setConfirm("");
  };
  const close = () => {
    if (lock.current) return;
    if (flow) {
      setFlow(undefined);
      setRecovery({ identifier: "", challengeId: "", code: "" });
      return;
    }
    if (current || password || confirm)
      Alert.alert(
        t("Discard changes?"),
        t("Your password has not been changed."),
        [
          { text: t("Keep editing"), style: "cancel" },
          { text: t("Discard"), style: "destructive", onPress: onClose },
        ],
      );
    else onClose();
  };
  function savePassword() {
    if (!current) {
      setError(t("Enter your current password."));
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError(t("Use 8–128 characters for your new password."));
      return;
    }
    if (password !== confirm) {
      setError(t("The passwords do not match."));
      return;
    }
    if (password === current) {
      setError(t("Choose a different new password."));
      return;
    }
    Keyboard.dismiss();
    void run("password", async () => {
      await changePassword(current, password);
      clearPasswords();
      setEditing(false);
      setNotice(t("Password changed. Other devices have been signed out."));
      await refreshSessions();
    });
  }
  function signOut(id?: string) {
    Alert.alert(
      t(id ? "Sign out this session?" : "Sign out all other devices?"),
      t("They will need to sign in again. This device will stay signed in."),
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Sign out"),
          style: "destructive",
          onPress: () =>
            void run(id ?? "others", async () => {
              if (id) await revokeSession(id);
              else await revokeOtherSessions();
              await refreshSessions();
              setNotice(t("Selected sessions have been signed out."));
            }),
        },
      ],
    );
  }
  function startContact(channel: Channel) {
    void run(channel, async () => {
      setChallenge(await requestContactCode(channel));
      Keyboard.dismiss();
      setFlow("contact");
    });
  }
  const flowBack = () => {
    setFlow(undefined);
    setChallenge(undefined);
    setRecovery({ identifier: "", challengeId: "", code: "" });
  };
  const isRecovery = flow === "recovery-code";

  return (
    <Modal
      visible
      transparent={!flow}
      animationType="slide"
      onRequestClose={close}
    >
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {flow ? (
        <View style={styles.fullScreen}>
          {flow === "forgot" ? (
            <ForgotPasswordScreen
              onBack={flowBack}
              onContinue={async (identifier) => {
                const result = await request<{ challengeId: string }>(
                  "forgot-password",
                  { identifier },
                );
                setRecovery({
                  identifier,
                  challengeId: result.challengeId,
                  code: "",
                });
                setFlow("recovery-code");
              }}
            />
          ) : flow === "reset" ? (
            <ResetPasswordScreen
              onBack={() => setFlow("recovery-code")}
              onResetPassword={async (newPassword) => {
                await request("reset-password", {
                  challengeId: recovery.challengeId,
                  code: recovery.code,
                  newPassword,
                });
                setRecovery({ identifier: "", challengeId: "", code: "" });
                Alert.alert(
                  t("Password reset"),
                  t("Sign in with your new password."),
                );
                await finishPasswordRecovery();
              }}
            />
          ) : (
            <VerifyCodeScreen
              identifier={
                isRecovery
                  ? recovery.identifier
                  : challenge?.channel === "email"
                    ? (profile?.email ?? "")
                    : (profile?.phone ?? "")
              }
              channel={
                isRecovery
                  ? recovery.identifier.includes("@")
                    ? "email"
                    : "phone"
                  : (challenge?.channel ?? "email")
              }
              challengeId={
                isRecovery ? recovery.challengeId : challenge?.challengeId
              }
              resendDelay={
                isRecovery ? 60 : (challenge?.resendAfterSeconds ?? 60)
              }
              onBack={flowBack}
              onResend={async () => {
                if (isRecovery) {
                  const result = await request<{ challengeId: string }>(
                    "forgot-password",
                    { identifier: recovery.identifier },
                  );
                  setRecovery((previous) => ({
                    ...previous,
                    challengeId: result.challengeId,
                    code: "",
                  }));
                } else if (challenge)
                  setChallenge(await requestContactCode(challenge.channel));
              }}
              onVerify={async (code) => {
                if (isRecovery) {
                  setRecovery((previous) => ({ ...previous, code }));
                  setFlow("reset");
                } else if (challenge) {
                  await verifyContactCode(challenge.challengeId, code);
                  setVerifiedContacts((previous) => [
                    ...previous,
                    challenge.channel,
                  ]);
                  await reload();
                  setChallenge(undefined);
                  setFlow(undefined);
                  setNotice(t("Contact verified."));
                }
              }}
            />
          )}
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.root}
        >
          <Pressable
            style={styles.backdrop}
            accessibilityLabel={t("Close")}
            onPress={close}
          />
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.handle} />
            <View style={styles.header}>
              <Text style={styles.title}>{t("Password & security")}</Text>
              <Pressable
                disabled={!!busy}
                onPress={close}
                accessibilityRole="button"
                accessibilityLabel={t("Close")}
                style={styles.close}
              >
                <AppIcon name="close" size={22} />
              </Pressable>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.content}
              automaticallyAdjustKeyboardInsets={false}
            >
              {!!notice && (
                <Text accessibilityLiveRegion="polite" style={styles.success}>
                  {notice}
                </Text>
              )}
              <View style={styles.card}>
                <Pressable
                  disabled={!!busy}
                  onPress={() => {
                    setEditing(!editing);
                    setError("");
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: editing }}
                  style={styles.row}
                >
                  <View style={styles.icon}>
                    <AppIcon
                      name="security"
                      size={23}
                      color={colors.primaryBrandBlue}
                    />
                  </View>
                  <View style={styles.copy}>
                    <Text style={styles.heading}>{t("Change password")}</Text>
                    <Text style={styles.body}>
                      {t("Keep your account secure.")}
                    </Text>
                  </View>
                  <AppIcon
                    name="chevronRight"
                    size={20}
                    color={colors.primaryBrandBlue}
                  />
                </Pressable>
                {editing && (
                  <View style={styles.form}>
                    <AuthTextField
                      label={t("Current password")}
                      value={current}
                      onChangeText={setCurrent}
                      password
                      editable={!busy}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="password"
                      autoComplete="current-password"
                      maxLength={128}
                    />
                    <AuthTextField
                      label={t("New password")}
                      value={password}
                      onChangeText={setPassword}
                      password
                      editable={!busy}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="newPassword"
                      autoComplete="new-password"
                      maxLength={128}
                    />
                    <AuthTextField
                      label={t("Confirm new password")}
                      value={confirm}
                      onChangeText={setConfirm}
                      password
                      editable={!busy}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="newPassword"
                      autoComplete="new-password"
                      maxLength={128}
                      onSubmitEditing={savePassword}
                    />
                    <Text style={styles.body}>
                      {t(
                        "Use at least 8 characters. Changing your password signs out other devices.",
                      )}
                    </Text>
                    <Pressable
                      disabled={!!busy}
                      onPress={savePassword}
                      style={[styles.primary, !!busy && styles.disabled]}
                    >
                      <>
                        {busy === "password" && (
                          <CircleLoader color={colors.white} size={20} />
                        )}
                        <Text style={styles.primaryText}>
                          {t(
                            busy === "password"
                              ? "Updating…"
                              : "Update password",
                          )}
                        </Text>
                      </>
                    </Pressable>
                  </View>
                )}
                <Pressable
                  disabled={!!busy}
                  onPress={() => {
                    clearPasswords();
                    setError("");
                    setNotice("");
                    Keyboard.dismiss();
                    setFlow("forgot");
                  }}
                  style={styles.linkButton}
                >
                  <Text style={styles.link}>{t("Forgot your password?")}</Text>
                </Pressable>
                {!!error && (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                )}
              </View>
              <View style={styles.card}>
                <View style={styles.row}>
                  <Text style={[styles.heading, styles.copy]}>
                    {t("Signed-in devices")}
                  </Text>
                  <Pressable
                    disabled={loadingSessions || !!busy}
                    onPress={() => void refreshSessions()}
                    style={styles.linkButton}
                  >
                    <Text style={styles.link}>{t("Refresh")}</Text>
                  </Pressable>
                </View>
                <Text style={styles.body}>
                  {t(
                    "Device names are not recorded yet. Use the session dates to identify other sign-ins.",
                  )}
                </Text>
                {loadingSessions ? (
                  <CircleLoader size={22} />
                ) : sessionError ? (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {sessionError}
                  </Text>
                ) : (
                  sessions.map((session) => (
                    <View key={session.id} style={styles.session}>
                      <View style={styles.row}>
                        <AppIcon
                          name="security"
                          size={20}
                          color={
                            session.current
                              ? colors.primaryBrandBlue
                              : colors.textSecondary
                          }
                        />
                        <Text style={[styles.sessionTitle, styles.copy]}>
                          {t(session.current ? "This device" : "Other session")}
                        </Text>
                        {!session.current && (
                          <Pressable
                            disabled={!!busy}
                            onPress={() => signOut(session.id)}
                            style={styles.linkButton}
                          >
                            {busy === session.id ? (
                              <CircleLoader size={18} />
                            ) : (
                              <Text style={styles.danger}>{t("Sign out")}</Text>
                            )}
                          </Pressable>
                        )}
                      </View>
                      <Text style={styles.meta}>
                        {t("Signed in")}: {date(session.signedInAt)}
                      </Text>
                      {session.lastActiveAt && (
                        <Text style={styles.meta}>
                          {t("Last active")}: {date(session.lastActiveAt)}
                        </Text>
                      )}
                    </View>
                  ))
                )}
                {sessions.some((session) => !session.current) && (
                  <Pressable
                    disabled={!!busy || loadingSessions || !!sessionError}
                    onPress={() => signOut()}
                    style={styles.linkButton}
                  >
                    {busy === "others" ? (
                      <CircleLoader size={20} />
                    ) : (
                      <Text style={styles.danger}>
                        {t("Sign out all other devices")}
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>
              <View style={styles.card}>
                <Text style={styles.heading}>{t("Contact verification")}</Text>
                {!profile ? (
                  <Text style={styles.body}>
                    {t(
                      "Unable to load contact details. Reopen this screen to retry.",
                    )}
                  </Text>
                ) : (
                  (["email", "phone"] as const).map((channel) => {
                    const verified =
                      verifiedContacts.includes(channel) ||
                      (channel === "email"
                        ? profile.emailVerified
                        : profile.phoneVerified);
                    return (
                      <View key={channel} style={styles.contact}>
                        <Text style={styles.sessionTitle}>
                          {t(channel === "email" ? "Email" : "Phone number")}
                        </Text>
                        <Text selectable style={styles.body}>
                          {profile[channel]}
                        </Text>
                        <View style={styles.row}>
                          <Text
                            style={[
                              styles.meta,
                              {
                                color: verified
                                  ? colors.success
                                  : colors.textSecondary,
                              },
                            ]}
                          >
                            {t(verified ? "Verified" : "Not verified")}
                          </Text>
                          {!verified && (
                            <Pressable
                              disabled={!!busy}
                              onPress={() => startContact(channel)}
                              style={styles.linkButton}
                            >
                              {busy === channel ? (
                                <CircleLoader size={18} />
                              ) : (
                                <Text style={styles.link}>
                                  {t(
                                    channel === "email"
                                      ? "Verify email"
                                      : "Verify phone",
                                  )}
                                </Text>
                              )}
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </ScrollView>
          </View>
          <AuthKeyboardToolbar />
        </KeyboardAvoidingView>
      )}
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1, backgroundColor: colors.backgroundLight },
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(15,23,42,0.45)",
  },
  sheet: {
    maxHeight: "92%",
    flexShrink: 1,
    backgroundColor: colors.backgroundLight,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.borderGray,
    alignSelf: "center",
    marginBottom: 16,
  },
  header: {
    paddingHorizontal: 22,
    paddingBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 22,
    color: colors.textPrimary,
  },
  close: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 22, paddingBottom: 24, gap: 18 },
  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.white,
    gap: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  copy: { flex: 1 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#EDF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  heading: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  form: { gap: 15, paddingTop: 10 },
  primary: {
    minHeight: 50,
    backgroundColor: colors.primaryBrandBlue,
    borderRadius: 25,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryText: { fontFamily: fonts.medium, fontSize: 14, color: colors.white },
  disabled: { opacity: 0.6 },
  linkButton: { minHeight: 44, justifyContent: "center" },
  link: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.primaryBrandBlue,
  },
  danger: { fontFamily: fonts.regular, fontSize: 12, color: colors.error },
  error: {
    fontFamily: fonts.regular,
    color: colors.error,
    fontSize: 12,
    lineHeight: 20,
  },
  success: {
    fontFamily: fonts.regular,
    color: colors.success,
    fontSize: 13,
    lineHeight: 21,
  },
  session: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderGray,
    paddingTop: 12,
    gap: 4,
  },
  sessionTitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textPrimary,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  contact: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderGray,
    paddingTop: 12,
    gap: 5,
  },
});
