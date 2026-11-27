import { Pressable, Text, View } from "react-native";
import { useRentals } from "../contexts/RentalContext";
import { colors } from "../theme";

export function RentalSyncStatus() {
  const { error, refresh } = useRentals();
  if (!error) return null;
  return (
    <View style={{ padding: 12 }}>
      <Text
        accessibilityRole={error ? "alert" : undefined}
        style={{ color: error ? colors.error : colors.textSecondary }}
      >
        {error || "Updating…"}
      </Text>
      {!!error && (
        <Pressable
          accessibilityRole="button"
          onPress={() => void refresh()}
          style={{ paddingVertical: 10 }}
        >
          <Text style={{ color: colors.primaryBrandBlue }}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}
