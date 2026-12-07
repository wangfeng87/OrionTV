import React from "react";
import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ThemedText";
import { StyledButton } from "./StyledButton";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

interface NextEpisodeOverlayProps {
  visible: boolean;
  onCancel: () => void;
}

export const NextEpisodeOverlay: React.FC<NextEpisodeOverlayProps> = ({ visible, onCancel }) => {
  const { deviceType, screenWidth, spacing } = useResponsiveLayout();
  const scale = useScale();

  if (!visible) {
    return null;
  }

  const styles = createStyles(deviceType, screenWidth, spacing, scale);

  return (
    <View style={styles.nextEpisodeOverlay}>
      <View style={styles.nextEpisodeContent}>
        <ThemedText style={styles.nextEpisodeTitle}>即将播放下一集...</ThemedText>
        <StyledButton text="取消" onPress={onCancel} style={styles.nextEpisodeButton} />
      </View>
    </View>
  );
};

const createStyles = (deviceType: string, screenWidth: number, spacing: number, scale: number) => {
  const isMobile = deviceType === "mobile";
  const overlayWidth = isMobile ? Math.min(Math.round(screenWidth * 0.72), 250) : Math.round(250 * scale);

  return StyleSheet.create({
    nextEpisodeOverlay: {
      position: "absolute",
      right: isMobile ? spacing : spacing * 2,
      bottom: isMobile ? spacing * 2 : spacing * 3,
      backgroundColor: "rgba(0,0,0,0.8)",
      borderRadius: Math.round(8 * scale),
      padding: spacing,
      width: overlayWidth,
    },
    nextEpisodeContent: {
      alignItems: "center",
    },
    nextEpisodeTitle: {
      fontWeight: "bold",
      marginBottom: spacing * 0.75,
    },
    nextEpisodeButton: {
      minWidth: Math.round(120 * scale),
    },
  });
};
