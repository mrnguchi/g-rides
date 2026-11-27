import {
  InputAccessoryView,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { colors, fonts } from "../theme";

export const AUTH_KEYBOARD_TOOLBAR_ID = "auth-keyboard-toolbar";

// iOS number and phone keyboards have no return key of their own.
export function AuthKeyboardToolbar() {
  if (Platform.OS !== "ios") return null;
  return (
    <InputAccessoryView
      nativeID={AUTH_KEYBOARD_TOOLBAR_ID}
      backgroundColor={colors.white}
    >
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss keyboard"
          hitSlop={8}
          onPress={Keyboard.dismiss}
          style={styles.button}
        >
          <Text style={styles.label}>Done</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 44,
    alignItems: "flex-end",
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderGray,
  },
  button: { paddingHorizontal: 22, paddingVertical: 10 },
  label: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.primaryBrandBlue,
  },
});
