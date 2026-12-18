import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import splashLogo from '../../../assets/splash-icon.png';
import { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { ThemeColors, radius, shadows, spacing, touchTarget, useTheme, useThemedStyles } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const slides = [
    {
      title: t('auth.welcomeTitle'),
      subtitle: t('auth.welcomeSubtitle'),
    },
    {
      title: t('auth.slide2Title'),
      subtitle: t('auth.slide2Subtitle'),
    },
    {
      title: t('auth.slide3Title'),
      subtitle: t('auth.slide3Subtitle'),
    },
  ];

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const pageIndex = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
    setActiveSlide(Math.max(0, Math.min(slides.length - 1, pageIndex)));
  };

  const goToSlide = (index: number) => {
    setActiveSlide(index);
    scrollRef.current?.scrollTo({ x: index * width, animated: true });
  };

  const toggleLanguage = () => {
    const nextLang = i18n.language === 'am' ? 'en' : 'am';
    void setLanguage(nextLang);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Top Layered Emerald Hero */}
      <SafeAreaView edges={['top']} style={styles.heroSafe}>
        <View style={styles.heroBgGlowTop} />
        <View style={styles.heroBgCircleRight} />
        <View style={styles.heroBgBandLeft} />

        <View style={styles.topRow}>
          <View style={styles.brandBadge}>
            <Image source={splashLogo} style={styles.topBrandLogo} resizeMode="contain" />
            <Text style={styles.brandWordmark}>RideMate</Text>
          </View>

          <TouchableOpacity
            onPress={toggleLanguage}
            style={styles.langPill}
            accessibilityRole="button"
          >
            <Ionicons name="globe-outline" size={14} color={colors.white} />
            <Text style={styles.langPillText}>{i18n.language === 'am' ? 'EN' : 'አማ'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.illustrationStage}>
          <View style={styles.outerRing}>
            <View style={styles.centerBackdrop}>
              <Image source={splashLogo} style={styles.centerLogo} resizeMode="contain" />
            </View>
          </View>

          <View
            style={[
              styles.floatingBadge,
              styles.badgeTopLeft,
              activeSlide === 2 && styles.badgeFocused,
            ]}
          >
            <Ionicons name="wallet-outline" size={20} color={colors.white} />
          </View>

          <View
            style={[
              styles.floatingBadge,
              styles.badgeBottomLeft,
              activeSlide === 0 && styles.badgeFocused,
            ]}
          >
            <Ionicons name="location" size={20} color={colors.primaryDark} />
          </View>

          <View
            style={[
              styles.floatingBadge,
              styles.badgeMidRight,
              activeSlide === 1 && styles.badgeFocused,
            ]}
          >
            <Ionicons name="chatbubbles" size={19} color={colors.primaryDark} />
          </View>
        </View>
      </SafeAreaView>

      {/* Bottom Clean Sheet */}
      <SafeAreaView edges={['bottom']} style={styles.bottomSafe}>
        <View style={styles.dotsRow}>
          {slides.map((slide, idx) => {
            const active = idx === activeSlide;
            return (
              <TouchableOpacity
                key={slide.title}
                onPress={() => goToSlide(idx)}
                hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Slide ${idx + 1}`}
              >
                <View style={[styles.dot, active ? styles.dotActive : styles.dotInactive]} />
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScrollEnd}
          style={styles.pager}
          contentContainerStyle={styles.pagerContent}
        >
          {slides.map((slide) => (
            <View key={slide.title} style={[styles.slidePage, { width }]}>
              <Text style={styles.title}>{slide.title}</Text>
              <Text style={styles.subtitle}>{slide.subtitle}</Text>
            </View>
          ))}
        </ScrollView>

        <View style={styles.ctaArea}>
          <TouchableOpacity
            onPress={() => navigation.navigate('PhoneEntry')}
            activeOpacity={0.88}
            style={styles.pillButton}
            accessibilityRole="button"
          >
            <Text style={styles.pillButtonText}>{t('auth.getStarted')}</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.white} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={toggleLanguage}
            style={styles.secondaryLinkBtn}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryLinkText}>
              {i18n.language === 'am'
                ? t('auth.switchToEnglish')
                : t('auth.switchToAmharic')}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.heroBg,
  },
  heroSafe: {
    height: '49%',
    backgroundColor: colors.heroBg,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  heroBgGlowTop: {
    position: 'absolute',
    top: -80,
    left: -50,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.heroGlow,
    opacity: 0.75,
  },
  heroBgCircleRight: {
    position: 'absolute',
    right: -46,
    top: '20%',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
  },
  heroBgBandLeft: {
    position: 'absolute',
    left: -34,
    bottom: 18,
    width: 180,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.heroGlow,
    opacity: 0.4,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  topBrandLogo: {
    width: 22,
    height: 22,
    tintColor: colors.accent,
  },
  brandWordmark: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  langPillText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  illustrationStage: {
    width: 230,
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  outerRing: {
    width: 192,
    height: 192,
    borderRadius: 96,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBackdrop: {
    width: 148,
    height: 148,
    borderRadius: 74,
    backgroundColor: 'rgba(232, 245, 240, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLogo: {
    width: 102,
    height: 102,
  },
  floatingBadge: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  badgeTopLeft: {
    top: 4,
    left: 6,
    backgroundColor: colors.accent,
  },
  badgeBottomLeft: {
    bottom: 8,
    left: 0,
    backgroundColor: colors.primaryLight,
  },
  badgeMidRight: {
    top: 58,
    right: -2,
    backgroundColor: colors.primaryLight,
  },
  badgeFocused: {
    borderWidth: 2.5,
    borderColor: colors.white,
    transform: [{ scale: 1.08 }],
  },
  bottomSafe: {
    flex: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl + 4,
    borderTopRightRadius: radius.xl + 4,
    justifyContent: 'space-between',
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: spacing.md,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.primary,
  },
  dotInactive: {
    width: 8,
    backgroundColor: colors.borderStrong,
  },
  pager: {
    flexGrow: 0,
  },
  pagerContent: {
    alignItems: 'center',
  },
  slidePage: {
    paddingHorizontal: spacing.xl + spacing.sm,
    alignItems: 'center',
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: spacing.md,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 330,
  },
  ctaArea: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
  },
  pillButton: {
    width: '100%',
    minHeight: touchTarget.minHeight + 8,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    ...shadows.primary,
  },
  pillButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
  },
  secondaryLinkBtn: {
    minHeight: touchTarget.minHeight,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
