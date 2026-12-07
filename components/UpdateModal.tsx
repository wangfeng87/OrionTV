import React from "react";
import { Modal, View, StyleSheet, ActivityIndicator, ScrollView } from "react-native";
import { useUpdateStore } from "../stores/updateStore";
import { Colors } from "../constants/Colors";
import { StyledButton } from "./StyledButton";
import { ThemedText } from "./ThemedText";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

export function UpdateModal() {
  const {
    showUpdateModal,
    currentVersion,
    remoteVersion,
    downloading,
    downloadProgress,
    error,
    setShowUpdateModal,
    startDownload,
    installUpdate,
    skipThisVersion,
    downloadedPath,
  } = useUpdateStore();

  const updateButtonRef = React.useRef<View>(null);
  const laterButtonRef = React.useRef<View>(null);
  const skipButtonRef = React.useRef<View>(null);
  const { deviceType, screenWidth, spacing } = useResponsiveLayout();
  const scale = useScale();
  const isTV = deviceType === "tv";
  const styles = createStyles(deviceType, screenWidth, spacing, scale);

  async function handleUpdate() {
    if (!downloading && !downloadedPath) {
      // 开始下载
      await startDownload();
    } else if (downloadedPath) {
      // 已下载完成，安装
      await installUpdate();
    }
  }

  function handleLater() {
    setShowUpdateModal(false);
  }

  async function handleSkip() {
    await skipThisVersion();
  }

  React.useEffect(() => {
    if (showUpdateModal && isTV) {
      // TV平台自动聚焦到更新按钮
      setTimeout(() => {
        updateButtonRef.current?.focus();
      }, 100);
    }
  }, [showUpdateModal, isTV]);

  const getButtonText = () => {
    if (downloading) {
      return `下载中 ${downloadProgress}%`;
    } else if (downloadedPath) {
      return "立即安装";
    } else {
      return "立即更新";
    }
  };

  return (
    <Modal visible={showUpdateModal} transparent animationType="fade" onRequestClose={handleLater}>
      <View style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.container}>
            <ThemedText style={styles.title}>发现新版本</ThemedText>

            <View style={styles.versionInfo}>
              <ThemedText style={styles.versionText}>当前版本: v{currentVersion}</ThemedText>
              <ThemedText style={styles.arrow}>→</ThemedText>
              <ThemedText style={[styles.versionText, styles.newVersion]}>新版本: v{remoteVersion}</ThemedText>
            </View>

            {downloading && (
              <View style={styles.progressContainer}>
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${downloadProgress}%` }]} />
                </View>
                <ThemedText style={styles.progressText}>{downloadProgress}%</ThemedText>
              </View>
            )}

            {error && <ThemedText style={styles.errorText}>{error}</ThemedText>}

            <View style={styles.buttonContainer}>
              <StyledButton
                ref={updateButtonRef}
                onPress={handleUpdate}
                disabled={downloading && !downloadedPath}
                variant="primary"
                style={styles.button}
              >
                {downloading && !downloadedPath ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <ThemedText style={styles.buttonText}>{getButtonText()}</ThemedText>
                )}
              </StyledButton>

              {!downloading && !downloadedPath && (
                <>
                  <StyledButton ref={laterButtonRef} onPress={handleLater} variant="primary" style={styles.button}>
                    <ThemedText style={styles.buttonText}>稍后再说</ThemedText>
                  </StyledButton>

                  <StyledButton ref={skipButtonRef} onPress={handleSkip} variant="primary" style={styles.button}>
                    <ThemedText style={styles.buttonText}>跳过此版本</ThemedText>
                  </StyledButton>
                </>
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (deviceType: string, screenWidth: number, spacing: number, scale: number) => {
  const isTV = deviceType === "tv";
  const titleFontSize = Math.round((isTV ? 28 : 24) * scale);
  const versionFontSize = Math.round((isTV ? 18 : 16) * scale);
  const arrowFontSize = Math.round((isTV ? 20 : 18) * scale);
  const subFontSize = Math.round((isTV ? 16 : 14) * scale);
  const btnFontSize = Math.round((isTV ? 18 : 16) * scale);

  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.7)",
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: spacing,
    },
    container: {
      backgroundColor: Colors.dark.background,
      borderRadius: Math.round(12 * scale),
      padding: spacing * 1.5,
      width: Math.min(Math.round(screenWidth * 0.9), Math.round(500 * scale)),
      alignItems: "center",
    },
    title: {
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
      fontWeight: "bold",
      color: Colors.dark.text,
      marginBottom: spacing * 1.25,
      paddingTop: spacing * 0.5,
    },
    versionInfo: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      alignItems: "center",
      gap: spacing * 0.5,
      marginBottom: spacing * 1.5,
    },
    versionText: {
      fontSize: versionFontSize,
      lineHeight: Math.round(versionFontSize * 1.3),
      color: Colors.dark.text,
      flexShrink: 1,
    },
    newVersion: {
      color: Colors.dark.primary || "#00bb5e",
      fontWeight: "bold",
    },
    arrow: {
      fontSize: arrowFontSize,
      lineHeight: Math.round(arrowFontSize * 1.3),
      color: Colors.dark.text,
      marginHorizontal: spacing * 0.5,
    },
    progressContainer: {
      width: "100%",
      marginBottom: spacing * 1.25,
    },
    progressBar: {
      height: Math.round(6 * scale),
      backgroundColor: Colors.dark.border,
      borderRadius: Math.round(3 * scale),
      overflow: "hidden",
      marginBottom: spacing * 0.5,
    },
    progressFill: {
      height: "100%",
      backgroundColor: Colors.dark.primary || "#00bb5e",
    },
    progressText: {
      fontSize: subFontSize,
      lineHeight: Math.round(subFontSize * 1.3),
      color: Colors.dark.text,
      textAlign: "center",
    },
    errorText: {
      fontSize: subFontSize,
      lineHeight: Math.round(subFontSize * 1.35),
      color: "#ff4444",
      marginBottom: spacing,
      textAlign: "center",
    },
    buttonContainer: {
      width: "100%",
      gap: spacing * 0.75,
      justifyContent: "center",
      alignItems: "center",
    },
    button: {
      width: "80%",
    },
    buttonText: {
      fontSize: btnFontSize,
      lineHeight: Math.round(btnFontSize * 1.3),
      fontWeight: "600",
      color: "#fff",
    },
  });
};
