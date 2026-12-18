import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { RootStackParamList } from '../../navigation/types';
import { ThemeColors, radius, spacing, touchTarget, useThemedStyles } from '../../theme';
import { showNotice } from '../../utils/dialog';

type Props = NativeStackScreenProps<RootStackParamList, 'ReportUser'>;

const REASON_KEYS = ['noShow', 'unsafe', 'nonPayment', 'spam', 'other'] as const;

export function ReportUserScreen({ route, navigation }: Props) {
  const { reportedUserId, tripId, reportedName } = route.params;
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  const [reasonKey, setReasonKey] = useState<(typeof REASON_KEYS)[number]>('noShow');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await apiClient.post('/reports', {
        reportedUserId,
        ...(tripId ? { tripId } : {}),
        reason: t(`report.reasons.${reasonKey}`),
        ...(details.trim() ? { details: details.trim() } : {}),
      });
      showNotice({
        title: t('report.title'),
        message: t('report.submitted'),
        buttonText: t('common.done'),
        onOk: () => navigation.goBack(),
      });
    } catch (err) {
      setError(getApiErrorMessage(err, t('common.errorGeneric')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        {reportedName ? <Text style={styles.targetName}>{reportedName}</Text> : null}

        <Text style={styles.label}>{t('report.reasonLabel')}</Text>
        <View style={styles.reasonsCol}>
          {REASON_KEYS.map((key) => (
            <TouchableOpacity
              key={key}
              onPress={() => setReasonKey(key)}
              style={[styles.reasonBtn, reasonKey === key && styles.reasonBtnActive]}
            >
              <Text style={[styles.reasonText, reasonKey === key && styles.reasonTextActive]}>
                {t(`report.reasons.${key}`)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label={t('report.detailsLabel')}
          placeholder={t('report.detailsPlaceholder')}
          multiline
          numberOfLines={4}
          value={details}
          onChangeText={setDetails}
        />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Button
          title={t('common.submit')}
          loading={submitting}
          onPress={() => void handleSubmit()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  targetName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  reasonsCol: {
    gap: spacing.xs,
  },
  reasonBtn: {
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  reasonBtnActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  reasonText: {
    fontSize: 14,
    color: colors.text,
  },
  reasonTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  errorText: {
    color: colors.danger,
  },
});
