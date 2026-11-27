import { useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { colors, fonts } from "../theme";
import { useProfile } from "../contexts/ProfileContext";
import { AppIcon } from "./AppIcon";
import { CircleLoader } from "./CircleLoader";
import {
  getLicence,
  getLicenceAccess,
  licenceAsset,
  licenceLabels,
  submitLicence,
  type Licence,
  type LicenceAsset,
  type LicenceSide,
} from "../services/licences";

type Props = { onClose: () => void; onUpdated: (licence: Licence) => void };
const labels: Record<LicenceSide, string> = {
  front: "Front of licence",
  back: "Back of licence",
  pdf: "Licence PDF",
};
const pdfIcon = require('../../assets/images/pdf-icon.png');

export function DrivingLicenceSheet({ onClose, onUpdated }: Props) {
  const { t, language } = useProfile();
  const insets = useSafeAreaInsets();
  const [licence, setLicence] = useState<Licence>();
  const [mode, setMode] = useState<"photos" | "pdf">("photos");
  const [assets, setAssets] = useState<
    Partial<Record<LicenceSide, LicenceAsset>>
  >({});
  const [operation, setOperation] = useState<
    "loading" | "picking" | "submitting" | "opening" | null
  >("loading");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<string>();
  const alive = useRef(true);
  const locked = useRef(false);
  const busy = operation !== null;
  const dirty = Object.keys(assets).length > 0;
  const ready = mode === "pdf" ? !!assets.pdf : !!assets.front && !!assets.back;
  const formatDate = (value: string) =>
    new Date(
      value.length === 10 ? `${value}T12:00:00Z` : value,
    ).toLocaleDateString(language === "fr" ? "fr-CM" : "en-GB");
  const fail = (cause: unknown) => {
    if (alive.current)
      setError(
        cause instanceof Error
          ? t(cause.message)
          : t("Something went wrong. Please try again."),
      );
  };

  async function load() {
    setError("");
    setOperation("loading");
    try {
      const result = await getLicence();
      if (alive.current) {
        setLicence(result);
        onUpdated(result);
        setEditing(!result.submission);
      }
    } catch (cause) {
      fail(cause);
    } finally {
      if (alive.current) setOperation(null);
    }
  }
  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    // Refresh review status when the app returns, without replacing a customer's draft.
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active" && !editing && !locked.current && !operation)
        void load();
    });
    return () => listener.remove();
  }, [editing, operation]);

  const close = () => {
    if (busy || locked.current) return;
    if (preview) {
      setPreview(undefined);
      return;
    }
    if (dirty)
      Alert.alert(
        t("Discard selection?"),
        t("Your selected files have not been submitted."),
        [
          { text: t("Keep editing"), style: "cancel" },
          { text: t("Discard"), style: "destructive", onPress: onClose },
        ],
      );
    else onClose();
  };

  async function pick(side: LicenceSide, camera = false) {
    if (locked.current) return;
    locked.current = true;
    setOperation("picking");
    setError("");
    try {
      let selected: LicenceAsset | undefined;
      if (side === "pdf") {
        const result = await DocumentPicker.getDocumentAsync({
          type: "application/pdf",
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (!result.canceled)
          selected = licenceAsset(result.assets[0].uri, result.assets[0].name);
      } else {
        if (camera) {
          const permission = await ImagePicker.requestCameraPermissionsAsync();
          if (!permission.granted)
            throw new Error(
              "Allow camera access in your phone settings, or choose a photo.",
            );
        }
        const options: ImagePicker.ImagePickerOptions = {
          mediaTypes: ["images"],
          allowsEditing: false,
          quality: 0.9,
        };
        const result = camera
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
        if (!result.canceled)
          selected = licenceAsset(
            result.assets[0].uri,
            result.assets[0].fileName ?? `${side}.jpg`,
          );
      }
      if (selected && alive.current)
        setAssets((current) => ({ ...current, [side]: selected }));
    } catch (cause) {
      fail(cause);
    } finally {
      locked.current = false;
      if (alive.current) setOperation(null);
    }
  }

  function choose(side: LicenceSide) {
    if (side === "pdf") {
      void pick(side);
      return;
    }
    Alert.alert(
      t(labels[side]),
      t("Choose a clear photo with all four corners visible."),
      [
        { text: t("Take photo"), onPress: () => void pick(side, true) },
        { text: t("Choose photo"), onPress: () => void pick(side) },
        { text: t("Cancel"), style: "cancel" },
      ],
    );
  }

  async function submit() {
    if (locked.current || !ready) return;
    locked.current = true;
    setOperation("submitting");
    setError("");
    try {
      const result = await submitLicence(assets);
      if (alive.current) {
        setLicence(result);
        onUpdated(result);
        setAssets({});
        setEditing(false);
      }
    } catch (cause) {
      // A lost response can follow a successful upload. Reconcile before offering a retry.
      try {
        const current = await getLicence();
        if (current.status === "under_review" && alive.current) {
          setLicence(current);
          onUpdated(current);
          setAssets({});
          setEditing(false);
        } else fail(cause);
      } catch {
        fail(cause);
      }
    } finally {
      locked.current = false;
      if (alive.current) setOperation(null);
    }
  }

  async function openDocument(id: string, pdf: boolean) {
    if (locked.current) return;
    locked.current = true;
    setOperation("opening");
    setError("");
    try {
      const access = await getLicenceAccess(id);
      if (pdf) await Linking.openURL(access.url);
      else if (alive.current) setPreview(access.url);
    } catch (cause) {
      fail(cause);
    } finally {
      locked.current = false;
      if (alive.current) setOperation(null);
    }
  }

  function changeMode(next: "photos" | "pdf") {
    if (next === mode || busy) return;
    const change = () => {
      setMode(next);
      setAssets({});
      setError("");
    };
    if (dirty)
      Alert.alert(
        t("Replace selected files?"),
        t("Switching upload type clears your current selection."),
        [
          { text: t("Cancel"), style: "cancel" },
          { text: t("Replace"), onPress: change },
        ],
      );
    else change();
  }

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessibilityLabel={t("Close")}
        />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16), maxHeight: "92%" },
          ]}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>
              {t(preview ? "Document preview" : "Driving licence")}
            </Text>
            <Pressable
              disabled={busy}
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t("Close")}
              style={styles.close}
            >
              <AppIcon name="close" size={23} />
            </Pressable>
          </View>
          {preview ? (
            <View style={styles.previewArea}>
              <Image
                source={{ uri: preview }}
                resizeMode="contain"
                style={styles.fullPreview}
                onError={() => {
                  setPreview(undefined);
                  setError(
                    t("Preview expired or unavailable. Please open it again."),
                  );
                }}
              />
            </View>
          ) : (
            <>
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
              >
                <View style={styles.intro}>
                  <View style={styles.icon}>
                    <AppIcon
                      name="license"
                      size={30}
                      color={colors.primaryBrandBlue}
                    />
                  </View>
                  <View style={styles.copy}>
                    <Text style={styles.heading}>
                      {t("Ready for the road")}
                    </Text>
                    <Text style={styles.body}>
                      {t(
                        "A valid driving licence is needed for self-drive rentals. ",
                      )}
                    </Text>
                  </View>
                </View>
                {operation === "loading" && (
                  <View style={styles.loading}>
                    <CircleLoader />
                    <Text style={styles.body}>
                      {t("Loading your licence…")}
                    </Text>
                  </View>
                )}
                {licence && (
                  <View style={styles.statusCard}>
                    <Text
                      style={[
                        styles.status,
                        {
                          color:
                            licence.status === "approved"
                              ? colors.success
                              : licence.status === "rejected" ||
                                  licence.status === "expired"
                                ? colors.error
                                : colors.primaryBrandBlue,
                        },
                      ]}
                    >
                      {t(licenceLabels[licence.status])}
                    </Text>
                    <Text style={styles.body}>
                      {t(
                        licence.status === "under_review"
                          ? "Your licence has been submitted."
                          : licence.status === "approved"
                            ? "Your driving licence has been approved."
                            : licence.status === "rejected"
                              ? "Please address the review notes and submit your licence again."
                              : licence.status === "expired"
                                ? "Your licence has expired. Upload your renewed licence."
                                : "Upload your licence when you are ready to rent a car and drive yourself.",
                      )}
                    </Text>
                    {licence.submission?.rejectionReason && (
                      <Text style={styles.reason}>
                        {licence.submission.rejectionReason}
                      </Text>
                    )}
                    {licence.submission && (
                      <Text style={styles.meta}>
                        {t("Submitted")}:{" "}
                        <Text style={{ color: colors.primaryBrandBlue }}>
                          {new Date(licence.submission.submittedAt).toLocaleDateString(language === 'fr' ? 'fr-CM' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toLowerCase()}
                        </Text>
                      </Text>
                    )}
                    {licence.submission?.expiresOn && (
                      <Text style={styles.meta}>
                        {t("Expires")}:{" "}
                        {formatDate(licence.submission.expiresOn)}
                      </Text>
                    )}
                  </View>
                )}

                {!editing && licence?.submission && (
                  <View style={styles.documentList}>
                    <Text style={styles.heading}>
                      {t("Submitted documents")}
                    </Text>
                    {licence.submission.files.map((file) => (
                      <Pressable
                        key={file.id}
                        disabled={busy}
                        accessibilityRole="button"
                        onPress={() =>
                          void openDocument(file.id, file.side === "pdf")
                        }
                        style={styles.fileRow}
                      >
                        <View style={styles.smallIcon}>
                          {file.side === "pdf" ? <Image source={pdfIcon} resizeMode="contain" style={styles.pdfIcon} /> : <AppIcon
                            name="documents"
                            color={colors.primaryBrandBlue}
                            size={24}
                          />}
                        </View>
                        <View style={styles.copy}>
                          <Text style={styles.label}>
                            {t(labels[file.side])}
                          </Text>
                          <Text style={styles.meta}>
                            {file.side === "pdf" ? "PDF" : "JPEG"} ·{" "}
                            {(file.size / 1024 / 1024).toFixed(1)} MB
                          </Text>
                        </View>
                        <AppIcon
                          name="chevronRight"
                          size={20}
                          color={colors.primaryBrandBlue}
                        />
                      </Pressable>
                    ))}
                    {licence.status === "under_review" && (
                      <Pressable
                        disabled={busy}
                        style={styles.linkButton}
                        onPress={() => void load()}
                      >
                        <Text style={styles.link}>{t("Refresh status")}</Text>
                      </Pressable>
                    )}
                  </View>
                )}

                {editing && licence && (
                  <>
                    <View style={styles.tabs}>
                      {(["photos", "pdf"] as const).map((item) => (
                        <Pressable
                          key={item}
                          disabled={busy}
                          onPress={() => changeMode(item)}
                          accessibilityRole="tab"
                          accessibilityState={{ selected: mode === item }}
                          style={[
                            styles.tab,
                            mode === item && styles.activeTab,
                          ]}
                        >
                          <Text
                            style={[
                              styles.tabText,
                              mode === item && styles.activeTabText,
                            ]}
                          >
                            {t(item === "photos" ? "Photos" : "PDF document")}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={styles.body}>
                      {t(
                        mode === "photos"
                          ? "Add the front and back. Keep all details sharp, with no glare or cropped edges."
                          : "Choose one PDF containing both sides of your licence. Up to 4 pages, without a password.",
                      )}
                    </Text>
                    {(mode === "pdf"
                      ? (["pdf"] as const)
                      : (["front", "back"] as const)
                    ).map((side) => {
                      const asset = assets[side];
                      return (
                        <View key={side} style={styles.uploadCard}>
                          <View style={styles.cardHeader}>
                            <Text style={styles.heading}>
                              {t(labels[side])}
                            </Text>
                            {asset && (
                              <AppIcon
                                name="check"
                                color={colors.success}
                                size={21}
                              />
                            )}
                          </View>
                          {asset ? (
                            <>
                              {side !== "pdf" ? (
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={t("Preview photo")}
                                  onPress={() => setPreview(asset.uri)}
                                  disabled={busy}
                                >
                                  <Image
                                    source={{ uri: asset.uri }}
                                    style={styles.thumbnail}
                                    resizeMode="contain"
                                  />
                                </Pressable>
                              ) : (
                                <View style={styles.pdfSelection}>
                                  <Image source={pdfIcon} resizeMode="contain" style={styles.uploadImage} />
                                  <Text
                                    numberOfLines={2}
                                    style={styles.fileName}
                                  >
                                    {asset.name}
                                  </Text>
                                </View>
                              )}
                              <Text style={styles.meta}>
                                {(asset.size / 1024 / 1024).toFixed(1)} MB
                                {side !== "pdf"
                                  ? ` · ${t("Tap photo to preview")}`
                                  : ""}
                              </Text>
                              <View style={styles.actions}>
                                <Pressable
                                  disabled={busy}
                                  onPress={() => choose(side)}
                                  style={styles.linkButton}
                                >
                                  <Text style={styles.link}>
                                    {t("Replace")}
                                  </Text>
                                </Pressable>
                                <Pressable
                                  disabled={busy}
                                  onPress={() =>
                                    setAssets((current) => {
                                      const next = { ...current };
                                      delete next[side];
                                      return next;
                                    })
                                  }
                                  style={styles.linkButton}
                                >
                                  <Text
                                    style={[
                                      styles.link,
                                      { color: colors.error },
                                    ]}
                                  >
                                    {t("Remove")}
                                  </Text>
                                </Pressable>
                              </View>
                            </>
                          ) : (
                            <Pressable
                              disabled={busy}
                              accessibilityRole="button"
                              onPress={() => choose(side)}
                              style={styles.uploadPlaceholder}
                            >
                              <Image
                                source={side === "pdf" ? pdfIcon : require("../../assets/images/add-photo.png")}
                                style={styles.uploadImage}
                                resizeMode="contain"
                              />
                              <Text style={styles.link}>
                                {t(side === "pdf" ? "Choose PDF" : "Add photo")}
                              </Text>
                              <Text style={styles.meta}>
                                {side === "pdf" ? "PDF" : "JPEG, PNG, WebP"} ·{" "}
                                {t("Up to 10 MB")}
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      );
                    })}
                    <View style={styles.privacy}>
                      <AppIcon
                        name="privacy"
                        size={20}
                        color={colors.primaryBrandBlue}
                      />
                      <Text style={[styles.body, styles.copy]}>
                        {t(
                          "Your documents are private and only available to you and authorised reviewers.",
                        )}
                      </Text>
                    </View>
                  </>
                )}
                {!!error && (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                )}
                {!licence && !busy && (
                  <Pressable
                    onPress={() => void load()}
                    style={styles.linkButton}
                  >
                    <Text style={styles.link}>{t("Try again")}</Text>
                  </Pressable>
                )}
                {operation === "opening" && (
                  <View style={styles.loading}>
                    <CircleLoader size={20} />
                    <Text style={styles.body}>{t("Opening document…")}</Text>
                  </View>
                )}
              </ScrollView>
              {licence && (
                <View style={styles.footer}>
                  {editing ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy || !ready}
                      onPress={() => void submit()}
                      style={[
                        styles.primary,
                        (busy || !ready) && styles.disabled,
                      ]}
                    >
                      {operation === "submitting" && (
                        <CircleLoader color={colors.white} size={21} />
                      )}
                      <Text style={styles.primaryText}>
                        {t(
                          operation === "submitting"
                            ? "Submitting…"
                            : "Submit for review",
                        )}
                      </Text>
                    </Pressable>
                  ) : licence.status !== "under_review" ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => {
                        setEditing(true);
                        setError("");
                      }}
                      style={styles.primary}
                    >
                      <Text style={styles.primaryText}>
                        {t(
                          licence.status === "approved"
                            ? "Upload renewed licence"
                            : "Submit again",
                        )}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={close}
                      disabled={busy}
                      style={styles.primary}
                    >
                      <Text style={styles.primaryText}>{t("Done")}</Text>
                    </Pressable>
                  )}
                  {editing && (
                    <Text style={styles.footerHint}>
                      {t("Files are uploaded only when you submit.")}
                    </Text>
                  )}
                </View>
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(15,23,42,0.45)",
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 10,
    flexShrink: 1,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.borderGray,
    alignSelf: "center",
    marginBottom: 18,
  },
  header: {
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingBottom: 18,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 23,
    color: colors.textPrimary,
    flex: 1,
  },
  close: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.backgroundLight,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: 24, paddingBottom: 24, gap: 20 },
  intro: { flexDirection: "row", alignItems: "flex-start", gap: 13 },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EDF2FF",
  },
  copy: { flex: 1 },
  heading: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  statusCard: {
    padding: 17,
    borderRadius: 18,
    backgroundColor: colors.backgroundLight,
    gap: 8,
    borderLeftWidth: 3,
    borderLeftColor: colors.orange,
  },
  status: { fontFamily: fonts.regular, fontSize: 14 },
  reason: {
    fontFamily: fonts.medium,
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 21,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  documentList: { gap: 12 },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderGray,
    borderRadius: 18,
  },
  smallIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#EDF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: fonts.medium,
    color: colors.textPrimary,
    fontSize: 14,
    marginBottom: 4,
  },
  tabs: {
    flexDirection: "row",
    padding: 5,
    gap: 5,
    borderRadius: 16,
    backgroundColor: colors.surfaceGray,
  },
  tab: { flex: 1, paddingVertical: 12, alignItems: "center", borderRadius: 12 },
  activeTab: { backgroundColor: colors.primaryBrandBlue },
  tabText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  activeTabText: { color: colors.white },
  uploadCard: {
    borderWidth: 1,
    borderColor: colors.borderGray,
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between" },
  uploadPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    gap: 8,
    backgroundColor: colors.backgroundLight,
    borderRadius: 14,
    borderStyle: "dashed",
    borderColor: colors.borderGray,
    borderWidth: 1,
  },
  uploadImage: { width: 54, height: 54 },
  pdfIcon: { width: 30, height: 30 },
  thumbnail: {
    width: "100%",
    height: 165,
    backgroundColor: colors.backgroundLight,
    borderRadius: 12,
  },
  pdfSelection: {
    padding: 20,
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.backgroundLight,
    borderRadius: 12,
  },
  fileName: {
    fontFamily: fonts.medium,
    color: colors.textPrimary,
    fontSize: 13,
    textAlign: "center",
  },
  actions: { flexDirection: "row", gap: 20 },
  linkButton: { paddingVertical: 10, minHeight: 44, justifyContent: "center" },
  link: {
    fontFamily: fonts.medium,
    color: colors.primaryBrandBlue,
    fontSize: 13,
  },
  privacy: { flexDirection: "row", gap: 10 },
  error: {
    fontFamily: fonts.regular,
    color: colors.error,
    fontSize: 13,
    lineHeight: 21,
  },
  loading: {
    paddingVertical: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderGray,
    gap: 8,
  },
  primary: {
    minHeight: 54,
    padding: 14,
    borderRadius: 28,
    backgroundColor: colors.primaryBrandBlue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  primaryText: { color: colors.white, fontFamily: fonts.medium, fontSize: 15 },
  disabled: { opacity: 0.5 },
  footerHint: {
    fontFamily: fonts.regular,
    fontSize: 11,
    textAlign: "center",
    color: colors.textSecondary,
  },
  previewArea: { height: 500, padding: 16 },
  fullPreview: { flex: 1, width: "100%" },
});
