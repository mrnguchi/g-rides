export const fonts = {
  money: 'Poppins_600SemiBold',
  moneyExtraBold: 'Poppins_700Bold',
  // A slightly fuller body weight keeps small text readable.
  regular: 'Poppins_500Medium',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

// Use the bundled face directly, without a synthetic platform weight.
export const moneyText = { fontFamily: fonts.money, fontWeight: 'normal' as const };

// Process states use the body face without adding synthetic bold.
export const statusText = { fontFamily: fonts.regular, fontWeight: 'normal' as const };
