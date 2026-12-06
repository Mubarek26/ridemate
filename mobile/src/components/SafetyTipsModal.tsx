import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { Button } from './Button';

interface SafetyTipsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function SafetyTipsModal({ visible, onClose }: SafetyTipsModalProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{t('safety.title')}</Text>
          <View style={styles.list}>
            <Text style={styles.tip}>• {t('safety.tip1')}</Text>
            <Text style={styles.tip}>• {t('safety.tip2')}</Text>
            <Text style={styles.tip}>• {t('safety.tip3')}</Text>
            <Text style={styles.tip}>• {t('safety.tip4')}</Text>
          </View>
          <Button title={t('safety.gotIt')} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primaryDark,
    marginBottom: spacing.md,
  },
  list: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  tip: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
});
