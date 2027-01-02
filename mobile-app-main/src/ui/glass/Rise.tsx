import React, { useEffect, useRef } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { useGlassTheme } from '@/theme/glass/GlassThemeProvider';
import { motion } from '@/theme/glass/tokens';

type Props = {
  children: React.ReactNode;
  /** Position on the screen: later items arrive a moment after earlier ones. */
  index?: number;
  style?: StyleProp<ViewStyle>;
};

/** Content settles into place once, on arrival. Still when the phone asks for less motion. */
export function Rise({ children, index = 0, style }: Props) {
  const { reduceMotion } = useGlassTheme();
  const progress = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    const run = Animated.timing(progress, {
      toValue: 1,
      duration: motion.duration.slow,
      delay: Math.min(index, 6) * 55,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [index, progress, reduceMotion]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>;
}
