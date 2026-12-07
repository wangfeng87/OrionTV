import React from "react";
import { View, StyleSheet, Modal, FlatList } from "react-native";
import { StyledButton } from "./StyledButton";
import { ThemedText } from "./ThemedText";
import usePlayerStore from "@/stores/playerStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

interface SpeedOption {
  rate: number;
  label: string;
}

const SPEED_OPTIONS: SpeedOption[] = [
  { rate: 0.5, label: "0.5x" },
  { rate: 0.75, label: "0.75x" },
  { rate: 1.0, label: "1x" },
  { rate: 1.25, label: "1.25x" },
  { rate: 1.5, label: "1.5x" },
  { rate: 1.75, label: "1.75x" },
  { rate: 2.0, label: "2x" },
];

export const SpeedSelectionModal: React.FC = () => {
  const { showSpeedModal, setShowSpeedModal, playbackRate, setPlaybackRate } = usePlayerStore();
  const { deviceType, screenWidth, spacing } = useResponsiveLayout();
  const scale = useScale();
  const modalWidth =
    deviceType === "mobile"
      ? Math.min(Math.round(screenWidth * 0.85), 380)
      : deviceType === "tablet"
      ? Math.min(Math.round(screenWidth * 0.55), 480)
      : Math.min(Math.round(screenWidth * 0.45), Math.round(500 * scale));
  const numColumns = deviceType === "mobile" ? 2 : 3;
  const titleFontSize = Math.round((deviceType === "mobile" ? 18 : 22) * scale);

  const onSelectSpeed = (rate: number) => {
    setPlaybackRate(rate);
    setShowSpeedModal(false);
  };

  const onClose = () => {
    setShowSpeedModal(false);
  };

  return (
    <Modal visible={showSpeedModal} transparent={true} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalContainer}>
        <View style={[styles.modalContent, { width: modalWidth, padding: spacing * 1.5 }]}>
          <ThemedText
            style={[
              styles.modalTitle,
              {
                fontSize: titleFontSize,
                lineHeight: Math.round(titleFontSize * 1.3),
                marginBottom: spacing,
              },
            ]}
          >
            播放速度
          </ThemedText>
          <FlatList
            key={`speed-grid-${numColumns}`}
            data={SPEED_OPTIONS}
            numColumns={numColumns}
            contentContainerStyle={[styles.speedList, { padding: spacing / 2 }]}
            keyExtractor={(item) => `speed-${item.rate}`}
            renderItem={({ item }) => (
              <View style={{ width: `${100 / numColumns}%`, padding: spacing / 2 }}>
                <StyledButton
                  text={item.label}
                  onPress={() => onSelectSpeed(item.rate)}
                  isSelected={playbackRate === item.rate}
                  hasTVPreferredFocus={playbackRate === item.rate}
                  style={styles.speedItem}
                  textStyle={{ fontSize: Math.round(16 * scale), lineHeight: Math.round(22 * scale) }}
                />
              </View>
            )}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-end",
    backgroundColor: "transparent",
  },
  modalContent: {
    height: "100%",
    backgroundColor: "rgba(0, 0, 0, 0.85)",
  },
  modalTitle: {
    color: "white",
    textAlign: "center",
    fontWeight: "bold",
  },
  speedList: {
    justifyContent: "flex-start",
  },
  speedItem: {
    width: "100%",
  },
});