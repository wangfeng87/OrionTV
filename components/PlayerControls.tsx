import React from "react";
import { View, Text, StyleSheet, Pressable, TVFocusGuideView } from "react-native";
import { Pause, Play, SkipForward, List, Tv, ArrowDownToDot, ArrowUpFromDot, Gauge } from "lucide-react-native";
import { ThemedText } from "@/components/ThemedText";
import { MediaButton } from "@/components/MediaButton";

import { Colors } from "@/constants/Colors";
import usePlayerStore from "@/stores/playerStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";
import useDetailStore from "@/stores/detailStore";
import { useSources } from "@/stores/sourceStore";

interface PlayerControlsProps {
  showControls: boolean;
  setShowControls: (show: boolean) => void;
}

export const PlayerControls: React.FC<PlayerControlsProps> = ({ showControls, setShowControls }) => {
  const {
    currentEpisodeIndex,
    episodes,
    status,
    isSeeking,
    seekPosition,
    progressPosition,
    isProgressBarFocused,
    playbackRate,
    togglePlayPause,
    playEpisode,
    setShowEpisodeModal,
    setShowSourceModal,
    setShowSpeedModal,
    setIsProgressBarFocused,
    setIntroEndTime,
    setOutroStartTime,
    introEndTime,
    outroStartTime,
  } = usePlayerStore();

  const { detail } = useDetailStore();
  const resources = useSources();
  const { deviceType, spacing } = useResponsiveLayout();
  const scale = useScale();
  const uiScale = deviceType === "tv" ? scale : 1;
  const minProgressTouchHeight = deviceType === "tv" ? Math.round(60 * scale) : deviceType === "tablet" ? 48 : 44;
  const titleFontSize = Math.round(18 * uiScale);
  const iconSize = Math.round(24 * uiScale);

  const videoTitle = detail?.title || "";
  const currentEpisode = episodes[currentEpisodeIndex];
  const currentEpisodeTitle = currentEpisode?.title;
  const currentSource = resources.find((r) => r.source === detail?.source);
  const currentSourceName = currentSource?.source_name;
  const hasNextEpisode = currentEpisodeIndex < (episodes.length || 0) - 1;

  const formatTime = (milliseconds: number) => {
    if (!milliseconds) return "00:00";
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  const onPlayNextEpisode = () => {
    if (hasNextEpisode) {
      playEpisode(currentEpisodeIndex + 1);
    }
  };

  const displayedPositionMillis =
    status?.isLoaded && status.durationMillis
      ? isSeeking
        ? seekPosition * status.durationMillis
        : status.positionMillis
      : 0;
  const displayedProgress = Math.max(0, Math.min(1, isSeeking ? seekPosition : progressPosition));

  return (
    <View style={[styles.controlsOverlay, { padding: spacing * 1.25 }]}>
      <View style={styles.topControls}>
        <Text
          style={[
            styles.controlTitle,
            {
              fontSize: titleFontSize,
              lineHeight: Math.round(titleFontSize * 1.3),
              paddingTop: spacing * 0.5,
              marginHorizontal: spacing * 0.75,
            },
          ]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {videoTitle} {currentEpisodeTitle ? `- ${currentEpisodeTitle}` : ""}{" "}
          {currentSourceName ? `(${currentSourceName})` : ""}
        </Text>
      </View>

      <View style={styles.bottomControlsContainer}>
        <Pressable
          style={[
            styles.progressBarContainer,
            { minHeight: minProgressTouchHeight, marginTop: spacing * 0.5 },
            isProgressBarFocused && styles.progressBarContainerFocused,
          ]}
          onFocus={() => setIsProgressBarFocused(true)}
          onBlur={() => setIsProgressBarFocused(false)}
          onPress={togglePlayPause}
        >
          <View
            style={[
              styles.progressBarTrack,
              { height: Math.round(8 * uiScale), borderRadius: Math.round(4 * uiScale) },
              isProgressBarFocused && { height: Math.round(12 * uiScale), borderRadius: Math.round(6 * uiScale) },
            ]}
          >
            <View style={styles.progressBarBackground} />
            <View
              style={[
                styles.progressBarFilled,
                isProgressBarFocused && styles.progressBarFilledFocused,
                {
                  width: `${displayedProgress * 100}%`,
                },
              ]}
            />
          </View>
        </Pressable>

        <ThemedText style={{ color: "white", marginTop: spacing * 0.4 }}>
          {status?.isLoaded
            ? `${formatTime(displayedPositionMillis)} / ${formatTime(status.durationMillis || 0)}`
            : "00:00 / 00:00"}
          {isProgressBarFocused ? "  (左右键快进/快退)" : ""}
        </ThemedText>

        <TVFocusGuideView autoFocus trapFocusDown style={[styles.bottomControls, { gap: Math.round(12 * uiScale), marginTop: spacing }]}>
          <MediaButton onPress={setIntroEndTime} timeLabel={introEndTime ? formatTime(introEndTime) : undefined}>
            <ArrowDownToDot color="white" size={iconSize} />
          </MediaButton>

          <MediaButton onPress={togglePlayPause} hasTVPreferredFocus={showControls}>
            {status?.isLoaded && status.isPlaying ? (
              <Pause color="white" size={iconSize} />
            ) : (
              <Play color="white" size={iconSize} />
            )}
          </MediaButton>

          <MediaButton onPress={onPlayNextEpisode} disabled={!hasNextEpisode}>
            <SkipForward color={hasNextEpisode ? "white" : "#666"} size={iconSize} />
          </MediaButton>

          <MediaButton onPress={setOutroStartTime} timeLabel={outroStartTime ? formatTime(outroStartTime) : undefined}>
            <ArrowUpFromDot color="white" size={iconSize} />
          </MediaButton>

          <MediaButton onPress={() => setShowEpisodeModal(true)}>
            <List color="white" size={iconSize} />
          </MediaButton>

          <MediaButton onPress={() => setShowSpeedModal(true)} timeLabel={playbackRate !== 1.0 ? `${playbackRate}x` : undefined}>
            <Gauge color="white" size={iconSize} />
          </MediaButton>

          <MediaButton onPress={() => setShowSourceModal(true)}>
            <Tv color="white" size={iconSize} />
          </MediaButton>
        </TVFocusGuideView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  controlsOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "space-between",
    padding: 20,
  },
  topControls: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  controlTitle: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 10,
  },
  bottomControlsContainer: {
    width: "100%",
    alignItems: "center",
  },
  bottomControls: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
    marginTop: 15,
  },
  progressBarContainer: {
    width: "100%",
    height: 28,
    justifyContent: "center",
    marginTop: 10,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "transparent",
  },
  progressBarContainerFocused: {
    borderColor: Colors.dark.primary,
    backgroundColor: "rgba(0, 187, 94, 0.12)",
  },
  progressBarTrack: {
    width: "100%",
    height: 8,
    position: "relative",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarTrackFocused: {
    height: 12,
    borderRadius: 6,
  },
  progressBarBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  progressBarFilled: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "#fff",
  },
  progressBarFilledFocused: {
    backgroundColor: Colors.dark.primary,
  },
  controlButton: {
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  topRightContainer: {
    padding: 10,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 44, // Match TouchableOpacity default size for alignment
  },
  resolutionText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
});
