import React, { useState } from 'react';
import { TouchableOpacity, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useScale } from '@/hooks/useScale';
import { Colors } from '@/constants/Colors';

interface ResponsiveButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const ResponsiveButton: React.FC<ResponsiveButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  fullWidth = false,
  icon,
  style,
  textStyle,
}) => {
  const { deviceType, spacing } = useResponsiveLayout();
  const scale = useScale();
  const [isFocused, setIsFocused] = useState(false);
  const dynamicStyles = createResponsiveStyles(deviceType, spacing, scale);

  const buttonStyle = [
    dynamicStyles.baseButton,
    dynamicStyles[variant],
    dynamicStyles[size],
    fullWidth && dynamicStyles.fullWidth,
    isFocused && dynamicStyles.focused,
    disabled && dynamicStyles.disabled,
    style,
  ];

  const textStyleCombined = [
    dynamicStyles.baseText,
    dynamicStyles[`${variant}Text`],
    dynamicStyles[`${size}Text`],
    disabled && dynamicStyles.disabledText,
    textStyle,
  ];

  return (
    <TouchableOpacity
      style={buttonStyle}
      onPress={onPress}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      disabled={disabled}
      activeOpacity={0.7}
    >
      {icon && <>{icon}</>}
      <ThemedText style={textStyleCombined} numberOfLines={1} ellipsizeMode="tail">
        {title}
      </ThemedText>
    </TouchableOpacity>
  );
};

const createResponsiveStyles = (deviceType: string, spacing: number, scale: number) => {
  const isMobile = deviceType === 'mobile';
  const isTablet = deviceType === 'tablet';
  const isTV = deviceType === 'tv';
  const minTouchTarget = isTV ? Math.round(60 * scale) : isTablet ? 48 : 44;

  const smallFontSize = Math.round((isMobile ? 14 : isTablet ? 15 : 16) * scale);
  const mediumFontSize = Math.round((isMobile ? 16 : isTablet ? 17 : 18) * scale);
  const largeFontSize = Math.round((isMobile ? 18 : isTablet ? 19 : 20) * scale);

  return StyleSheet.create({
    baseButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing * 0.5,
      borderRadius: Math.round((isMobile ? 8 : isTablet ? 10 : 12) * scale),
      paddingHorizontal: spacing,
      paddingVertical: spacing * 0.75,
      minHeight: minTouchTarget,
    },
    focused: {
      borderWidth: 2,
      borderColor: Colors.dark.link,
    },
    
    // Variants
    primary: {
      backgroundColor: Colors.dark.primary,
    },
    secondary: {
      backgroundColor: '#2c2c2e',
      borderWidth: 1,
      borderColor: '#666',
    },
    ghost: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: '#666',
    },

    // Sizes
    small: {
      paddingHorizontal: spacing * 0.75,
      paddingVertical: spacing * 0.5,
      minHeight: minTouchTarget,
    },
    medium: {
      paddingHorizontal: spacing,
      paddingVertical: spacing * 0.75,
      minHeight: minTouchTarget,
    },
    large: {
      paddingHorizontal: spacing * 1.5,
      paddingVertical: spacing,
      minHeight: Math.round(minTouchTarget * 1.15),
    },

    fullWidth: {
      width: '100%',
    },

    disabled: {
      opacity: 0.5,
    },

    // Text styles
    baseText: {
      textAlign: 'center',
      fontWeight: '600',
      flexShrink: 1,
    },
    primaryText: {
      color: 'white',
    },
    secondaryText: {
      color: 'white',
    },
    ghostText: {
      color: '#ccc',
    },

    // Text sizes
    smallText: {
      fontSize: smallFontSize,
      lineHeight: Math.round(smallFontSize * 1.25),
    },
    mediumText: {
      fontSize: mediumFontSize,
      lineHeight: Math.round(mediumFontSize * 1.25),
    },
    largeText: {
      fontSize: largeFontSize,
      lineHeight: Math.round(largeFontSize * 1.25),
    },

    disabledText: {
      opacity: 0.7,
    },
  });
};

export default ResponsiveButton;