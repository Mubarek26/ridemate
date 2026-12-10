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
import { colors, radius, spacing, touchTarget } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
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

      {/* Top Solid Brand Hero Section */}
      <SafeAreaView edges={['top']} style={styles.heroSafe}>
        <View style={styles.heroBgCircleRight} />
        <View style={styles.heroBgBandLeft} />

        <View style={styles.topBrandWrap}>
          <Image source={splashLogo} style={styles.topBrandLogo} resizeMode="contain" />
        </View>

        <View style={styles.illustrationStage}>
          <View style={styles.centerBackdrop}>
            <Image source={splashLogo} style={styles.centerLogo} resizeMode="contain" />
          </View>

          <View
            style={[
              styles.floatingBadge,
              styles.badgeTopLeft,
              activeSlide === 2 && styles.badgeFocused,
            ]}
          >
            <Text style={styles.badgeAccentIcon}>⇄</Text>
          </View>

          <View
            style={[
              styles.floatingBadge,
              styles.badgeBottomLeft,
              activeSlide === 0 && styles.badgeFocused,
            ]}
          >
            <Text style={styles.badgeLightIcon}>⌖</Text>
          </View>

          <View
            style={[
              styles.floatingBadge,
              styles.badgeMidRight,
              activeSlide === 1 && styles.badgeFocused,
            ]}
          >
            <Text style={styles.badgeLightIcon}>💬</Text>
          </View>
        </View>
      </SafeAreaView>

      {/* Bottom Clean White Onboarding Section */}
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
            activeOpacity={0.85}
            style={styles.pillButton}
            accessibilityRole="button"
          >
            <Text style={styles.pillButtonText}>{t('auth.getStarted')}</Text>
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

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
  },
  heroSafe: {
    height: '47%',
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  heroBgCircleRight: {
    position: 'absolute',
    right: -44,
    top: '22%',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroBgBandLeft: {
    position: 'absolute',
    left: -30,
    bottom: 24,
    width: 170,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.primaryDark,
    opacity: 0.45,
  },
  topBrandWrap: {
    paddingTop: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBrandLogo: {
    width: 30,
    height: 30,
    tintColor: colors.accent,
  },
  illustrationStage: {
    width: 214,
    height: 186,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerBackdrop: {
    width: 164,
    height: 164,
    borderRadius: 82,
    backgroundColor: 'rgba(230, 244, 239, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLogo: {
    width: 112,
    height: 112,
  },
  floatingBadge: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 4,
  },
  badgeTopLeft: {
    top: 4,
    left: 6,
    backgroundColor: colors.accent,
  },
  badgeBottomLeft: {
    bottom: 6,
    left: 2,
    backgroundColor: colors.primaryLight,
  },
  badgeMidRight: {
    top: 56,
    right: 0,
    backgroundColor: colors.primaryLight,
  },
  badgeFocused: {
    borderWidth: 2,
    borderColor: colors.white,
    transform: [{ scale: 1.06 }],
  },
  badgeAccentIcon: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.white,
  },
  badgeLightIcon: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  bottomSafe: {
    flex: 1,
    backgroundColor: colors.white,
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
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
    width: 10,
    backgroundColor: colors.primary,
  },
  dotInactive: {
    width: 7,
    backgroundColor: colors.text,
    opacity: 0.75,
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
    fontSize: 23,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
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
    minHeight: touchTarget.minHeight + 2,
    minWidth: 168,
    paddingHorizontal: spacing.xl + spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  pillButtonText: {
    fontSize: 16,
    fontWeight: '700',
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
    color: colors.text,
    textDecorationLine: 'underline',
  },
});
