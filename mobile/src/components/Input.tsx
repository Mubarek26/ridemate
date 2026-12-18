import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { radius, spacing, ThemeColors, touchTarget, useTheme, useThemedStyles, webNoOutlineStyle } from '../theme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

export function Input({ label, error, style, onFocus, onBlur, ...rest }: InputProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        underlineColorAndroid="transparent"
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          webNoOutlineStyle,
          focused && styles.inputFocused,
          error ? styles.inputError : undefined,
          style,
        ]}
        {...rest}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginBottom: spacing.md,
    },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textSecondary,
      marginBottom: spacing.xs + 2,
      letterSpacing: 0.1,
    },
    input: {
      minHeight: touchTarget.minHeight + 4,
      backgroundColor: theme.background,
      borderWidth: 1.5,
      borderColor: theme.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md + 2,
      paddingVertical: spacing.sm + 2,
      fontSize: 15,
      fontWeight: '500',
      color: theme.text,
    },
    inputFocused: {
      borderColor: theme.primary,
      backgroundColor: theme.surface,
    },
    inputError: {
      borderColor: theme.danger,
      backgroundColor: theme.dangerLight,
    },
    error: {
      marginTop: spacing.xs,
      fontSize: 12,
      fontWeight: '600',
      color: theme.danger,
    },
  });
