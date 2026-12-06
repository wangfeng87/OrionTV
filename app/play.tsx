import React, { useEffect, useRef, useCallback, memo, useMemo, useState } from "react";
import { StyleSheet, TouchableOpacity, BackHandler, AppState, AppStateStatus, View, Platform } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Video, AVPlaybackStatus } from "expo-av";
import { useKeepAwake } from "expo-keep-awake";
import { ThemedView } from "@/components/ThemedView";
import { PlayerControls } from "@/components/PlayerControls";
import { EpisodeSelectionModal } from "@/components/EpisodeSelectionModal";
import { SourceSelectionModal } from "@/components/SourceSelectionModal";
import { SpeedSelectionModal } from "@/components/SpeedSelectionModal";
import { SeekingBar } from "@/components/SeekingBar";
import { NativeTVPlayer, NativeTVPlayerHandle, NativePlaybackStatusEvent } from "@/components/NativeTVPlayer";
// import { NextEpisodeOverlay } from "@/components/NextEpisodeOverlay";
import VideoLoadingAnimation from "@/components/VideoLoadingAnimation";
import useDetailStore from "@/stores/detailStore";
import { useTVRemoteHandler } from "@/hooks/useTVRemoteHandler";
import Toast from "react-native-toast-message";
import usePlayerStore, { selectCurrentEpisode } from "@/stores/playerStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useVideoHandlers } from "@/hooks/useVideoHandlers";
import Logger from '@/utils/Logger';

const logger = Logger.withTag('PlayScreen');

// 优化的加载动画组件
const LoadingContainer = memo(
  ({ style, currentEpisode }: { style: any; currentEpisode: { url: string; title: string } | undefined }) => {
    logger.info(
      `[PERF] Video component NOT rendered - waiting for valid URL. currentEpisode: ${!!currentEpisode}, url: ${
        currentEpisode?.url ? "exists" : "missing"
      }`
    );
    return (
      <View style={style}>
        <VideoLoadingAnimation showProgressBar />
      </View>
    );
  }
);

LoadingContainer.displayName = "LoadingContainer";

// 移到组件外部避免重复创建
const createResponsiveStyles = (deviceType: string) => {
  const isMobile = deviceType === "mobile";
  const isTablet = deviceType === "tablet";

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "black",
      // 移动端和平板端可能需要状态栏处理
      ...(isMobile || isTablet ? { paddingTop: 0 } : {}),
    },
    videoContainer: {
      ...StyleSheet.absoluteFillObject,
      // 为触摸设备添加更多的交互区域
      ...(isMobile || isTablet ? { zIndex: 1 } : {}),
    },
    videoPlayer: {
      ...StyleSheet.absoluteFillObject,
    },
    loadingContainer: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0, 0, 0, 0.8)",
      justifyContent: "center",
      alignItems: "center",
      zIndex: 10,
    },
  });
};

