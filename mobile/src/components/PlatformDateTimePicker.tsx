import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { radius, spacing, ThemeColors, touchTarget, useTheme, useThemedStyles } from '../theme';

export interface PlatformDateTimePickerProps {
  value: Date;
  mode: 'date' | 'time';
  minimumDate?: Date;
  onChange: (selected?: Date) => void;
  onClose: () => void;
}

export function PlatformDateTimePicker({
  value,
  mode,
  minimumDate,
  onChange,
  onClose,
}: PlatformDateTimePickerProps) {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [draft, setDraft] = useState<Date>(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  if (Platform.OS !== 'ios') {
    return (
      <DateTimePicker
        value={value}
        mode={mode}
        minimumDate={minimumDate}
        display="default"
        onChange={(_e, selected) => {
          onClose();
          onChange(selected);
        }}
      />
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
              <Text style={styles.cancelText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                onChange(draft);
                onClose();
              }}
              style={styles.headerBtn}
            >
              <Text style={styles.doneText}>{t('common.done')}</Text>
            </TouchableOpacity>
          </View>
          <DateTimePicker
            value={draft}
            mode={mode}
            minimumDate={minimumDate}
            display="spinner"
            themeVariant={isDark ? 'dark' : 'light'}
            onChange={(_e, selected) => {
              if (selected) {
                setDraft(selected);
              }
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      paddingBottom: spacing.xl,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    headerBtn: {
      minHeight: touchTarget.minHeight,
      minWidth: touchTarget.minWidth,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    cancelText: {
      fontSize: 15,
      color: theme.textSecondary,
      fontWeight: '600',
    },
    doneText: {
      fontSize: 15,
      color: theme.primary,
      fontWeight: '700',
    },
  });
