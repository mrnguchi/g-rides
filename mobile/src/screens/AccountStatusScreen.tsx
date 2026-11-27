import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts } from "../theme";
import { useAuthAction } from "../hooks/useAuthAction";

export function AccountStatusScreen({
  title,
  message,
  actionLabel,
  onAction,
  onLogout,
}: {
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => Promise<void>;
  onLogout?: () => void;
}) {
  const action = useAuthAction();
  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: colors.white,
        padding: 28,
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          fontFamily: fonts.bold,
          fontSize: 26,
          color: colors.textPrimary,
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          fontFamily: fonts.regular,
          fontSize: 16,
          lineHeight: 24,
          marginTop: 16,
          color: colors.textSecondary,
        }}
      >
        {message}
      </Text>
      {!!action.error && (
        <Text
          accessibilityRole="alert"
          style={{ color: colors.error, marginTop: 16 }}
        >
          {action.error}
        </Text>
      )}
      <Pressable
        disabled={action.busy}
        onPress={() => action.run(onAction)}
        style={{
          backgroundColor: colors.primaryBrandBlue,
          borderRadius: 24,
          padding: 16,
          marginTop: 28,
        }}
      >
        <Text
          style={{
            color: colors.white,
            textAlign: "center",
            fontFamily: fonts.medium,
          }}
        >
          {action.busy ? "Please wait…" : actionLabel}
        </Text>
      </Pressable>
      {onLogout && (
        <Pressable onPress={onLogout} style={{ padding: 16 }}>
          <Text style={{ color: colors.primaryBrandBlue, textAlign: "center" }}>
            Log out
          </Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}
