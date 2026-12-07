import React from "react";
import { View, StyleSheet, Platform, ActivityIndicator } from "react-native";
import { ThemedText } from "../ThemedText";
import { StyledButton } from "../StyledButton";
import { useUpdateStore } from "@/stores/updateStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

export function UpdateSection() {
  const { 
    currentVersion, 
    remoteVersion, 
    updateAvailable, 
    downloading, 
    downloadProgress, 
    checkForUpdate,
    isLatestVersion,
    error
  } = useUpdateStore();

  const [checking, setChecking] = React.useState(false);
  const { deviceType, spacing } = useResponsiveLayout();
  const scale = useScale();
  const styles = createStyles(deviceType, spacing, scale);

  const handleCheckUpdate = async () => {
    setChecking(true);
    try {
      await checkForUpdate(false);
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={styles.sectionContainer}>
      <ThemedText style={styles.sectionTitle}>应用更新</ThemedText>

      <View style={styles.row}>
        <ThemedText style={styles.label}>当前版本</ThemedText>
        <ThemedText style={styles.value}>v{currentVersion}</ThemedText>
      </View>

      {updateAvailable && (
        <View style={styles.row}>
          <ThemedText style={styles.label}>最新版本</ThemedText>
          <ThemedText style={[styles.value, styles.newVersion]}>v{remoteVersion}</ThemedText>
        </View>
      )}

      {isLatestVersion && remoteVersion && (
        <View style={styles.row}>
          <ThemedText style={styles.label}>状态</ThemedText>
          <ThemedText style={[styles.value, styles.latestVersion]}>已是最新版本</ThemedText>
        </View>
      )}

      {error && (
        <View style={styles.row}>
          <ThemedText style={styles.label}>检查结果</ThemedText>
          <ThemedText style={[styles.value, styles.errorText]}>{error}</ThemedText>
        </View>
      )}

      {downloading && (
        <View style={styles.row}>
          <ThemedText style={styles.label}>下载进度</ThemedText>
          <ThemedText style={styles.value}>{downloadProgress}%</ThemedText>
        </View>
      )}

      <View style={styles.buttonContainer}>
        <StyledButton onPress={handleCheckUpdate} disabled={checking || downloading} style={styles.button}>
          {checking ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <ThemedText style={styles.buttonText}>检查更新</ThemedText>
          )}
        </StyledButton>
      </View>

      {/* {UPDATE_CONFIG.AUTO_CHECK && (
        <ThemedText style={styles.hint}>
          自动检查更新已开启，每{UPDATE_CONFIG.CHECK_INTERVAL / (60 * 60 * 1000)}小时检查一次
        </ThemedText>
      )} */}
    </View>
  );
}

const createStyles = (deviceType: string, spacing: number, scale: number) => {
  const isTV = deviceType === "tv";
  const titleFontSize = Math.round((isTV ? 24 : 20) * scale);
  const rowFontSize = Math.round((isTV ? 18 : 16) * scale);
  const btnFontSize = Math.round((isTV ? 16 : 14) * scale);

  return StyleSheet.create({
    sectionContainer: {
      marginBottom: spacing * 1.5,
      padding: spacing,
      backgroundColor: Platform.select({
        ios: "rgba(255, 255, 255, 0.05)",
        android: "rgba(255, 255, 255, 0.05)",
        default: "transparent",
      }),
      borderRadius: Math.round(8 * scale),
    },
    sectionTitle: {
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
      fontWeight: "bold",
      marginBottom: spacing,
      paddingTop: spacing * 0.5,
    },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: spacing * 0.75,
    },
    label: {
      fontSize: rowFontSize,
      lineHeight: Math.round(rowFontSize * 1.3),
      color: "#999",
    },
    value: {
      fontSize: rowFontSize,
      lineHeight: Math.round(rowFontSize * 1.3),
      flexShrink: 1,
      textAlign: "right",
      marginLeft: spacing,
    },
    newVersion: {
      color: "#00bb5e",
      fontWeight: "bold",
    },
    latestVersion: {
      color: "#00bb5e",
      fontWeight: "500",
    },
    errorText: {
      color: "#ff6b6b",
      fontWeight: "500",
    },
    buttonContainer: {
      flexDirection: "row",
      gap: spacing * 0.75,
      marginTop: spacing,
      justifyContent: "center",
      alignItems: "center",
    },
    button: {
      width: "90%",
      ...(isTV && {
        borderWidth: 2,
        borderColor: "transparent",
      }),
    },
    buttonText: {
      color: "#ffffff",
      fontSize: btnFontSize,
      lineHeight: Math.round(btnFontSize * 1.3),
      fontWeight: "500",
    },
  });
};
