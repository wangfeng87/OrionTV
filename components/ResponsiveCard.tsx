import React, { useState } from 'react';
import { View, StyleSheet, ViewStyle, TouchableOpacity } from 'react-native';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useScale } from '@/hooks/useScale';
import { Colors } from '@/constants/Colors';

interface ResponsiveCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: 'default' | 'elevated' | 'outlined';
  padding?: 'small' | 'medium' | 'large';
  style?: ViewStyle;
  disabled?: boolean;
}

const ResponsiveCard: React.FC<ResponsiveCardProps> = ({
  children,
  onPress,
  variant = 'default',
  padding = 'medium',
  style,
  disabled = false,
}) => {
  const { deviceType, spacing } = useResponsiveLayout();
  const scale = useScale();
  const [isFocused, setIsFocused] = useState(false);
  const dynamicStyles = createResponsiveStyles(deviceType, spacing, scale);

  const cardStyle = [
    dynamicStyles.baseCard,
    dynamicStyles[variant],
    dynamicStyles[padding],
    onPress && !disabled && dynamicStyles.interactive,
    isFocused && dynamicStyles.focused,
    disabled && dynamicStyles.disabled,
    style,
  ];

  if (onPress && !disabled) {
    return (
      <TouchableOpacity
        style={cardStyle}
        onPress={onPress}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        activeOpacity={0.8}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{children}</View>;
};

const createResponsiveStyles = (deviceType: string, spacing: number, scale: number) => {
  const isMobile = deviceType === 'mobile';
  const isTablet = deviceType === 'tablet';
  const isTV = deviceType === 'tv';
  const minTouchTarget = isTV ? Math.round(60 * scale) : isTablet ? 48 : 44;

  return StyleSheet.create({
    baseCard: {
      backgroundColor: '#1c1c1e',
      borderRadius: Math.round((isMobile ? 8 : isTablet ? 10 : 12) * scale),
      marginBottom: spacing,
    },
    interactive: {
      minHeight: minTouchTarget,
    },
    focused: {
      borderWidth: 2,
      borderColor: Colors.dark.link,
    },

    // Variants
    default: {
      backgroundColor: '#1c1c1e',
    },
    elevated: isTV
      ? {
          backgroundColor: '#252528',
          borderWidth: 1,
          borderColor: '#3a3a3d',
        }
      : {
          backgroundColor: '#1c1c1e',
          shadowColor: '#000',
          shadowOffset: {
            width: 0,
            height: isMobile ? 2 : 4,
          },
          shadowOpacity: isMobile ? 0.1 : 0.15,
          shadowRadius: isMobile ? 4 : 6,
          elevation: isMobile ? 3 : 5,
        },
    outlined: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: '#333',
    },

    // Padding variants
    small: {
      padding: spacing * 0.75,
    },
    medium: {
      padding: spacing,
    },
    large: {
      padding: spacing * 1.5,
    },

    disabled: {
      opacity: 0.5,
    },
  });
};

export default ResponsiveCard;