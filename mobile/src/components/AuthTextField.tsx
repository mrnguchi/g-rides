import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import type { TextInputProps } from "react-native";
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AUTH_KEYBOARD_TOOLBAR_ID } from "./AuthKeyboardToolbar";

import { colors, fonts } from "../theme";

type AuthTextFieldProps = TextInputProps & {
  label: string;
  password?: boolean;
  prefix?: string;
};

export function AuthTextField({
  label,
  password = false,
  prefix,
  ...inputProps
}: AuthTextFieldProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, focused && styles.focused]}>
        {!!prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          inputAccessoryViewID={
            Platform.OS === "ios" ? AUTH_KEYBOARD_TOOLBAR_ID : undefined
          }
          returnKeyType="done"
          onSubmitEditing={Keyboard.dismiss}
          {...inputProps}
          accessibilityLabel={inputProps.accessibilityLabel ?? label}
          onFocus={(event) => {
            setFocused(true);
            inputProps.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            inputProps.onBlur?.(event);
          }}
          placeholderTextColor="#A8AEB8"
          secureTextEntry={password && !isPasswordVisible}
          style={[styles.input, inputProps.style]}
        />

        {password && (
          <Pressable
            accessibilityLabel={
              isPasswordVisible ? "Hide password" : "Show password"
            }
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => setIsPasswordVisible((isVisible) => !isVisible)}
            style={styles.visibilityButton}
          >
            <Ionicons
              color={colors.primaryDark}
              name={isPasswordVisible ? "eye-outline" : "eye-off-outline"}
              size={20}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 18,
  },
  label: {
    color: colors.textPrimary,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginBottom: 8,
  },
  inputRow: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 28,
    paddingHorizontal: 18,
    backgroundColor: colors.backgroundLight,
  },
  focused: {
    backgroundColor: colors.primaryBrandBlue + '08',
  },
  prefix: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.primaryDark,
    paddingRight: 12,
    marginRight: 12,
    borderRightWidth: 1,
    borderRightColor: "#DDE2EC",
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    fontFamily: fonts.regular,
    fontSize: 14,
    paddingTop: 13,
    paddingBottom: 13,
    paddingHorizontal: 0,
  },
  visibilityButton: {
    width: 28,
    alignItems: "flex-end",
    justifyContent: "center",
  },
});
