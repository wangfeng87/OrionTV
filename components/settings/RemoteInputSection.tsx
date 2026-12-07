import React, { useCallback } from "react";
import { View, Switch, StyleSheet, Pressable, Animated, Platform, TouchableOpacity } from "react-native";
import { useTVEventHandler } from "react-native";
import { ThemedText } from "@/components/ThemedText";
import { SettingsSection } from "./SettingsSection";
import { useSettingsStore } from "@/stores/settingsStore";
import { useRemoteControlStore } from "@/stores/remoteControlStore";
import { useButtonAnimation } from "@/hooks/useAnimation";
import { Colors } from "@/constants/Colors";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

interface RemoteInputSectionProps {
  onChanged: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onPress?: () => void;
}

export const RemoteInputSection: React.FC<RemoteInputSectionProps> = ({ onChanged, onFocus, onBlur, onPress }) => {
  const { remoteInputEnabled, setRemoteInputEnabled } = useSettingsStore();
  const { isServerRunning, serverUrl, error } = useRemoteControlStore();
  const [isFocused, setIsFocused] = React.useState(false);
  const animationStyle = useButtonAnimation(isFocused, 1.2);
  const { deviceType, spacing } = useResponsiveLayout();
  const scale = useScale();
  const styles = createStyles(deviceType, spacing, scale);

  const handleToggle = useCallback(
    (enabled: boolean) => {
      setRemoteInputEnabled(enabled);
      onChanged();
    },
    [setRemoteInputEnabled, onChanged]
  );

  const handleSectionFocus = () => {
    setIsFocused(true);
    onFocus?.();
  };

  const handleSectionBlur = () => {
    setIsFocused(false);
    onBlur?.();
  };

  const handlePress = () => {
    handleToggle(!remoteInputEnabled);
  }

  // TV遥控器事件处理
  const handleTVEvent = React.useCallback(
    (event: any) => {
      if (isFocused && event.eventType === "select") {
        handleToggle(!remoteInputEnabled);
      }
    },
    [isFocused, remoteInputEnabled, handleToggle]
  );

  useTVEventHandler(handleTVEvent);

  return (
    <SettingsSection focusable onFocus={handleSectionFocus} onBlur={handleSectionBlur}
      {...Platform.isTV || deviceType !== 'tv' ? undefined : { onPress: handlePress }}
    >
      <Pressable style={styles.settingItem} onFocus={handleSectionFocus} onBlur={handleSectionBlur}>
        <View style={styles.settingInfo}>
          <ThemedText style={styles.settingName}>启用远程输入</ThemedText>
        </View>
        <Animated.View style={[animationStyle, styles.toggleWrapper]}>
          {Platform.OS === 'ios' && deviceType === 'tv' ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handlePress()}
              style={styles.tvToggleButton}
            >
              <ThemedText style={styles.tvToggleText}>{remoteInputEnabled ? '已启用' : '已禁用'}</ThemedText>
            </TouchableOpacity>
          ) : (
            <Switch
              value={remoteInputEnabled}
              onValueChange={() => { }} // 禁用Switch的直接交互
              trackColor={{ false: "#767577", true: Colors.dark.primary }}
              thumbColor={remoteInputEnabled ? "#ffffff" : "#f4f3f4"}
              pointerEvents="none"
            />
          )
          }
        </Animated.View>
      </Pressable>

      {remoteInputEnabled && (
        <View style={styles.statusContainer}>
          <View style={styles.statusItem}>
            <ThemedText style={styles.statusLabel}>服务状态：</ThemedText>
            <ThemedText style={[styles.statusValue, { color: isServerRunning ? Colors.dark.primary : "#FF6B6B" }]}>
              {isServerRunning ? "运行中" : "已停止"}
            </ThemedText>
          </View>

          {serverUrl && (
            <View style={styles.statusItem}>
              <ThemedText style={styles.statusLabel}>访问地址：</ThemedText>
              <ThemedText style={styles.statusValue}>{serverUrl}</ThemedText>
            </View>
          )}

          {error && (
            <View style={styles.statusItem}>
              <ThemedText style={styles.statusLabel}>错误：</ThemedText>
              <ThemedText style={[styles.statusValue, { color: "#FF6B6B" }]}>{error}</ThemedText>
            </View>
          )}
        </View>
      )}
    </SettingsSection>
  );
};

const createStyles = (deviceType: string, spacing: number, scale: number) => {
  const isTV = deviceType === "tv";
  const minTouchTarget = isTV ? Math.round(60 * scale) : deviceType === "tablet" ? 48 : 44;
  const titleFontSize = Math.round(16 * scale);
  const bodyFontSize = Math.round(14 * scale);

  return StyleSheet.create({
    settingItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: spacing * 0.75,
    },
    settingInfo: {
      flex: 1,
      paddingRight: spacing,
    },
    settingName: {
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
      fontWeight: "bold",
      marginBottom: spacing * 0.25,
    },
    toggleWrapper: {
      marginRight: isTV ? spacing * 0.75 : 0,
    },
    tvToggleButton: {
      minHeight: minTouchTarget,
      minWidth: Math.round(90 * scale),
      paddingHorizontal: spacing,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: Math.round(8 * scale),
      backgroundColor: "#2a2a2c",
    },
    tvToggleText: {
      fontSize: bodyFontSize,
      lineHeight: Math.round(bodyFontSize * 1.3),
      fontWeight: "600",
    },
    statusContainer: {
      marginTop: spacing,
      padding: spacing,
      backgroundColor: "#2a2a2c",
      borderRadius: Math.round(8 * scale),
    },
    statusItem: {
      flexDirection: "row",
      marginBottom: spacing * 0.5,
    },
    statusLabel: {
      fontSize: bodyFontSize,
      lineHeight: Math.round(bodyFontSize * 1.3),
      color: "#ccc",
      minWidth: Math.round(80 * scale),
    },
    statusValue: {
      fontSize: bodyFontSize,
      lineHeight: Math.round(bodyFontSize * 1.3),
      flex: 1,
      flexShrink: 1,
    },
  });
};
