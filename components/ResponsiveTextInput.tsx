import React, { forwardRef } from 'react';
import { TextInput, View, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { ThemedText } from '@/components/ThemedText';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useScale } from '@/hooks/useScale';

interface ResponsiveTextInputProps {
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  label?: string;
  error?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
  multiline?: boolean;
  numberOfLines?: number;
  editable?: boolean;
  style?: ViewStyle;
  inputStyle?: TextStyle;
  onFocus?: () => void;
  onBlur?: () => void;
}

const ResponsiveTextInput = forwardRef<TextInput, ResponsiveTextInputProps>(
  (
    {
      placeholder,
      value,
      onChangeText,
      label,
      error,
      secureTextEntry = false,
      keyboardType = 'default',
      multiline = false,
      numberOfLines = 1,
      editable = true,
      style,
      inputStyle,
      onFocus,
      onBlur,
    },
    ref
  ) => {
    const { deviceType, spacing } = useResponsiveLayout();
    const scale = useScale();
    const dynamicStyles = createResponsiveStyles(deviceType, spacing, scale, multiline);

    return (
      <View style={[dynamicStyles.container, style]}>
        {label && (
          <ThemedText style={dynamicStyles.label}>{label}</ThemedText>
        )}
        
        <View style={[
          dynamicStyles.inputContainer,
          error ? dynamicStyles.errorContainer : undefined,
          !editable ? dynamicStyles.disabledContainer : undefined,
        ]}>
          <TextInput
            ref={ref}
            style={[dynamicStyles.input, inputStyle]}
            placeholder={placeholder}
            placeholderTextColor="#888"
            value={value}
            onChangeText={onChangeText}
            secureTextEntry={secureTextEntry}
            keyboardType={keyboardType}
            multiline={multiline}
            numberOfLines={multiline ? numberOfLines : 1}
            editable={editable}
            onFocus={onFocus}
            onBlur={onBlur}
          />
        </View>

        {error && (
          <ThemedText style={dynamicStyles.errorText}>{error}</ThemedText>
        )}
      </View>
    );
  }
);

ResponsiveTextInput.displayName = 'ResponsiveTextInput';

const createResponsiveStyles = (
  deviceType: string,
  spacing: number,
  scale: number,
  multiline: boolean
) => {
  const isMobile = deviceType === 'mobile';
  const isTablet = deviceType === 'tablet';
  const isTV = deviceType === 'tv';
  const minTouchTarget = isTV ? Math.round(60 * scale) : isTablet ? 48 : 44;
  const labelFontSize = Math.round((isMobile ? 15 : isTablet ? 16 : 18) * scale);
  const inputFontSize = Math.round((isMobile ? 16 : isTablet ? 17 : 18) * scale);
  const errorFontSize = Math.round((isMobile ? 13 : isTablet ? 14 : 15) * scale);

  return StyleSheet.create({
    container: {
      marginBottom: spacing,
    },
    label: {
      fontSize: labelFontSize,
      lineHeight: Math.round(labelFontSize * 1.3),
      fontWeight: '600',
      marginBottom: spacing * 0.5,
      color: 'white',
    },
    inputContainer: {
      backgroundColor: '#2c2c2e',
      borderRadius: Math.round((isMobile ? 8 : isTablet ? 10 : 12) * scale),
      borderWidth: 2,
      borderColor: 'transparent',
      minHeight: minTouchTarget,
      justifyContent: 'center',
    },
    input: {
      flex: 1,
      paddingHorizontal: spacing,
      paddingVertical: spacing * 0.75,
      fontSize: inputFontSize,
      color: 'white',
      textAlignVertical: multiline ? 'top' : 'center',
    },
    errorContainer: {
      borderColor: '#ff4444',
    },
    disabledContainer: {
      backgroundColor: '#1a1a1c',
      opacity: 0.6,
    },
    errorText: {
      fontSize: errorFontSize,
      lineHeight: Math.round(errorFontSize * 1.3),
      color: '#ff4444',
      marginTop: spacing * 0.25,
    },
  });
};

export default ResponsiveTextInput;