import React from "react";
import { View, StyleSheet, Text } from "react-native";
import usePlayerStore from "@/stores/playerStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

const formatTime = (milliseconds: number) => {
  if (isNaN(milliseconds) || milliseconds < 0) {
    return "00:00";
  }
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  }
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
};

export const SeekingBar = () => {
  const { isSeeking, seekPosition, status } = usePlayerStore();
  const { spacing } = useResponsiveLayout();
  const scale = useScale();

  if (!isSeeking || !status?.isLoaded) {
    return null;
  }

  const styles = createStyles(spacing, scale);

  const durationMillis = status.durationMillis || 0;
  const currentPositionMillis = seekPosition * durationMillis;

  return (
    <View style={styles.seekingContainer}>
      <Text style={styles.timeText}>
        {formatTime(currentPositionMillis)} / {formatTime(durationMillis)}
      </Text>
      <View style={styles.seekingBarContainer}>
        <View style={styles.seekingBarBackground} />
        <View
          style={[
            styles.seekingBarFilled,
            {
              width: `${seekPosition * 100}%`,
            },
          ]}
        />
      </View>
    </View>
  );
};

const createStyles = (spacing: number, scale: number) => {
  const timeFontSize = Math.round(18 * scale);
  const barHeight = Math.max(5, Math.round(6 * scale));
  const barRadius = barHeight / 2;

  return StyleSheet.create({
    seekingContainer: {
      position: "absolute",
      bottom: Math.round(spacing * 4),
      left: "5%",
      right: "5%",
      alignItems: "center",
    },
    timeText: {
      color: "white",
      fontSize: timeFontSize,
      lineHeight: Math.round(timeFontSize * 1.3),
      fontWeight: "bold",
      backgroundColor: "rgba(0,0,0,0.6)",
      paddingHorizontal: spacing,
      paddingVertical: spacing * 0.5,
      borderRadius: Math.round(8 * scale),
      marginBottom: spacing * 0.75,
    },
    seekingBarContainer: {
      width: "100%",
      height: barHeight,
      backgroundColor: "rgba(255, 255, 255, 0.3)",
      borderRadius: barRadius,
    },
    seekingBarBackground: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(255, 255, 255, 0.3)",
      borderRadius: barRadius,
    },
    seekingBarFilled: {
      height: "100%",
      backgroundColor: "#fff",
      borderRadius: barRadius,
    },
  });
};
