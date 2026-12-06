import React, { forwardRef, useImperativeHandle, useRef } from "react";
import {
  findNodeHandle,
  NativeSyntheticEvent,
  requireNativeComponent,
  StyleProp,
  UIManager,
  ViewStyle,
} from "react-native";

export interface NativeTVPlayerEpisode {
  title: string;
}

export interface NativeTVPlayerSource {
  source: string;
  sourceName: string;
}

export interface NativePlaybackStatusEvent {
  isLoaded: boolean;
  positionMillis: number;
  durationMillis: number;
  isPlaying: boolean;
  isBuffering: boolean;
  didJustFinish: boolean;
  rate: number;
}

export interface NativeTVPlayerProps {
  style?: StyleProp<ViewStyle>;
  url: string;
  title?: string;
  subtitle?: string;
  initialPositionMillis?: number;
  introEndTimeMillis?: number;
  outroStartTimeMillis?: number;
  playbackRate?: number;
  episodes?: NativeTVPlayerEpisode[];
  currentEpisodeIndex?: number;
  sources?: NativeTVPlayerSource[];
  currentSource?: string;
  onPlaybackStatus?: (event: NativeSyntheticEvent<NativePlaybackStatusEvent>) => void;
  onVideoError?: (event: NativeSyntheticEvent<{ error: string }>) => void;
  onSelectEpisode?: (event: NativeSyntheticEvent<{ index: number }>) => void;
  onSelectSource?: (event: NativeSyntheticEvent<{ index: number }>) => void;
  onRateChange?: (event: NativeSyntheticEvent<{ rate: number }>) => void;
  onMarkIntro?: (event: NativeSyntheticEvent<{ positionMillis: number }>) => void;
  onMarkOutro?: (event: NativeSyntheticEvent<{ outroFromEndMillis: number }>) => void;
  onClearIntro?: (event: NativeSyntheticEvent<Record<string, never>>) => void;
  onClearOutro?: (event: NativeSyntheticEvent<Record<string, never>>) => void;
  onDismiss?: (event: NativeSyntheticEvent<Record<string, never>>) => void;
}

export interface NativeTVPlayerHandle {
  pause: () => void;
  play: () => void;
}

const COMPONENT_NAME = "OrionTVNativePlayer";

const RCTOrionTVNativePlayer = requireNativeComponent<NativeTVPlayerProps>(COMPONENT_NAME);

export const NativeTVPlayer = forwardRef<NativeTVPlayerHandle, NativeTVPlayerProps>((props, ref) => {
  const nativeRef = useRef<any>(null);

  const dispatchCommand = (commandName: "pause" | "play") => {
    const nodeHandle = findNodeHandle(nativeRef.current);
    if (!nodeHandle) return;
    const commandId = UIManager.getViewManagerConfig(COMPONENT_NAME)?.Commands?.[commandName];
    if (commandId !== undefined) {
      UIManager.dispatchViewManagerCommand(nodeHandle, commandId, []);
    }
  };

  useImperativeHandle(ref, () => ({
    pause: () => dispatchCommand("pause"),
    play: () => dispatchCommand("play"),
  }));

  return <RCTOrionTVNativePlayer ref={nativeRef} {...props} />;
});

NativeTVPlayer.displayName = "NativeTVPlayer";
