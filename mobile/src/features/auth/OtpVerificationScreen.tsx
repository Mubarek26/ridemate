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
import { colors, spacing, touchTarget } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'OtpVerification'>;

export function OtpVerificationScreen({ route }: Props) {
  const { phone } = route.params;
  const { t } = useTranslation();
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
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View>
          <Text style={styles.title}>{t('auth.otpTitle')}</Text>
          <Text style={styles.subtitle}>{t('auth.otpSubtitle', { phone })}</Text>

          <Input
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={6}
            placeholder={t('auth.otpPlaceholder')}
            error={error ?? undefined}
            autoFocus
          />

          <TouchableOpacity
            onPress={() => void handleResend()}
            disabled={cooldown > 0 || requestOtp.isPending}
            style={styles.resendBtn}
          >
            <Text style={[styles.resendText, cooldown > 0 && styles.resendDisabled]}>
              {cooldown > 0 ? t('auth.resendWait', { seconds: cooldown }) : t('auth.resendOtp')}
            </Text>
          </TouchableOpacity>
        </View>

        <Button
          title={t('auth.verifyOtp')}
          loading={verifyOtp.isPending}
          onPress={() => void handleVerify()}
        />
      </KeyboardAvoidingView>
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
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  resendBtn: {
    minHeight: touchTarget.minHeight,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  resendText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  resendDisabled: {
    color: colors.textMuted,
  },
});
