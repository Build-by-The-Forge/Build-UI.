/**
 * The document's page: it fills with light as the file is checked and read.
 * Decoration only; the words beside it carry the meaning.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useGlassTheme } from '@/theme/glass/GlassThemeProvider';
import { radius, space } from '@/theme/glass/tokens';
import { AppText } from '@/ui/glass';

import { STEPS, type Stage } from './status';

function fillOf(stage: Stage): number {
  if (stage.state === 'ready') return 1;
  if (stage.state === 'failed') return 0;
  return stage.step === 0 ? 0.3 : 0.65;
}

export function LightPage({ stage }: { stage: Stage }) {
  const { colors, reduceMotion } = useGlassTheme();
  const fill = fillOf(stage);
  const failed = stage.state === 'failed';
  const working = stage.state === 'working';
  const level = useRef(new Animated.Value(fill)).current;
  const glow = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const run = Animated.timing(level, { toValue: fill, duration: reduceMotion ? 0 : 600, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [fill, level, reduceMotion]);

  useEffect(() => {
    if (reduceMotion || !working) {
      glow.setValue(1);
      return;
    }
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 0.5, duration: 900, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    );
    breathe.start();
    return () => breathe.stop();
  }, [glow, reduceMotion, working]);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.page, { backgroundColor: failed ? colors.status.dangerTint : colors.accent.tint }]}
    >
      <Animated.View style={[styles.level, { height: level.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: glow }]}>
          <LinearGradient colors={colors.accent.gradient} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </Animated.View>
      {failed ? (
        <Ionicons name="alert" size={24} color={colors.text.danger} />
      ) : (
        <View style={styles.lines}>
          {(['100%', '100%', '55%'] as const).map((width, i) => (
            <View key={i} style={[styles.line, { width, backgroundColor: fill > 0.5 ? 'rgba(255,255,255,0.9)' : 'rgba(100,116,139,0.45)' }]} />
          ))}
        </View>
      )}
    </View>
  );
}

/** Safety check, Reading, Ready: where this file has got to. */
export function Steps({ stage }: { stage: Stage }) {
  const { colors } = useGlassTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={stage.label} style={styles.steps}>
      {STEPS.map((name, i) => (
        <View key={name} style={styles.step}>
          <View style={[styles.bar, { backgroundColor: i <= stage.step ? colors.accent.gradient[0] : colors.accent.tint }]} />
          <AppText variant="caption" tone={i === stage.step ? 'accent' : 'secondary'}>
            {name}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: 48, height: 60, borderRadius: radius.xs, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  level: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  lines: { position: 'absolute', left: space.sm, right: space.sm, bottom: space.md, gap: 5 },
  line: { height: 3, borderRadius: 2 },
  steps: { flexDirection: 'row', gap: space.sm },
  step: { flex: 1, gap: space.xs },
  bar: { height: 4, borderRadius: 2 },
});
