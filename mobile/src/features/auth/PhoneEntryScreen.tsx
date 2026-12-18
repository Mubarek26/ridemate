import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';
import { getApiErrorMessage } from '../../api/client';
import { usePhoneLoginMutation, useRequestOtpMutation } from '../../api/hooks';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { ThemeColors, radius, shadows, spacing, useTheme, useThemedStyles } from '../../theme';
import { normalizeEthiopianPhoneInput } from '../../utils/format';

type Props = NativeStackScreenProps<AuthStackParamList, 'PhoneEntry'>;

const schema = z.object({
  phone: z.string().min(9),
});

type FormValues = z.infer<typeof schema>;

export function PhoneEntryScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const requireOtp = process.env.EXPO_PUBLIC_REQUIRE_OTP === 'true';
  const requestOtp = useRequestOtpMutation();
  const phoneLogin = usePhoneLoginMutation();
  const setSession = useAuthStore((s) => s.setSession);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { phone: '+251' },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    const normalized = normalizeEthiopianPhoneInput(values.phone);
    if (!/^\+251[79]\d{8}$/.test(normalized)) {
      setServerError(t('auth.phoneInvalid'));
      return;
    }

    try {
      if (requireOtp) {
        await requestOtp.mutateAsync(normalized);
        navigation.navigate('OtpVerification', { phone: normalized });
      } else {
        const res = await phoneLogin.mutateAsync(normalized);
        await setSession(res.accessToken, res.refreshToken, res.user);
      }
    } catch (error) {
      setServerError(getApiErrorMessage(error, t('common.errorGeneric')));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View>
          <View style={styles.badge}>
            <Ionicons name="call-outline" size={14} color={colors.primaryDark} />
            <Text style={styles.badgeText}>Ethiopia (+251)</Text>
          </View>
          <Text style={styles.title}>{t('auth.phoneTitle')}</Text>
          <Text style={styles.subtitle}>
            {requireOtp ? t('auth.phoneSubtitle') : t('auth.phoneSubtitleDirect')}
          </Text>

          <View style={styles.card}>
            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, value } }) => (
                <Input
                  label={t('auth.phoneLabel')}
                  value={value}
                  onChangeText={onChange}
                  keyboardType="phone-pad"
                  placeholder={t('auth.phonePlaceholder')}
                  error={errors.phone ? t('auth.phoneInvalid') : serverError ?? undefined}
                  autoFocus
                />
              )}
            />
          </View>
        </View>

        <Button
          title={requireOtp ? t('auth.sendOtp') : t('common.continue')}
          icon="arrow-forward"
          loading={requestOtp.isPending || phoneLogin.isPending}
          onPress={() => void handleSubmit(onSubmit)()}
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
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.full,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#CBE7DC',
  },
  badgeText: {
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 13,
  },
  title: {
    fontSize: 27,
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
});
