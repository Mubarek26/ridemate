import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { radius, shadows, spacing, ThemeColors, useTheme, useThemedStyles } from '../theme';
import { Button } from './Button';

interface SafetyTipsModalProps {
  visible: boolean;
  onClose: () => void;
}

const TIP_ICONS: Array<keyof typeof Ionicons.glyphMap> = [
  'shield-checkmark-outline',
  'people-outline',
  'chatbubble-ellipses-outline',
  'share-social-outline',
];

export function SafetyTipsModal({ visible, onClose }: SafetyTipsModalProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const tips = [t('safety.tip1'), t('safety.tip2'), t('safety.tip3'), t('safety.tip4')];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.heroBadge}>
            <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
          </View>
          <Text style={styles.title}>{t('safety.title')}</Text>
          <View style={styles.list}>
            {tips.map((tip, idx) => (
              <View key={idx} style={styles.tipRow}>
                <View style={styles.tipIconBox}>
                  <Ionicons
                    name={TIP_ICONS[idx] ?? 'checkmark-circle-outline'}
                    size={16}
                    color={colors.primaryDark}
                  />
                </View>
                <Text style={styles.tip}>{tip}</Text>
              </View>
            ))}
          </View>
          <Button title={t('safety.gotIt')} icon="checkmark-circle" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.6)',
      justifyContent: 'center',
      padding: spacing.lg,
    },
    card: {
      backgroundColor: theme.surface,
      borderRadius: radius.xl,
      padding: spacing.xl,
      borderWidth: 1,
      borderColor: theme.border,
      ...shadows.lg,
    },
    heroBadge: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      marginBottom: spacing.md,
    },
    title: {
      fontSize: 20,
      fontWeight: '800',
      color: theme.text,
      textAlign: 'center',
      marginBottom: spacing.lg,
    },
    list: {
      gap: spacing.sm + 2,
      marginBottom: spacing.xl,
    },
    tipRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm + 2,
      backgroundColor: theme.background,
      padding: spacing.md,
      borderRadius: radius.md,
    },
    tipIconBox: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    tip: {
      flex: 1,
      fontSize: 14,
      lineHeight: 20,
      color: theme.text,
      fontWeight: '500',
    },
  });
