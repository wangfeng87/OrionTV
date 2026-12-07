import React, { useState } from "react";
import { View, StyleSheet, Modal, FlatList, ScrollView } from "react-native";
import { StyledButton } from "./StyledButton";
import { ThemedText } from "./ThemedText";
import usePlayerStore from "@/stores/playerStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

interface EpisodeSelectionModalProps {}

export const EpisodeSelectionModal: React.FC<EpisodeSelectionModalProps> = () => {
  const { showEpisodeModal, episodes, currentEpisodeIndex, playEpisode, setShowEpisodeModal } = usePlayerStore();

  const [episodeGroupSize] = useState(30);
  const [selectedEpisodeGroup, setSelectedEpisodeGroup] = useState(Math.floor(currentEpisodeIndex / episodeGroupSize));
  const { deviceType, screenWidth, spacing } = useResponsiveLayout();
  const scale = useScale();
  const modalWidth =
    deviceType === "mobile"
      ? Math.min(Math.round(screenWidth * 0.88), 400)
      : deviceType === "tablet"
      ? Math.min(Math.round(screenWidth * 0.65), 540)
      : Math.min(Math.round(screenWidth * 0.5), Math.round(600 * scale));
  const numColumns = deviceType === "mobile" ? 2 : deviceType === "tablet" ? 4 : 5;
  const titleFontSize = Math.round((deviceType === "mobile" ? 18 : 22) * scale);

  const onSelectEpisode = (index: number) => {
    playEpisode(index);
    setShowEpisodeModal(false);
  };

  const onClose = () => {
    setShowEpisodeModal(false);
  };

  return (
    <Modal visible={showEpisodeModal} transparent={true} animationType="slide" onRequestClose={onClose}>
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
            选择剧集
          </ThemedText>

          {episodes.length > episodeGroupSize && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.episodeGroupScroll}
              contentContainerStyle={[styles.episodeGroupContainer, { gap: spacing / 2, paddingBottom: spacing / 2 }]}
            >
              {Array.from({ length: Math.ceil(episodes.length / episodeGroupSize) }, (_, groupIndex) => (
                <StyledButton
                  key={groupIndex}
                  text={`${groupIndex * episodeGroupSize + 1}-${Math.min(
                    (groupIndex + 1) * episodeGroupSize,
                    episodes.length
                  )}`}
                  onPress={() => setSelectedEpisodeGroup(groupIndex)}
                  isSelected={selectedEpisodeGroup === groupIndex}
                  style={styles.episodeGroupButton}
                  textStyle={{ fontSize: Math.round(14 * scale), lineHeight: Math.round(18 * scale) }}
                />
              ))}
            </ScrollView>
          )}
          <FlatList
            key={`episode-grid-${numColumns}`}
            data={episodes.slice(
              selectedEpisodeGroup * episodeGroupSize,
              (selectedEpisodeGroup + 1) * episodeGroupSize
            )}
            numColumns={numColumns}
            contentContainerStyle={[styles.episodeList, { padding: spacing / 2 }]}
            keyExtractor={(_, index) => `episode-${selectedEpisodeGroup * episodeGroupSize + index}`}
            renderItem={({ item, index }) => {
              const absoluteIndex = selectedEpisodeGroup * episodeGroupSize + index;
              return (
                <View style={{ width: `${100 / numColumns}%`, padding: spacing / 2 }}>
                  <StyledButton
                    text={item.title || `第 ${absoluteIndex + 1} 集`}
                    onPress={() => onSelectEpisode(absoluteIndex)}
                    isSelected={currentEpisodeIndex === absoluteIndex}
                    hasTVPreferredFocus={currentEpisodeIndex === absoluteIndex}
                    style={styles.episodeItem}
                    textStyle={{ fontSize: Math.round(15 * scale), lineHeight: Math.round(20 * scale) }}
                  />
                </View>
              );
            }}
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
  episodeList: {
    justifyContent: "flex-start",
  },
  episodeItem: {
    width: "100%",
  },
  episodeGroupScroll: {
    flexGrow: 0,
  },
  episodeGroupContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  episodeGroupButton: {},
});
