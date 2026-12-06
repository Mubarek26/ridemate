import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { colors, radius, spacing, touchTarget } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const setLanguage = useAuthStore((s) => s.setLanguage);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <View style={styles.brandMini}>
            <View style={styles.miniDot} />
            <Text style={styles.brandMiniText}>{t('common.appName')}</Text>
          </View>
          <View style={styles.langRow}>
            {(['en', 'am'] as const).map((lang) => (
              <TouchableOpacity
                key={lang}
                onPress={() => void setLanguage(lang)}
                style={[styles.langChip, i18n.language === lang && styles.langChipActive]}
              >
                <Text
                  style={[
                    styles.langChipText,
                    i18n.language === lang && styles.langChipTextActive,
                  ]}
                >
                  {lang === 'en' ? 'EN' : 'አማ'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>RM</Text>
          </View>
          <Text style={styles.title}>{t('auth.welcomeTitle')}</Text>
          <Text style={styles.subtitle}>{t('auth.welcomeSubtitle')}</Text>

          <View style={styles.featureCard}>
            {[
              { icon: '⌖', text: t('auth.feature1') },
              { icon: '💬', text: t('auth.feature2') },
              { icon: '⇄', text: t('auth.feature3') },
            ].map((feat) => (
              <View key={feat.text} style={styles.featureRow}>
                <View style={styles.featureIconBox}>
                  <Text style={styles.featureIcon}>{feat.icon}</Text>
                </View>
                <Text style={styles.featureText}>{feat.text}</Text>
              </View>
            ))}
          </View>
        </View>

        <Button title={t('auth.getStarted')} onPress={() => navigation.navigate('PhoneEntry')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    padding: spacing.xl,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  miniDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  brandMiniText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  langChip: {
    minHeight: touchTarget.minHeight - 4,
    minWidth: touchTarget.minWidth,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  langChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  langChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  langChipTextActive: {
    color: colors.white,
  },
  hero: {
    alignItems: 'center',
  },
  logoBadge: {
    width: 82,
    height: 82,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 5,
  },
  logoText: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.white,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  featureCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureIcon: {
    fontSize: 16,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  featureText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
  },
});
