import React, { useState, useRef, useEffect } from "react";
import {
  Modal,
  View,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Keyboard,
  InteractionManager,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { usePathname } from "expo-router";
import Toast from "react-native-toast-message";
import useAuthStore from "@/stores/authStore";
import { useSettingsStore } from "@/stores/settingsStore";
import useHomeStore from "@/stores/homeStore";
import { api } from "@/services/api";
import { LoginCredentialsManager } from "@/services/storage";
import { ThemedView } from "./ThemedView";
import { ThemedText } from "./ThemedText";
import { StyledButton } from "./StyledButton";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useScale } from "@/hooks/useScale";

const LoginModal = () => {
  const { isLoginModalVisible, hideLoginModal, checkLoginStatus } = useAuthStore();
  const { serverConfig, apiBaseUrl } = useSettingsStore();
  const { refreshPlayRecords } = useHomeStore();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const usernameInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const pathname = usePathname();
  const isSettingsPage = pathname.includes("settings");
  const { deviceType, screenWidth, spacing } = useResponsiveLayout();
  const scale = useScale();
  const styles = createStyles(deviceType, screenWidth, spacing, scale);

  const [isModalReady, setIsModalReady] = useState(false);

  // Load saved credentials when modal opens
  useEffect(() => {
    if (isLoginModalVisible && !isSettingsPage) {
            // 先确保键盘状态清理
      Keyboard.dismiss();

      const loadCredentials = async () => {
        const savedCredentials = await LoginCredentialsManager.get();
        if (savedCredentials) {
          setUsername(savedCredentials.username);
          setPassword(savedCredentials.password);
        }
      };
      loadCredentials();

      // 延迟设置 Modal 就绪状态
      const readyTimeout = setTimeout(() => {
        setIsModalReady(true);
      }, 300);

      return () => {
        clearTimeout(readyTimeout);
        setIsModalReady(false);
      };
    }
  }, [isLoginModalVisible, isSettingsPage]);

  // Focus management with better TV remote handling
  useEffect(() => {
    if (isModalReady && isLoginModalVisible && !isSettingsPage) {
      const isUsernameVisible = serverConfig?.StorageType !== "localstorage";

      // Use a small delay to ensure the modal is fully rendered
      const focusTimeout = setTimeout(() => {
        if (isUsernameVisible) {
          usernameInputRef.current?.focus();
        } else {
          passwordInputRef.current?.focus();
        }
      }, 300);

      return () => clearTimeout(focusTimeout);
    }
  }, [isModalReady, isLoginModalVisible, serverConfig, isSettingsPage]);

  // 清理 effect - 确保 Modal 关闭时清理所有状态
  useEffect(() => {
    return () => {
      Keyboard.dismiss();
      setIsModalReady(false);
    };
  }, []);

  const handleLogin = async () => {
    const isLocalStorage = serverConfig?.StorageType === "localstorage";
    if (!password || (!isLocalStorage && !username)) {
      Toast.show({ type: "error", text1: "请输入用户名和密码" });
      return;
    }
    setIsLoading(true);
    try {
      await api.login(isLocalStorage ? undefined : username, password);
      await checkLoginStatus(apiBaseUrl);
      await refreshPlayRecords();

      // Save credentials on successful login
      await LoginCredentialsManager.save({ username, password });

      Toast.show({ type: "success", text1: "登录成功" });
      // hideLoginModal();

      // // Show disclaimer alert after successful login
      // Alert.alert(
      //   "免责声明",
      //   "本应用仅提供影视信息搜索服务，所有内容均来自第三方网站。本站不存储任何视频资源，不对任何内容的准确性、合法性、完整性负责。",
      //   [{ text: "确定" }]
      // );

            // 在登录成功后清理状态，再显示 Alert
      const hideAndAlert = () => {
        hideLoginModal();
        setIsModalReady(false);
        Keyboard.dismiss();

        setTimeout(() => {
          Alert.alert(
            "免责声明",
            "本应用仅提供影视信息搜索服务，所有内容均来自第三方网站。本站不存储任何视频资源，不对任何内容的准确性、合法性、完整性负责。",
            [{ text: "确定" }]
          );
        }, 100);
      };

      // 使用 InteractionManager 确保 UI 稳定后再执行
      InteractionManager.runAfterInteractions(hideAndAlert);

    } catch (error) {
      Toast.show({
        type: "error",
        text1: "登录失败",
        text2: error instanceof Error ? error.message : "用户名或密码错误",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle navigation between inputs using returnKeyType
  const handleUsernameSubmit = () => {
    passwordInputRef.current?.focus();
  };

  return (
    <Modal
      transparent={true}
      visible={isLoginModalVisible && !isSettingsPage}
      animationType="fade"
      onRequestClose={hideLoginModal}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ThemedView style={styles.container}>
            <ThemedText style={styles.title}>需要登录</ThemedText>
            <ThemedText style={styles.subtitle}>服务器需要验证您的身份</ThemedText>
            {serverConfig?.StorageType !== "localstorage" && (
              <TextInput
                ref={usernameInputRef}
                style={styles.input}
                placeholder="请输入用户名"
                placeholderTextColor="#888"
                value={username}
                onChangeText={setUsername}
                returnKeyType="next"
                onSubmitEditing={handleUsernameSubmit}
                blurOnSubmit={false}
              />
            )}
            <TextInput
              ref={passwordInputRef}
              style={styles.input}
              placeholder="请输入密码"
              placeholderTextColor="#888"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              returnKeyType="go"
              onSubmitEditing={handleLogin}
            />
            <StyledButton
              text={isLoading ? "" : "登录"}
              onPress={handleLogin}
              disabled={isLoading}
              style={styles.button}
              hasTVPreferredFocus={!serverConfig || serverConfig.StorageType === "localstorage"}
            >
              {isLoading && <ActivityIndicator color="#fff" />}
            </StyledButton>
          </ThemedView>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const createStyles = (deviceType: string, screenWidth: number, spacing: number, scale: number) => {
  const isTV = deviceType === "tv";
  const minControlHeight = isTV ? Math.round(60 * scale) : deviceType === "tablet" ? 50 : 46;
  const titleFontSize = Math.round(22 * scale);
  const subtitleFontSize = Math.round(16 * scale);
  const inputFontSize = Math.round(16 * scale);

  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.6)",
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: spacing,
    },
    container: {
      width: Math.min(Math.round(screenWidth * 0.88), Math.round(420 * scale)),
      padding: spacing * 1.5,
      borderRadius: Math.round(12 * scale),
      alignItems: "center",
    },
    title: {
      fontSize: titleFontSize,
      lineHeight: Math.round(titleFontSize * 1.3),
      fontWeight: "bold",
      marginBottom: spacing * 0.5,
    },
    subtitle: {
      fontSize: subtitleFontSize,
      lineHeight: Math.round(subtitleFontSize * 1.35),
      color: "#ccc",
      marginBottom: spacing * 1.25,
      textAlign: "center",
    },
    input: {
      width: "100%",
      minHeight: minControlHeight,
      backgroundColor: "#333",
      borderRadius: Math.round(8 * scale),
      paddingHorizontal: spacing,
      paddingVertical: spacing * 0.6,
      color: "#fff",
      fontSize: inputFontSize,
      marginBottom: spacing * 1.25,
      borderWidth: 1,
      borderColor: "#555",
    },
    button: {
      width: "100%",
    },
  });
};

export default LoginModal;
