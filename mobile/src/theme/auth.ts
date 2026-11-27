import { StyleSheet } from "react-native";
import { colors, fonts } from "./index";

export const authStyles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: 25,
    backgroundColor: colors.primaryBrandBlue,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    marginTop: 22,
  },
  buttonText: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 15 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    paddingTop: 28,
    paddingBottom: 8,
  },
  muted: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  link: {
    color: colors.primaryBrandBlue,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    lineHeight: 20,
  },
  error: {
    color: colors.error,
    backgroundColor: "#FFF4F3",
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
  },
});
