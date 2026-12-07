import React, { useState, useRef, useImperativeHandle, forwardRef } from "react";
import { View, TextInput, StyleSheet, Animated, Platform } from "react-native";
import { useTVEventHandler } from "react-native";
import { ThemedText } from "@/components/ThemedText";
import { SettingsSection } from "./SettingsSection";
import { useSettingsStore } from "@/stores/settingsStore";
import { useRemoteControlStore } from "@/stores/remoteControlStore";
import { useButtonAnimation } from "@/hooks/useAnimation";
import { Colors } from "@/constants/Colors";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

interface APIConfigSectionProps {
  onChanged: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onPress?: () => void;
  hideDescription?: boolean;
}

export interface APIConfigSectionRef {
  setInputValue: (value: string) => void;
}

export const APIConfigSection = forwardRef<APIConfigSectionRef, APIConfigSectionProps>(
  ({ onChanged, onFocus, onBlur, onPress, hideDescription = false }, ref) => {
    const { apiBaseUrl, setApiBaseUrl, remoteInputEnabled } = useSettingsStore();
    const { serverUrl } = useRemoteControlStore();
    const [isInputFocused, setIsInputFocused] = useState(false);
    const [isSectionFocused, setIsSectionFocused] = useState(false);
    const inputRef = useRef<TextInput>(null);
    const inputAnimationStyle = useButtonAnimation(isSectionFocused, 1.01);
    const { deviceType, spacing } = useResponsiveLayout();
    const scale = useScale();
    const styles = createStyles(deviceType, spacing, scale);

    const handleUrlChange = (url: string) => {
      setApiBaseUrl(url);
      onChanged();
    };

    useImperativeHandle(ref, () => ({
      setInputValue: (value: string) => {
        setApiBaseUrl(value);
        onChanged();
      },
    }));

    const handleSectionFocus = () => {
      setIsSectionFocused(true);
      onFocus?.();
    };

    const handleSectionBlur = () => {
      setIsSectionFocused(false);
      onBlur?.();
    };

    // TV遥控器事件处理
    const handleTVEvent = React.useCallback(
      (event: any) => {
        if (isSectionFocused && event.eventType === "select") {
          inputRef.current?.focus();
        }
      },
      [isSectionFocused]
    );

    const handlePress = () => {
      inputRef.current?.focus();
      onPress?.();
    }

    useTVEventHandler(handleTVEvent);

    const [selection, setSelection] = useState<{ start: number; end: number }>({
      start: 0,
      end: 0,
    });
    // 当用户手动移动光标或选中文本时，同步到 state（可选）
    const onSelectionChange = ({
      nativeEvent: { selection },
    }: any) => {
      setSelection(selection);
    };

    return (
      <SettingsSection focusable onFocus={handleSectionFocus} onBlur={handleSectionBlur}
        {...Platform.isTV || deviceType !== 'tv' ? undefined : { onPress: handlePress }}
      >
        <View style={styles.inputContainer}>
          <View style={styles.titleContainer}>
            <ThemedText style={styles.sectionTitle}>API 地址</ThemedText>
            {!hideDescription && remoteInputEnabled && serverUrl && (
              <ThemedText style={styles.subtitle} numberOfLines={2} ellipsizeMode="tail">
                用手机访问 {serverUrl}，可远程输入
              </ThemedText>
            )}
          </View>
          <Animated.View style={inputAnimationStyle}>
            <TextInput
              ref={inputRef}
              style={[styles.input, isInputFocused && styles.inputFocused]}
              value={apiBaseUrl}
              onChangeText={handleUrlChange}
              placeholder="输入服务器地址"
              placeholderTextColor="#888"
              autoCapitalize="none"
              autoCorrect={false}
              onFocus={() => {
                setIsInputFocused(true);
                // 将光标移动到文本末尾
                const end = apiBaseUrl.length;
                setSelection({ start: end, end: end });
                // 有时需要延迟一下，让系统先完成 focus 再设置 selection
                //（在 Android 上更可靠）
                setTimeout(() => {
                  // 对于受控的 selection 已经生效，这里仅作保险
                  inputRef.current?.setNativeProps({ selection: { start: end, end: end } });
                }, 0);
              }}
              selection={selection}
              onSelectionChange={onSelectionChange} // 可选

              onBlur={() => setIsInputFocused(false)}
            />
          </Animated.View>
        </View>
      </SettingsSection>
    );
  }
);

APIConfigSection.displayName = "APIConfigSection";

const createStyles = (deviceType: string, spacing: number, scale: number) => {
  const isTV = deviceType === "tv";
  const minInputHeight = isTV ? Math.round(60 * scale) : deviceType === "tablet" ? 48 : 44;
  const titleFontSize = Math.round(16 * scale);
  const subtitleFontSize = Math.round(12 * scale);
  const inputFontSize = Math.round(16 * scale);

  return StyleSheet.create({
    titleContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: spacing * 0.5,
      marginBottom: spacing * 0.5,
    },
    sectionTitle: {
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
      fontWeight: "bold",
      marginRight: spacing * 0.5,
    },
    subtitle: {
      fontSize: subtitleFontSize,
      lineHeight: Math.round(subtitleFontSize * 1.35),
      color: "#888",
      fontStyle: "italic",
      flexShrink: 1,
    },
    inputContainer: {
      marginBottom: spacing * 0.75,
    },
    label: {
      fontSize: titleFontSize,
      marginBottom: spacing * 0.5,
      color: "#ccc",
    },
    input: {
      minHeight: minInputHeight,
      borderWidth: 2,
      borderRadius: Math.round(8 * scale),
      paddingHorizontal: spacing,
      paddingVertical: spacing * 0.5,
      fontSize: inputFontSize,
      backgroundColor: "#3a3a3c",
      color: "white",
      borderColor: "transparent",
    },
    inputFocused: {
      borderColor: Colors.dark.primary,
      ...(isTV
        ? {}
        : {
            shadowColor: Colors.dark.primary,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.8,
            shadowRadius: 10,
            elevation: 5,
          }),
    },
  });
};
