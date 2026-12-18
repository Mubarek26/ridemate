import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { radius, shadows, spacing, ThemeColors, useThemedStyles } from '../theme';

function SkeletonTripCard() {
  const styles = useThemedStyles(createStyles);
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Animated.View style={[styles.card, { opacity: pulse }]}>
      <View style={styles.headerRow}>
        <View style={[styles.pill, styles.pillWide]} />
        <View style={[styles.pill, styles.pillNarrow]} />
      </View>
      <View style={styles.lineLg} />
      <View style={[styles.lineLg, styles.lineShort]} />
      <View style={styles.divider} />
      <View style={styles.footerRow}>
        <View style={styles.avatar} />
        <View style={styles.footerTextCol}>
          <View style={styles.lineSm} />
          <View style={[styles.lineSm, styles.lineSmaller]} />
        </View>
        <View style={[styles.pill, styles.pillNarrow]} />
      </View>
    </Animated.View>
  );
}

export function SkeletonCardList({ count = 3 }: { count?: number }) {
  return (
    <View>
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonTripCard key={idx} />
      ))}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: theme.border,
      ...shadows.sm,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    pill: {
      height: 24,
      borderRadius: radius.full,
      backgroundColor: theme.surfaceMuted,
    },
    pillWide: {
      width: 118,
    },
    pillNarrow: {
      width: 78,
    },
    lineLg: {
      height: 15,
      borderRadius: radius.sm,
      backgroundColor: theme.surfaceMuted,
      marginBottom: spacing.sm,
      width: '88%',
    },
    lineShort: {
      width: '68%',
    },
    divider: {
      height: 1,
      backgroundColor: theme.surfaceMuted,
      marginVertical: spacing.sm,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    avatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.surfaceMuted,
    },
    footerTextCol: {
      flex: 1,
      gap: 6,
    },
    lineSm: {
      height: 12,
      borderRadius: 6,
      backgroundColor: theme.surfaceMuted,
      width: '60%',
    },
    lineSmaller: {
      width: '40%',
      height: 10,
    },
  });
