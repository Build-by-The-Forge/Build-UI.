import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '@/theme/glass/tokens';

import { useChromeInsets } from './GlassScreen';

/** The page body inside a GlassScreen: it scrolls under the floating chrome and clears it at both ends. */
export function GlassScroll({ children }: { children: React.ReactNode }) {
  const chrome = useChromeInsets();
  const safe = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: (chrome.top || safe.top) + space.lg, paddingBottom: (chrome.bottom || safe.bottom) + space.xxl },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: space.xl, gap: space.lg },
});
