import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGlassTheme } from '@/theme/glass/GlassThemeProvider';
import { radius, space } from '@/theme/glass/tokens';
import { AppText } from '@/ui/glass/AppText';
import { GlassSurface } from '@/ui/glass/GlassSurface';

export interface FloatingDockItem {
  title: string;
  icon: React.ReactNode;
  href?: string;
  onPress?: () => void;
  isActive?: boolean;
  badge?: string | number;
  isSpecial?: boolean;
}

export interface FloatingDockProps {
  items: FloatingDockItem[];
  desktopClassName?: string;
  mobileClassName?: string;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  showTooltips?: boolean;
}

/** The app's floating glass dock. */
export function FloatingDock({ items, style, containerStyle }: FloatingDockProps) {
  const { bottom } = useSafeAreaInsets();
  const { colors, scheme } = useGlassTheme();

  return (
    <View style={[styles.outer, { paddingBottom: Math.max(bottom, space.md) }, containerStyle]} pointerEvents="box-none">
      <GlassSurface kind="chrome" blur radius={radius.xl} elevation="chrome" style={[styles.bar, style]}>
        <View style={styles.row} accessibilityRole="tablist">
          {items.map((item) => {
            const selected = !!item.isActive;
            return (
              <Pressable
                key={item.title}
                onPress={item.onPress}
                accessibilityRole="tab"
                accessibilityLabel={item.title}
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
              >
                <View
                  style={[
                    styles.iconWrap,
                    selected && { backgroundColor: colors.accent.tint },
                    // The AI mark is dark ink, so it keeps a light tile in the dark theme.
                    item.isSpecial && { backgroundColor: scheme === 'dark' ? '#FFFFFF' : colors.tiles.blue },
                  ]}
                >
                  {item.icon}
                  {item.badge !== undefined && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.badge}</Text>
                    </View>
                  )}
                </View>
                <AppText variant="tab" tone={selected ? 'accent' : 'secondary'} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {item.title}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </GlassSurface>
    </View>
  );
}

export function FloatingDockDesktop(props: FloatingDockProps) { return <FloatingDock {...props} />; }
export function FloatingDockMobile(props: FloatingDockProps) { return <FloatingDock {...props} />; }

const styles = StyleSheet.create({
  outer: { width: '100%', alignItems: 'center', paddingHorizontal: space.md },
  bar: { width: '100%', maxWidth: 680 },
  row: { flexDirection: 'row', paddingVertical: space.sm, paddingHorizontal: space.xs },
  item: { flex: 1, minWidth: 0, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: space.xxs },
  itemPressed: { opacity: 0.65 },
  iconWrap: { width: 44, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 15, height: 15, borderRadius: 8, backgroundColor: '#B91C1C', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
});

export default FloatingDock;