export default function PlayScreen() {
  const videoRef = useRef<Video>(null);
  const nativePlayerRef = useRef<NativeTVPlayerHandle>(null);
  const router = useRouter();
  useKeepAwake();

  // 响应式布局配置
  const { deviceType } = useResponsiveLayout();
  const isAppleTVNative = Platform.OS === "ios" && Platform.isTV;
  const [nativePlayerMounted, setNativePlayerMounted] = useState(false);

  const {
    episodeIndex: episodeIndexStr,
    position: positionStr,
    source: sourceStr,
    id: videoId,
    title: videoTitle,
  } = useLocalSearchParams<{
    episodeIndex: string;
    position?: string;
    source?: string;
    id?: string;
    title?: string;
  }>();
  const episodeIndex = parseInt(episodeIndexStr || "0", 10);
  const position = positionStr ? parseInt(positionStr, 10) : undefined;

  const { detail, searchResults, setDetail } = useDetailStore();
  const source = sourceStr || detail?.source;
  const id = videoId || detail?.id.toString();
  const title = videoTitle || detail?.title;
  const {
    isLoading,
    showControls,
    episodes,
    currentEpisodeIndex,
    status,
    // showNextEpisodeOverlay,
    initialPosition,
    introEndTime,
    outroStartTime,
    playbackRate,
    setVideoRef,
    handlePlaybackStatusUpdate,
    setShowControls,
    playEpisode,
    setPlaybackRate,
    setIntroEndTime,
    setOutroStartTime,
    handleVideoError,
    // setShowNextEpisodeOverlay,
    reset,
    loadVideo,
  } = usePlayerStore();
  const currentEpisode = usePlayerStore(selectCurrentEpisode);

  // 使用Video事件处理hook
  const { videoProps } = useVideoHandlers({
    videoRef,
    currentEpisode,
    initialPosition,
    introEndTime,
    playbackRate,
    handlePlaybackStatusUpdate,
    deviceType,
    detail: detail || undefined,
  });

  // TV遥控器处理 - 总是调用hook，但原生Apple TV播放器期间禁用RN监听避免抢占事件
  const tvRemoteHandler = useTVRemoteHandler(!isAppleTVNative && deviceType === "tv");

  useEffect(() => {
    if (isAppleTVNative && currentEpisode?.url && !nativePlayerMounted) {
      setNativePlayerMounted(true);
    }
  }, [isAppleTVNative, currentEpisode?.url, nativePlayerMounted]);

  // 优化的动态样式 - 使用useMemo避免重复计算
  const dynamicStyles = useMemo(() => createResponsiveStyles(deviceType), [deviceType]);

  useEffect(() => {
    const perfStart = performance.now();
    logger.info(`[PERF] PlayScreen useEffect START - source: ${source}, id: ${id}, title: ${title}`);

    setVideoRef(videoRef);
    if (source && id && title) {
      logger.info(`[PERF] Calling loadVideo with episodeIndex: ${episodeIndex}, position: ${position}`);
      loadVideo({ source, id, episodeIndex, position, title });
    } else {
      logger.info(`[PERF] Missing required params - source: ${!!source}, id: ${!!id}, title: ${!!title}`);
    }

    const perfEnd = performance.now();
    logger.info(`[PERF] PlayScreen useEffect END - took ${(perfEnd - perfStart).toFixed(2)}ms`);

    return () => {
      logger.info(`[PERF] PlayScreen unmounting - calling reset()`);
      reset(); // Reset state when component unmounts
    };
  }, [episodeIndex, source, position, setVideoRef, reset, loadVideo, id, title]);

  // 优化的屏幕点击处理
  const onScreenPress = useCallback(() => {
    if (deviceType === "tv") {
      tvRemoteHandler.onScreenPress();
    } else {
      setShowControls(!showControls);
    }
  }, [deviceType, tvRemoteHandler, setShowControls, showControls]);

  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === "background" || nextAppState === "inactive") {
        if (isAppleTVNative) {
          nativePlayerRef.current?.pause();
        } else {
          videoRef.current?.pauseAsync();
        }
      }
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [isAppleTVNative]);

  useEffect(() => {
    const backAction = () => {
      if (showControls) {
        setShowControls(false);
        return true;
      }
      router.back();
      return true;
    };

    const backHandler = BackHandler.addEventListener("hardwareBackPress", backAction);

    return () => backHandler.remove();
  }, [showControls, setShowControls, router]);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout | null = null;

    if (isLoading) {
      timeoutId = setTimeout(() => {
        if (usePlayerStore.getState().isLoading) {
          usePlayerStore.setState({ isLoading: false });
          Toast.show({ type: "error", text1: "播放超时，请重试" });
        }
      }, 60000); // 1 minute
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [isLoading]);

  const nativeSources = useMemo(
    () =>
      searchResults.map((item) => ({
        source: item.source,
        sourceName: item.source_name,
      })),
    [searchResults]
  );

  const nativeEpisodes = useMemo(
    () =>
      episodes.map((ep) => ({
        title: ep.title,
      })),
    [episodes]
  );

  const handleNativePlaybackStatus = useCallback(
    (event: { nativeEvent: NativePlaybackStatusEvent }) => {
      const payload = event.nativeEvent;
      if (payload.isLoaded && usePlayerStore.getState().isLoading) {
        usePlayerStore.setState({ isLoading: false });
      }
      const mappedStatus: AVPlaybackStatus = payload.isLoaded
        ? {
            isLoaded: true,
            uri: currentEpisode?.url || "",
            progressUpdateIntervalMillis: 500,
            positionMillis: payload.positionMillis,
            durationMillis: payload.durationMillis,
            playableDurationMillis: payload.durationMillis,
            seekMillisToleranceBefore: 0,
            seekMillisToleranceAfter: 0,
            shouldPlay: payload.isPlaying,
            isPlaying: payload.isPlaying,
            isBuffering: payload.isBuffering,
            rate: payload.rate || playbackRate,
            shouldCorrectPitch: true,
            volume: 1,
            isMuted: false,
            audioPan: 0,
            isLooping: false,
            didJustFinish: payload.didJustFinish,
          }
        : { isLoaded: false };
      handlePlaybackStatusUpdate(mappedStatus);
    },
    [currentEpisode?.url, handlePlaybackStatusUpdate, playbackRate]
  );

  const handleNativeSelectSource = useCallback(
    (event: { nativeEvent: { index: number } }) => {
      const idx = event.nativeEvent.index;
      const target = searchResults[idx];
      if (!target || target.source === detail?.source) return;
      setDetail(target);
      const currentPosition = status?.isLoaded ? status.positionMillis : undefined;
      loadVideo({
        source: target.source,
        id: target.id.toString(),
        episodeIndex: currentEpisodeIndex,
        title: target.title,
        position: currentPosition,
      });
    },
    [searchResults, detail?.source, setDetail, status, loadVideo, currentEpisodeIndex]
  );

  if (!detail) {
    return <VideoLoadingAnimation showProgressBar />;
  }

  if (isAppleTVNative) {
    const mainTitle = [detail.title, currentEpisode?.title].filter(Boolean).join(" - ");
    return (
      <ThemedView style={dynamicStyles.container}>
        {nativePlayerMounted ? (
          <NativeTVPlayer
            ref={nativePlayerRef}
            style={dynamicStyles.videoPlayer}
            url={currentEpisode?.url || ""}
            title={mainTitle}
            subtitle={detail.source_name || ""}
            initialPositionMillis={initialPosition}
            introEndTimeMillis={introEndTime || 0}
            outroStartTimeMillis={outroStartTime || 0}
            playbackRate={playbackRate}
            episodes={nativeEpisodes}
            currentEpisodeIndex={currentEpisodeIndex}
            sources={nativeSources}
            currentSource={detail.source}
            onPlaybackStatus={handleNativePlaybackStatus}
            onVideoError={(e) => {
              if (currentEpisode?.url) {
                logger.error(`[NATIVE_VIDEO_ERROR] ${e.nativeEvent.error}`);
                handleVideoError("other", currentEpisode.url);
              }
            }}
            onSelectEpisode={(e) => playEpisode(e.nativeEvent.index)}
            onSelectSource={handleNativeSelectSource}
            onRateChange={(e) => setPlaybackRate(e.nativeEvent.rate)}
            onMarkIntro={(e) => setIntroEndTime(e.nativeEvent.positionMillis)}
            onMarkOutro={(e) => setOutroStartTime(e.nativeEvent.outroFromEndMillis)}
            onClearIntro={() => {
              usePlayerStore.setState({ introEndTime: undefined });
              usePlayerStore.getState()._savePlayRecord({ introEndTime: undefined }, { immediate: true });
            }}
            onClearOutro={() => {
              usePlayerStore.setState({ outroStartTime: undefined });
              usePlayerStore.getState()._savePlayRecord({ outroStartTime: undefined }, { immediate: true });
            }}
            onDismiss={() => router.back()}
          />
        ) : (
          <LoadingContainer style={dynamicStyles.loadingContainer} currentEpisode={currentEpisode} />
        )}
      </ThemedView>
    );
  }

  return (
    <ThemedView style={dynamicStyles.container}>
      {deviceType === "tv" ? (
        <View style={dynamicStyles.videoContainer}>
          {/* 条件渲染Video组件：只有在有有效URL时才渲染 */}
          {currentEpisode?.url ? (
            <Video ref={videoRef} style={dynamicStyles.videoPlayer} {...videoProps} />
          ) : (
            <LoadingContainer style={dynamicStyles.loadingContainer} currentEpisode={currentEpisode} />
          )}
        </View>
      ) : (
        <TouchableOpacity
          activeOpacity={1}
          style={dynamicStyles.videoContainer}
          onPress={onScreenPress}
          disabled={showControls} // 移动端和平板端在显示控制条时禁用触摸
        >
          {/* 条件渲染Video组件：只有在有有效URL时才渲染 */}
          {currentEpisode?.url ? (
            <Video ref={videoRef} style={dynamicStyles.videoPlayer} {...videoProps} />
          ) : (
            <LoadingContainer style={dynamicStyles.loadingContainer} currentEpisode={currentEpisode} />
          )}
        </TouchableOpacity>
      )}

      {showControls && deviceType === "tv" && (
        <PlayerControls showControls={showControls} setShowControls={setShowControls} />
      )}

      <SeekingBar />

      {/* 只在Video组件存在且正在加载时显示加载动画覆盖层 */}
      {currentEpisode?.url && isLoading && (
        <View style={dynamicStyles.loadingContainer}>
          <VideoLoadingAnimation showProgressBar />
        </View>
      )}

      {/* <NextEpisodeOverlay visible={showNextEpisodeOverlay} onCancel={() => setShowNextEpisodeOverlay(false)} /> */}

      <EpisodeSelectionModal />
      <SourceSelectionModal />
      <SpeedSelectionModal />
    </ThemedView>
  );
}
