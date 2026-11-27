import { useState } from "react";
import { Image, Text, View } from "react-native";
import { colors, fonts } from "../theme";

export function ProfileAvatar({
  name,
  uri,
  size = 64,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  const [failedUri, setFailedUri] = useState<string>();
  const style = { width: size, height: size, borderRadius: size / 2 };
  if (uri && uri !== failedUri)
    return (
      <Image
        source={{ uri }}
        accessibilityLabel={name}
        onError={() => setFailedUri(uri)}
        style={style}
      />
    );
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <View
      style={[
        style,
        {
          backgroundColor: "#EAF0FF",
          alignItems: "center",
          justifyContent: "center",
        },
      ]}
    >
      <Text
        style={{
          color: colors.primaryBrandBlue,
          fontFamily: fonts.semiBold,
          fontSize: size * 0.32,
        }}
      >
        {initials || "G"}
      </Text>
    </View>
  );
}
