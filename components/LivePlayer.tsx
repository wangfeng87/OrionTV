import React, { useRef, useState, useEffect, useCallback } from "react";
import { View, StyleSheet, Text, ActivityIndicator } from "react-native";
import { Video, ResizeMode, AVPlaybackStatus } from "expo-av";
import { useKeepAwake } from "expo-keep-awake";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";
import { StyledButton } from "@/components/StyledButton";
import Logger from "@/utils/Logger";

const logger = Logger.withTag("LivePlayer");

interface LivePlayerProps {
  streamUrl: string | null;
  channelTitle?: string | null;
  emptyMessage?: string;
  onPlaybackStatusUpdate: (status: AVPlaybackStatus) => void;
}

const PLAYBACK_TIMEOUT = 15000; // 15 seconds

export default function LivePlayer({
  streamUrl,
  channelTitle,
  emptyMessage = "按向下键选择频道",
  onPlaybackStatusUpdate,
}: LivePlayerProps) {
  const video = useRef<Video>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isTimeout, setIsTimeout] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { spacing } = useResponsiveLayout();
  const scale = useScale();
  const styles = createStyles(spacing, scale);
  useKeepAwake();

  const startPlaybackTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      logger.warn(`Playback timeout for URL: ${streamUrl}`);
      setIsTimeout(true);
      setIsLoading(false);
      setErrorDetail("连接超时，请按重试或左/右键切换频道");
    }, PLAYBACK_TIMEOUT);
  }, [streamUrl]);

  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    if (streamUrl) {
      setIsLoading(true);
      setIsTimeout(false);
      setErrorDetail(null);
      startPlaybackTimeout();
    } else {
      setIsLoading(false);
      setIsTimeout(false);
      setErrorDetail(null);
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [streamUrl, retryCount, startPlaybackTimeout]);

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
  };

  const handlePlaybackStatusUpdate = (status: AVPlaybackStatus) => {
    if (status.isLoaded) {
      if (status.isPlaying) {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        setIsLoading(false);
        setIsTimeout(false);
        setErrorDetail(null);
      } else if (status.isBuffering) {
        setIsLoading(true);
      }
    } else if (status.error) {
      logger.error(`Playback status error: ${status.error}`);
      setIsLoading(false);
      setIsTimeout(true);
      setErrorDetail(status.error);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    }
    onPlaybackStatusUpdate(status);
  };

  if (!streamUrl) {
    return (
      <View style={styles.container}>
        <Text style={styles.messageText}>{emptyMessage}</Text>
      </View>
    );
  }

  if (isTimeout) {
    return (
      <View style={styles.container}>
        <Text style={styles.messageText}>加载失败{channelTitle ? `（${channelTitle}）` : ""}</Text>
        {errorDetail ? <Text style={styles.subMessageText}>{errorDetail}</Text> : null}
        <StyledButton
          text="重新加载"
          onPress={handleRetry}
          variant="primary"
          hasTVPreferredFocus={true}
          style={styles.retryButton}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Video
        key={`${streamUrl}-${retryCount}`}
        ref={video}
        style={styles.video}
        source={{
          uri: streamUrl,
        }}
        resizeMode={ResizeMode.CONTAIN}
        shouldPlay
        onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
        onError={(e) => {
          logger.error("Video onError:", e);
          setIsTimeout(true);
          setIsLoading(false);
          setErrorDetail(typeof e === "string" ? e : "无法播放该直播流，可按左/右键切换频道");
        }}
      />
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.messageText}>加载中...</Text>
        </View>
      )}
      {channelTitle && !isLoading && !isTimeout && (
        <View style={styles.overlay}>
          <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
            {channelTitle}
          </Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (spacing: number, scale: number) => {
  const titleFontSize = Math.round(18 * scale);
  const messageFontSize = Math.round(16 * scale);

  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "#000",
    },
    video: {
      flex: 1,
      alignSelf: "stretch",
    },
    overlay: {
      position: "absolute",
      top: spacing * 1.25,
      left: spacing * 1.25,
      maxWidth: "80%",
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      padding: spacing * 0.75,
      borderRadius: Math.round(6 * scale),
    },
    title: {
      color: "#fff",
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
    },
    messageText: {
      color: "#fff",
      fontSize: messageFontSize,
      lineHeight: Math.round(messageFontSize * 1.35),
      marginTop: spacing * 0.75,
      textAlign: "center",
      paddingHorizontal: spacing,
    },
    subMessageText: {
      color: "#aaa",
      fontSize: Math.round(14 * scale),
      lineHeight: Math.round(14 * scale * 1.35),
      marginTop: spacing * 0.5,
      textAlign: "center",
      paddingHorizontal: spacing,
    },
    retryButton: {
      marginTop: spacing,
      paddingHorizontal: spacing * 1.5,
      minHeight: Math.round(48 * scale),
    },
    loadingOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0, 0, 0, 0.5)",
    },
  });
};
