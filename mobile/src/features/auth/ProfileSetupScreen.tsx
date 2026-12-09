import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';
import { getApiErrorMessage } from '../../api/client';
import { useUpdateProfileMutation } from '../../api/hooks';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useAuthStore } from '../../store/authStore';
import { colors, radius, spacing, touchTarget } from '../../theme';

const schema = z.object({
  fullName: z.string().min(2).max(80),
});

type FormValues = z.infer<typeof schema>;

export function ProfileSetupScreen({ isEdit = false }: { isEdit?: boolean }) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const user = useAuthStore((s) => s.user);
  const updateProfile = useUpdateProfileMutation();

  const [gender, setGender] = useState<'female' | 'male' | 'other' | undefined>(
    user?.gender ?? undefined,
  );
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [error, setError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: user?.fullName ?? '' },
  });

  const watchedName = watch('fullName');

  const compressWebImage = (uri: string): Promise<string> =>
    new Promise((resolve) => {
      if (Platform.OS !== 'web' || typeof window === 'undefined') {
        resolve(uri);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 240;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(uri);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => resolve(uri);
      img.src = uri;
    });

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.25,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const rawUri = asset.base64
        ? `data:image/jpeg;base64,${asset.base64}`
        : asset.uri;
      const finalUri =
        Platform.OS === 'web' ? await compressWebImage(rawUri) : rawUri;
      setAvatarUrl(finalUri);
    }
  };

  const onSubmit = async (values: FormValues) => {
    setError(null);
    try {
      await updateProfile.mutateAsync({
        fullName: values.fullName.trim(),
        ...(gender ? { gender } : {}),
        ...(avatarUrl ? { avatarUrl } : {}),
      });
      if (isEdit && navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>
          {isEdit ? t('profile.editProfile') : t('auth.profileSetupTitle')}
        </Text>
        <Text style={styles.subtitle}>{t('auth.profileSetupSubtitle')}</Text>

        <View style={styles.avatarRow}>
          <Avatar name={watchedName || user?.fullName || null} uri={avatarUrl} size={68} />
          <Button title={t('auth.pickPhoto')} variant="outline" onPress={() => void pickPhoto()} />
        </View>

        <Controller
          control={control}
          name="fullName"
          render={({ field: { onChange, value } }) => (
            <Input
              label={t('auth.fullNameLabel')}
              placeholder={t('auth.fullNamePlaceholder')}
              value={value}
              onChangeText={onChange}
              error={errors.fullName?.message ?? error ?? undefined}
            />
          )}
        />

        <Text style={styles.sectionLabel}>{t('auth.genderLabel')}</Text>
        <View style={styles.genderRow}>
          {(
            [
              { key: 'female', label: t('auth.genderFemale') },
              { key: 'male', label: t('auth.genderMale') },
              { key: 'other', label: t('auth.genderOther') },
            ] as const
          ).map((opt) => (
            <TouchableOpacity
              key={opt.key}
              onPress={() => setGender(opt.key)}
              style={[styles.genderChip, gender === opt.key && styles.genderChipActive]}
            >
              <Text
                style={[styles.genderText, gender === opt.key && styles.genderTextActive]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title={isEdit ? t('common.save') : t('auth.finishSetup')}
          loading={updateProfile.isPending}
          onPress={() => void handleSubmit(onSubmit)()}
          style={styles.submitBtn}
        />
        </ScrollView>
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
    padding: spacing.xl,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing.xl,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  genderRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  genderChip: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  genderText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  genderTextActive: {
    color: colors.primaryDark,
  },
  submitBtn: {
    marginTop: spacing.md,
  },
});
