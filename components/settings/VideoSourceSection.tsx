import React, { useState, useCallback } from "react";
import { StyleSheet, Switch, FlatList, Pressable, Animated } from "react-native";
import { useTVEventHandler } from "react-native";
import { ThemedText } from "@/components/ThemedText";
import { SettingsSection } from "./SettingsSection";
import { useSettingsStore } from "@/stores/settingsStore";
import useSourceStore, { useSources } from "@/stores/sourceStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

interface VideoSourceSectionProps {
  onChanged: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
}

export const VideoSourceSection: React.FC<VideoSourceSectionProps> = ({ onChanged, onFocus, onBlur }) => {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [isSectionFocused, setIsSectionFocused] = useState(false);
  const { videoSource } = useSettingsStore();
  const resources = useSources();
  const { toggleResourceEnabled } = useSourceStore();
  const { deviceType, spacing } = useResponsiveLayout();
  const scale = useScale();
  const isTV = deviceType === "tv";
  const numColumns = deviceType === "mobile" ? 1 : deviceType === "tablet" ? 2 : 3;
  const styles = createStyles(deviceType, spacing, scale, numColumns);

  const handleToggle = useCallback(
    (resourceKey: string) => {
      toggleResourceEnabled(resourceKey);
      onChanged();
    },
    [onChanged, toggleResourceEnabled]
  );

  const handleSectionFocus = () => {
    setIsSectionFocused(true);
    onFocus?.();
  };

  const handleSectionBlur = () => {
    setIsSectionFocused(false);
    setFocusedIndex(null);
    onBlur?.();
  };

  // TV遥控器事件处理
  const handleTVEvent = useCallback(
    (event: any) => {
      if (event.eventType === "select") {
        if (focusedIndex !== null) {
          const resource = resources[focusedIndex];
          if (resource) {
            handleToggle(resource.source);
          }
        } else if (isSectionFocused) {
          setFocusedIndex(0);
        }
      }
    },
    [isSectionFocused, focusedIndex, resources, handleToggle]
  );

  useTVEventHandler(handleTVEvent);

  const renderResourceItem = ({ item, index }: { item: { source: string; source_name: string }; index: number }) => {
    const isEnabled = videoSource.enabledAll || videoSource.sources[item.source];
    const isFocused = focusedIndex === index;

    return (
      <Animated.View style={[styles.resourceItem]}>
        <Pressable
          hasTVPreferredFocus={isFocused}
          style={[styles.resourcePressable, isFocused && styles.resourceFocused]}
          onPress={() => handleToggle(item.source)}
          onFocus={() => setFocusedIndex(index)}
          onBlur={() => setFocusedIndex(null)}
        >
          <ThemedText style={styles.resourceName} numberOfLines={1} ellipsizeMode="tail">
            {item.source_name}
          </ThemedText>
          <Switch
            value={isEnabled}
            onValueChange={() => {}} // 禁用Switch的直接交互
            trackColor={{ false: "#767577", true: "#007AFF" }}
            thumbColor={isEnabled ? "#ffffff" : "#f4f3f4"}
            pointerEvents="none"
          />
        </Pressable>
      </Animated.View>
    );
  };

  return (
    <SettingsSection focusable onFocus={handleSectionFocus} onBlur={handleSectionBlur}>
      <ThemedText style={styles.sectionTitle}>播放源配置</ThemedText>

      {resources.length > 0 && (
        <FlatList
          key={`source-grid-${numColumns}`}
          data={resources}
          renderItem={renderResourceItem}
          keyExtractor={(item) => item.source}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? styles.row : undefined}
          contentContainerStyle={styles.flatListContainer}
          scrollEnabled={false}
        />
      )}
    </SettingsSection>
  );
};

const createStyles = (deviceType: string, spacing: number, scale: number, numColumns: number) => {
  const isTV = deviceType === "tv";
  const minHeight = isTV ? Math.round(60 * scale) : deviceType === "tablet" ? 48 : 44;
  const titleFontSize = Math.round((deviceType === "mobile" ? 18 : 20) * scale);
  const itemFontSize = Math.round((deviceType === "mobile" ? 14 : 15) * scale);

  return StyleSheet.create({
    sectionTitle: {
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
      fontWeight: "bold",
      marginBottom: spacing,
    },
    flatListContainer: {
      padding: spacing / 2,
    },
    row: {
      justifyContent: "flex-start",
    },
    resourceItem: {
      width: `${100 / numColumns}%`,
      padding: spacing / 2,
    },
    resourcePressable: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      paddingVertical: spacing * 0.75,
      paddingHorizontal: spacing,
      backgroundColor: "#2a2a2a",
      borderRadius: Math.round(8 * scale),
      borderWidth: 2,
      borderColor: "transparent",
      minHeight,
    },
    resourceFocused: {
      backgroundColor: "#3a3a3c",
      borderColor: "#007AFF",
      ...(isTV
        ? {}
        : {
            shadowColor: "#007AFF",
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.8,
            shadowRadius: 10,
            elevation: 5,
          }),
    },
    resourceName: {
      fontSize: itemFontSize,
      lineHeight: Math.round(itemFontSize * 1.3),
      fontWeight: "600",
      flex: 1,
      marginRight: spacing / 2,
    },
  });
};
