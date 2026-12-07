import React from "react";
import { Modal, View, StyleSheet, ScrollView } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useRemoteControlStore } from "@/stores/remoteControlStore";
import { ThemedView } from "./ThemedView";
import { ThemedText } from "./ThemedText";
import { StyledButton } from "./StyledButton";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

export const RemoteControlModal: React.FC = () => {
  const { isModalVisible, hideModal, serverUrl, error } = useRemoteControlStore();
  const { screenWidth, screenHeight, spacing } = useResponsiveLayout();
  const scale = useScale();
  const qrSize = Math.min(Math.round(200 * scale), Math.round(screenHeight * 0.4), Math.round(screenWidth * 0.6));
  const qrContainerSize = qrSize + Math.round(20 * scale);
  const styles = createStyles(screenWidth, spacing, scale, qrContainerSize);

  return (
    <Modal animationType="fade" transparent={true} visible={isModalVisible} onRequestClose={hideModal}>
      <View style={styles.modalContainer}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <ThemedView style={styles.modalContent}>
            <ThemedText style={styles.title}>手机扫码</ThemedText>
            <View style={styles.qrContainer}>
              {serverUrl ? (
                <QRCode value={serverUrl} size={qrSize} backgroundColor="white" color="black" />
              ) : (
                <ThemedText style={styles.statusText}>{error ? `错误: ${error}` : "正在生成二维码..."}</ThemedText>
              )}
            </View>
            <ThemedText style={styles.instructions} selectable>
              使用手机扫描上方二维码，即可在浏览器中向 TV 发送消息。或者访问 {serverUrl}
            </ThemedText>
            <StyledButton text="关闭" onPress={hideModal} style={styles.button} variant="primary" />
          </ThemedView>
        </ScrollView>
      </View>
    </Modal>
  );
};

const createStyles = (screenWidth: number, spacing: number, scale: number, qrContainerSize: number) => {
  const titleFontSize = Math.round(24 * scale);
  const bodyFontSize = Math.round(16 * scale);

  return StyleSheet.create({
    modalContainer: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.7)",
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: spacing,
    },
    modalContent: {
      width: Math.min(Math.round(screenWidth * 0.88), Math.round(420 * scale)),
      padding: spacing * 1.5,
      borderRadius: Math.round(12 * scale),
      alignItems: "center",
    },
    title: {
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
      fontWeight: "bold",
      marginBottom: spacing * 0.75,
      paddingTop: spacing * 0.5,
    },
    qrContainer: {
      width: qrContainerSize,
      height: qrContainerSize,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "#f0f0f0",
      borderRadius: Math.round(8 * scale),
      marginBottom: spacing * 1.25,
    },
    statusText: {
      textAlign: "center",
      fontSize: bodyFontSize,
      lineHeight: Math.round(bodyFontSize * 1.35),
      paddingHorizontal: spacing,
    },
    instructions: {
      textAlign: "center",
      marginBottom: spacing * 1.5,
      fontSize: bodyFontSize,
      lineHeight: Math.round(bodyFontSize * 1.4),
      color: "#ccc",
    },
    button: {
      width: "100%",
    },
  });
};
