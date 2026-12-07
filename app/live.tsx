import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, FlatList, StyleSheet, ActivityIndicator, Modal, useTVEventHandler, HWEvent } from "react-native";
import LivePlayer from "@/components/LivePlayer";
import { fetchAndParseM3u, getPlayableUrl, Channel } from "@/services/m3u";
import { api, LiveSource } from "@/services/api";
import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { StyledButton } from "@/components/StyledButton";
import { useSettingsStore } from "@/stores/settingsStore";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";
import { getCommonResponsiveStyles } from "@/utils/ResponsiveStyles";
import ResponsiveNavigation from "@/components/navigation/ResponsiveNavigation";
import ResponsiveHeader from "@/components/navigation/ResponsiveHeader";
import Logger from "@/utils/Logger";

const logger = Logger.withTag("LiveScreen");
const CUSTOM_SOURCE_KEY = "__custom_m3u__";

export default function LiveScreen() {
  const { m3uUrl, apiBaseUrl } = useSettingsStore();

  // 响应式布局配置
  const responsiveConfig = useResponsiveLayout();
  const commonStyles = getCommonResponsiveStyles(responsiveConfig);
  const { deviceType, spacing, screenWidth, screenHeight } = responsiveConfig;
  const scale = useScale();

  const [liveSources, setLiveSources] = useState<LiveSource[]>([]);
  const [selectedSourceKey, setSelectedSourceKey] = useState<string>("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [groupedChannels, setGroupedChannels] = useState<Record<string, Channel[]>>({});
  const [channelGroups, setChannelGroups] = useState<string[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>("");

  const [currentChannelIndex, setCurrentChannelIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [emptyMessage, setEmptyMessage] = useState<string>("正在加载直播源...");
  const [isChannelListVisible, setIsChannelListVisible] = useState(false);
  const [channelTitle, setChannelTitle] = useState<string | null>(null);
  const titleTimer = useRef<NodeJS.Timeout | null>(null);

  const selectedChannelUrl = channels.length > 0 ? getPlayableUrl(channels[currentChannelIndex]?.url) : null;

  const showChannelTitle = useCallback((title: string) => {
    setChannelTitle(title);
    if (titleTimer.current) clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => setChannelTitle(null), 3000);
  }, []);

  const applyChannels = useCallback((parsedChannels: Channel[]) => {
    setChannels(parsedChannels);

    if (parsedChannels.length === 0) {
      setGroupedChannels({});
      setChannelGroups([]);
      setSelectedGroup("");
      setCurrentChannelIndex(0);
      setEmptyMessage("当前直播源暂无可用频道");
      return;
    }

    const groups: Record<string, Channel[]> = parsedChannels.reduce((acc, channel) => {
      const groupName = channel.group || "Other";
      if (!acc[groupName]) {
        acc[groupName] = [];
      }
      acc[groupName].push(channel);
      return acc;
    }, {} as Record<string, Channel[]>);

    const groupNames = Object.keys(groups);
    setGroupedChannels(groups);
    setChannelGroups(groupNames);

    // 跳过“更新时间”等占位分组，优先选中第一个真实频道
    const firstValidIndex = parsedChannels.findIndex(
      (c) => !c.group?.includes("更新时间") && !/^\d{4}-\d{2}-\d{2}/.test(c.name)
    );
    const initialIndex = firstValidIndex !== -1 ? firstValidIndex : 0;
    const initialChannel = parsedChannels[initialIndex];

    setSelectedGroup(initialChannel?.group || groupNames[0] || "");
    setCurrentChannelIndex(initialIndex);
    if (initialChannel) {
      showChannelTitle(initialChannel.name);
    }
  }, [showChannelTitle]);

  const loadChannelsForSource = useCallback(async (sourceKey: string) => {
    if (!sourceKey) return;
    setIsLoading(true);
    setEmptyMessage("正在加载频道列表...");
    try {
      let parsedChannels: Channel[] = [];
      if (sourceKey === CUSTOM_SOURCE_KEY) {
        if (m3uUrl) {
          parsedChannels = await fetchAndParseM3u(m3uUrl);
        }
      } else {
        const remoteChannels = await api.getLiveChannels(sourceKey);
        parsedChannels = remoteChannels
          .filter((item) => Boolean(item.url))
          .map((item) => ({
            id: item.id || item.url,
            name: item.name || "Unknown",
            url: item.url,
            logo: item.logo || "",
            group: item.group || "Default",
          }));
      }
      applyChannels(parsedChannels);
    } catch (error) {
      logger.error("Failed to load live channels:", error);
      setChannels([]);
      setGroupedChannels({});
      setChannelGroups([]);
      setEmptyMessage("加载直播频道失败，请检查网络连接");
    } finally {
      setIsLoading(false);
    }
  }, [m3uUrl, applyChannels]);

  useEffect(() => {
    let cancelled = false;

    const loadSources = async () => {
      setIsLoading(true);
      setEmptyMessage("正在获取直播源...");

      const sources: LiveSource[] = [];
      if (apiBaseUrl && api.baseURL) {
        try {
          const remoteSources = await api.getLiveSources();
          sources.push(...remoteSources);
        } catch (error) {
          logger.warn("Failed to fetch remote live sources:", error);
        }
      }

      if (m3uUrl && m3uUrl.trim()) {
        sources.push({
          key: CUSTOM_SOURCE_KEY,
          name: "自定义 M3U 直播源",
          url: m3uUrl.trim(),
        });
      }

      if (cancelled) return;

      setLiveSources(sources);
      if (sources.length === 0) {
        setSelectedSourceKey("");
        setChannels([]);
        setGroupedChannels({});
        setChannelGroups([]);
        setEmptyMessage("未配置直播源，请在设置中配置或检查服务端 LiveConfig");
        setIsLoading(false);
        return;
      }

      const firstSourceKey = sources[0].key;
      setSelectedSourceKey(firstSourceKey);
      await loadChannelsForSource(firstSourceKey);
    };

    loadSources();
    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, m3uUrl, loadChannelsForSource]);

  const handleSelectChannel = (channel: Channel) => {
    const globalIndex = channels.findIndex((c) => c.id === channel.id);
    if (globalIndex !== -1) {
      setCurrentChannelIndex(globalIndex);
      showChannelTitle(channel.name);
      setIsChannelListVisible(false);
    }
  };

  const changeChannel = useCallback(
    (direction: "next" | "prev") => {
      if (channels.length === 0) return;
      let newIndex =
        direction === "next"
          ? (currentChannelIndex + 1) % channels.length
          : (currentChannelIndex - 1 + channels.length) % channels.length;
      setCurrentChannelIndex(newIndex);
      showChannelTitle(channels[newIndex].name);
    },
    [channels, currentChannelIndex]
  );

  const handleTVEvent = useCallback(
    (event: HWEvent) => {
      if (deviceType !== 'tv') return;
      if (isChannelListVisible) return;
      if (event.eventType === "down") setIsChannelListVisible(true);
      else if (event.eventType === "left") changeChannel("prev");
      else if (event.eventType === "right") changeChannel("next");
    },
    [changeChannel, isChannelListVisible, deviceType]
  );

  useTVEventHandler(deviceType === 'tv' ? handleTVEvent : () => {});

  // 动态样式
  const dynamicStyles = createResponsiveStyles(deviceType, spacing, scale, screenWidth, screenHeight);

  const renderLiveContent = () => (
    <>
      <LivePlayer 
        streamUrl={selectedChannelUrl} 
        channelTitle={channelTitle} 
        emptyMessage={emptyMessage}
        onPlaybackStatusUpdate={() => {}} 
      />
      <Modal
        animationType="slide"
        transparent={true}
        visible={isChannelListVisible}
        onRequestClose={() => setIsChannelListVisible(false)}
      >
        <View style={dynamicStyles.modalContainer}>
          <View style={dynamicStyles.modalContent}>
            <ThemedText style={dynamicStyles.modalTitle} numberOfLines={1}>
              选择频道
            </ThemedText>
            {liveSources.length > 1 && (
              <View style={dynamicStyles.sourceSelectorContainer}>
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  data={liveSources}
                  keyExtractor={(item) => item.key}
                  renderItem={({ item }) => (
                    <StyledButton
                      text={item.name}
                      onPress={() => {
                        if (item.key !== selectedSourceKey) {
                          setSelectedSourceKey(item.key);
                          loadChannelsForSource(item.key);
                        }
                      }}
                      isSelected={selectedSourceKey === item.key}
                      style={dynamicStyles.sourceButton}
                      textStyle={dynamicStyles.sourceButtonText}
                    />
                  )}
                />
              </View>
            )}
            <View style={dynamicStyles.listContainer}>
              <View style={dynamicStyles.groupColumn}>
                <FlatList
                  data={channelGroups}
                  contentContainerStyle={{ padding: spacing / 2 }}
                  keyExtractor={(item, index) => `group-${item}-${index}`}
                  renderItem={({ item }) => (
                    <StyledButton
                      text={item}
                      onPress={() => setSelectedGroup(item)}
                      isSelected={selectedGroup === item}
                      style={dynamicStyles.groupButton}
                      textStyle={dynamicStyles.groupButtonText}
                    />
                  )}
                />
              </View>
              <View style={dynamicStyles.channelColumn}>
                {isLoading ? (
                  <ActivityIndicator size="large" />
                ) : (
                  <FlatList
                    data={groupedChannels[selectedGroup] || []}
                    contentContainerStyle={{ padding: spacing / 2 }}
                    keyExtractor={(item, index) => `${item.id}-${item.group}-${index}`}
                    renderItem={({ item }) => (
                      <StyledButton
                        text={item.name || "Unknown Channel"}
                        onPress={() => handleSelectChannel(item)}
                        isSelected={channels[currentChannelIndex]?.id === item.id}
                        hasTVPreferredFocus={channels[currentChannelIndex]?.id === item.id}
                        style={dynamicStyles.channelItem}
                        textStyle={dynamicStyles.channelItemText}
                      />
                    )}
                  />
                )}
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );

  const content = (
    <ThemedView style={[commonStyles.container, dynamicStyles.container]}>
      {renderLiveContent()}
    </ThemedView>
  );

  // 根据设备类型决定是否包装在响应式导航中
  if (deviceType === 'tv') {
    return content;
  }

  return (
    <ResponsiveNavigation>
      <ResponsiveHeader title="直播" showBackButton />
      {content}
    </ResponsiveNavigation>
  );
}

const createResponsiveStyles = (
  deviceType: string,
  spacing: number,
  scale: number,
  screenWidth: number,
  screenHeight: number
) => {
  const isMobile = deviceType === 'mobile';
  const isTablet = deviceType === 'tablet';
  const isTV = deviceType === 'tv';
  const minTouchTarget = isTV ? Math.round(60 * scale) : isTablet ? 48 : 44;
  const titleFontSize = Math.round((isMobile ? 18 : isTablet ? 20 : 22) * scale);
  const groupFontSize = Math.round((isMobile ? 14 : isTablet ? 15 : 16) * scale);
  const channelFontSize = Math.round((isMobile ? 14 : isTablet ? 15 : 16) * scale);

  return StyleSheet.create({
    container: {
      flex: 1,
    },
    modalContainer: {
      flex: 1,
      flexDirection: "row",
      justifyContent: isMobile ? "center" : "flex-end",
      backgroundColor: "transparent",
    },
    modalContent: {
      width: isMobile ? Math.min(Math.round(screenWidth * 0.9), 420) : isTablet ? 420 : Math.min(Math.round(screenWidth * 0.45), Math.round(480 * scale)),
      height: "100%",
      backgroundColor: "rgba(0, 0, 0, 0.85)",
      padding: spacing,
    },
    modalTitle: {
      color: "white",
      marginBottom: spacing / 2,
      textAlign: "center",
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
      fontWeight: "bold",
    },
    listContainer: {
      flex: 1,
      flexDirection: isMobile ? "column" : "row",
    },
    sourceSelectorContainer: {
      marginBottom: spacing / 2,
    },
    sourceButton: {
      paddingVertical: spacing * 0.35,
      paddingHorizontal: spacing * 0.75,
      marginRight: spacing * 0.5,
      minHeight: Math.round(44 * scale),
    },
    sourceButtonText: {
      fontSize: Math.round(13 * scale),
      lineHeight: Math.round(13 * scale * 1.3),
    },
    groupColumn: {
      flex: isMobile ? 0 : 1,
      marginRight: isMobile ? 0 : spacing / 2,
      marginBottom: isMobile ? spacing : 0,
      maxHeight: isMobile ? Math.round(screenHeight * 0.22) : undefined,
    },
    channelColumn: {
      flex: isMobile ? 1 : 2,
    },
    groupButton: {
      paddingVertical: spacing * 0.5,
      paddingHorizontal: spacing / 2,
      marginVertical: Math.round(4 * scale),
      minHeight: minTouchTarget,
    },
    groupButtonText: {
      fontSize: groupFontSize,
      lineHeight: Math.round(groupFontSize * 1.3),
    },
    channelItem: {
      paddingVertical: spacing * 0.5,
      paddingHorizontal: spacing,
      marginVertical: Math.round(4 * scale),
      minHeight: minTouchTarget,
    },
    channelItemText: {
      fontSize: channelFontSize,
      lineHeight: Math.round(channelFontSize * 1.3),
    },
  });
};
