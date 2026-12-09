import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, spacing, touchTarget } from '../theme';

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
            themeVariant="light"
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

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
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
    borderBottomColor: colors.border,
  },
  headerBtn: {
    minHeight: touchTarget.minHeight,
    minWidth: touchTarget.minWidth,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  cancelText: {
    fontSize: 15,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  doneText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '700',
  },
});
