import { useEffect, useRef, useCallback } from "react";
import { useTVEventHandler, HWEvent } from "react-native";
import usePlayerStore from "@/stores/playerStore";

const SEEK_STEP = 10 * 1000; // 快进/快退的时间步长（毫秒）

// 定时器延迟时间（毫秒）
const CONTROLS_TIMEOUT = 5000;

/**
 * 管理播放器控件的显示/隐藏、遥控器事件和自动隐藏定时器。
 * @returns onScreenPress - 一个函数，用于处理屏幕点击事件，以显示控件并重置定时器。
 */
export const useTVRemoteHandler = (enabled = true) => {
  const {
    showControls,
    setShowControls,
    showEpisodeModal,
    showSourceModal,
    showSpeedModal,
    isProgressBarFocused,
    togglePlayPause,
    seek,
  } = usePlayerStore();

  const controlsTimer = useRef<NodeJS.Timeout | null>(null);
  const fastForwardIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // 重置或启动隐藏控件的定时器
  const resetTimer = useCallback(() => {
    // 清除之前的定时器
    if (controlsTimer.current) {
      clearTimeout(controlsTimer.current);
    }
    // 设置新的定时器
    controlsTimer.current = setTimeout(() => {
      setShowControls(false);
    }, CONTROLS_TIMEOUT);
  }, [setShowControls]);

  // 当控件显示时，启动定时器
  useEffect(() => {
    if (showControls) {
      resetTimer();
    } else {
      // 如果控件被隐藏，清除定时器
      if (controlsTimer.current) {
        clearTimeout(controlsTimer.current);
      }
    }

    // 组件卸载时清除定时器
    return () => {
      if (controlsTimer.current) {
        clearTimeout(controlsTimer.current);
      }
    };
  }, [showControls, resetTimer]);

  // 组件卸载时清除快进定时器
  useEffect(() => {
    return () => {
      if (fastForwardIntervalRef.current) {
        clearInterval(fastForwardIntervalRef.current);
      }
    };
  }, []);

  // 处理遥控器事件
  const handleTVEvent = useCallback(
    (event: HWEvent) => {
      if (!enabled) {
        return;
      }
      if (event.eventType === "longRight" || event.eventType === "longLeft") {
        if (event.eventKeyAction !== 0 && fastForwardIntervalRef.current) {
          clearInterval(fastForwardIntervalRef.current);
          fastForwardIntervalRef.current = null;
        }
      }

      if (showEpisodeModal || showSourceModal || showSpeedModal) {
        return;
      }

      resetTimer();

      if (event.eventType === "playPause") {
        togglePlayPause();
        setShowControls(true);
        return;
      }

      if (showControls) {
        if (isProgressBarFocused) {
          switch (event.eventType) {
            case "left":
              seek(-SEEK_STEP);
              break;
            case "longLeft":
              if (!fastForwardIntervalRef.current && event.eventKeyAction === 0) {
                seek(-SEEK_STEP);
                fastForwardIntervalRef.current = setInterval(() => {
                  seek(-SEEK_STEP);
                }, 200);
              }
              break;
            case "right":
              seek(SEEK_STEP);
              break;
            case "longRight":
              if (!fastForwardIntervalRef.current && event.eventKeyAction === 0) {
                seek(SEEK_STEP);
                fastForwardIntervalRef.current = setInterval(() => {
                  seek(SEEK_STEP);
                }, 200);
              }
              break;
          }
        }
        // 控制栏显示且焦点在底部按钮上时，不拦截方向键，避免与按钮焦点切换冲突
        return;
      }

      switch (event.eventType) {
        case "select":
          togglePlayPause();
          setShowControls(true);
          break;
        case "left":
          seek(-SEEK_STEP);
          break;
        case "longLeft":
          if (!fastForwardIntervalRef.current && event.eventKeyAction === 0) {
            seek(-SEEK_STEP);
            fastForwardIntervalRef.current = setInterval(() => {
              seek(-SEEK_STEP);
            }, 200);
          }
          break;
        case "right":
          seek(SEEK_STEP);
          break;
        case "longRight":
          // 长按开始: 启动连续快进
          if (!fastForwardIntervalRef.current && event.eventKeyAction === 0) {
            seek(SEEK_STEP);
            fastForwardIntervalRef.current = setInterval(() => {
              seek(SEEK_STEP);
            }, 200);
          }
          break;
        case "down":
          setShowControls(true);
          break;
      }
    },
    [
      enabled,
      showControls,
      showEpisodeModal,
      showSourceModal,
      showSpeedModal,
      isProgressBarFocused,
      setShowControls,
      resetTimer,
      togglePlayPause,
      seek,
    ]
  );

  useTVEventHandler(handleTVEvent);

  // 处理屏幕点击事件
  const onScreenPress = () => {
    // 切换控件的显示状态
    const newShowControls = !showControls;
    setShowControls(newShowControls);

    // 如果控件变为显示状态，则重置定时器
    if (newShowControls) {
      resetTimer();
    }
  };

  return { onScreenPress };
};
