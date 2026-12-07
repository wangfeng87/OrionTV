import React from "react";
import { View, StyleSheet, Modal, FlatList } from "react-native";
import { StyledButton } from "./StyledButton";
import { ThemedText } from "./ThemedText";
import useDetailStore from "@/stores/detailStore";
import usePlayerStore from "@/stores/playerStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";
import Logger from '@/utils/Logger';

const logger = Logger.withTag('SourceSelectionModal');

export const SourceSelectionModal: React.FC = () => {
  const { showSourceModal, setShowSourceModal, loadVideo, currentEpisodeIndex, status } = usePlayerStore();
  const { searchResults, detail, setDetail } = useDetailStore();
  const { deviceType, screenWidth, spacing } = useResponsiveLayout();
  const scale = useScale();
  const modalWidth =
    deviceType === "mobile"
      ? Math.min(Math.round(screenWidth * 0.88), 400)
      : deviceType === "tablet"
      ? Math.min(Math.round(screenWidth * 0.65), 540)
      : Math.min(Math.round(screenWidth * 0.5), Math.round(600 * scale));
  const numColumns = deviceType === "mobile" ? 2 : 3;
  const titleFontSize = Math.round((deviceType === "mobile" ? 18 : 22) * scale);

  const onSelectSource = (index: number) => {
    logger.debug("onSelectSource", index, searchResults[index].source, detail?.source);
    if (searchResults[index].source !== detail?.source) {
      const newDetail = searchResults[index];
      setDetail(newDetail);
      
      // Reload the video with the new source, preserving current position
      const currentPosition = status?.isLoaded ? status.positionMillis : undefined;
      loadVideo({
        source: newDetail.source,
        id: newDetail.id.toString(),
        episodeIndex: currentEpisodeIndex,
        title: newDetail.title,
        position: currentPosition
      });
    }
    setShowSourceModal(false);
  };

  const onClose = () => {
    setShowSourceModal(false);
  };

  return (
    <Modal visible={showSourceModal} transparent={true} animationType="slide" onRequestClose={onClose}>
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
            选择播放源
          </ThemedText>
          <FlatList
            key={`source-grid-${numColumns}`}
            data={searchResults}
            numColumns={numColumns}
            contentContainerStyle={[styles.sourceList, { padding: spacing / 2 }]}
            keyExtractor={(item, index) => `source-${item.source}-${index}`}
            renderItem={({ item, index }) => (
              <View style={{ width: `${100 / numColumns}%`, padding: spacing / 2 }}>
                <StyledButton
                  text={item.source_name}
                  onPress={() => onSelectSource(index)}
                  isSelected={detail?.source === item.source}
                  hasTVPreferredFocus={detail?.source === item.source}
                  style={styles.sourceItem}
                  textStyle={{ fontSize: Math.round(15 * scale), lineHeight: Math.round(20 * scale) }}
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
  sourceList: {
    justifyContent: "flex-start",
  },
  sourceItem: {
    width: "100%",
  },
});
