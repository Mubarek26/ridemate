import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiErrorMessage } from '../../api/client';
import { useRequestOtpMutation, useVerifyOtpMutation } from '../../api/hooks';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { ThemeColors, radius, shadows, spacing, touchTarget, useTheme, useThemedStyles } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'OtpVerification'>;

export function OtpVerificationScreen({ route }: Props) {
  const { phone } = route.params;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const verifyOtp = useVerifyOtpMutation();
  const requestOtp = useRequestOtpMutation();
  const setSession = useAuthStore((s) => s.setSession);

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(30);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async () => {
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError(t('auth.otpPlaceholder'));
      return;
    }

    try {
      const res = await verifyOtp.mutateAsync({ phone, code: code.trim() });
      await setSession(res.accessToken, res.refreshToken, res.user);
    } catch (err) {
      setError(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) {
      return;
    }
    setError(null);
    try {
      await requestOtp.mutateAsync(phone);
      setCooldown(30);
    } catch (err) {
      setError(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View>
          <View style={styles.iconCircle}>
            <Ionicons name="shield-checkmark-outline" size={26} color={colors.primary} />
          </View>
          <Text style={styles.title}>{t('auth.otpTitle')}</Text>
          <Text style={styles.subtitle}>{t('auth.otpSubtitle', { phone })}</Text>

          <View style={styles.card}>
            <Input
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              placeholder={t('auth.otpPlaceholder')}
              error={error ?? undefined}
              style={styles.otpInput}
              autoFocus
            />

            <TouchableOpacity
              onPress={() => void handleResend()}
              disabled={cooldown > 0 || requestOtp.isPending}
              style={styles.resendBtn}
            >
              <Ionicons
                name="refresh-outline"
                size={16}
                color={cooldown > 0 ? colors.textMuted : colors.primary}
              />
              <Text style={[styles.resendText, cooldown > 0 && styles.resendDisabled]}>
                {cooldown > 0 ? t('auth.resendWait', { seconds: cooldown }) : t('auth.resendOtp')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <Button
          title={t('auth.verifyOtp')}
          icon="checkmark-circle"
          loading={verifyOtp.isPending}
          onPress={() => void handleVerify()}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    padding: spacing.xl,
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  otpInput: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 6,
    textAlign: 'center',
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: touchTarget.minHeight,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  resendText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  resendDisabled: {
    color: colors.textMuted,
  },
});
