import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/auth/SessionProvider';
import DashboardBottomNav from '@/components/DashboardBottomNav';
import { useAcademicProfile } from '@/features/academic/ProfileProvider';
import { loadPlannerEvents, localDateKey, sortPlannerEvents, type PlannerEvent } from '@/services/studentCalendar';
import { useGlassTheme } from '@/theme/glass/GlassThemeProvider';
import { radius, space, TOUCH_TARGET } from '@/theme/glass/tokens';
import { AppText, GlassButton, GlassCard, GlassIconButton, GlassScreen, GlassScroll, GlassSurface, Rise } from '@/ui/glass';
import { SkeletonRows } from '@/ui/states';

const tools = [
  { title: 'Read mode', icon: 'book-outline' as const, route: '/dashboard/readmode' as const, tint: 'blue' as const },
  { title: 'CBT practice', icon: 'checkbox-outline' as const, route: '/dashboard/cbtquiz' as const, tint: 'green' as const },
  { title: 'Video lessons', icon: 'play-circle-outline' as const, route: '/dashboard/videoplayer' as const, tint: 'purple' as const },
];

export default function HomeScreen() {
  const owner = useSession().userId ?? '';
  const { colors, scheme } = useGlassTheme();
  const safe = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useAcademicProfile();
  const selectedCourses = (profile?.courses ?? []).map(course => ({ id: course.id, code: course.code, name: course.title }));
  const aiReady = !!process.env.EXPO_PUBLIC_BUILD_AI_API_URL;
  const firstCourse = selectedCourses[0];
  const hasProfile = !!profile?.complete;
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const [calendarEvents, setCalendarEvents] = useState<PlannerEvent[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState(false);
  const nextEvents = sortPlannerEvents(calendarEvents.filter(event => event.date >= localDateKey())).slice(0, 3);
  useFocusEffect(useCallback(() => {
    let active = true;
    loadPlannerEvents(owner).then(value => { if (active) { setCalendarEvents(value); setCalendarError(false); } }).catch(() => { if (active) setCalendarError(true); }).finally(() => { if (active) setCalendarLoading(false); });
    return () => { active = false; };
  }, [owner]));

  const start = () => {
    if (!hasProfile) router.push('/(onboarding)/step-one');
    else if (!firstCourse) router.push('/dashboard/courses');
    else router.push('/dashboard/studymode');
  };
  const actionLabel = !hasProfile ? 'Set up your studies' : firstCourse ? 'Choose a study mode' : 'Choose your courses';

  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.text.secondary };
  const context = profile?.department
    ? `${profile.department.name}${profile.level ? ` · ${profile.level} Level` : ''}`
    : 'Your place to learn at FUTA';

  return (
    <GlassScreen
      // Glass under the status bar, so scrolled cards don't run into the clock.
      header={<GlassSurface kind="chrome" blur radius={0} elevation="none" style={{ height: safe.top }} />}
      footer={<DashboardBottomNav activeTab="home" inline />}
    >
      <GlassScroll>
        <Rise>
          <View style={styles.header}>
            <View style={styles.grow}>
              <AppText variant="callout" tone="secondary">
                {greeting}
              </AppText>
              <AppText variant="display">Today</AppText>
              <AppText variant="caption" tone="secondary">
                {context}
              </AppText>
            </View>
            <GlassIconButton icon="settings-outline" accessibilityLabel="Open settings" onPress={() => router.push('/dashboard/settings')} />
          </View>
        </Rise>

        <Rise index={1}>
          <GlassCard padding={space.xxl}>
            <View style={styles.stack}>
              <AppText variant="title2">
                {!hasProfile ? 'Make BUILD yours' : firstCourse ? 'Ready for your next study session?' : 'Choose what you are studying'}
              </AppText>
              <AppText tone="secondary">
                {!hasProfile
                  ? 'Add your level and department to find courses that fit your programme.'
                  : firstCourse
                    ? `You have ${selectedCourses.length} ${selectedCourses.length === 1 ? 'course' : 'courses'} selected. Pick a learning mode when you are ready.`
                    : 'Select your courses so your study space reflects your programme.'}
              </AppText>
              {firstCourse ? (
                <View>
                  <AppText variant="label" tone="accent">
                    {firstCourse.code}
                  </AppText>
                  <AppText variant="callout" numberOfLines={2}>
                    {firstCourse.name}
                  </AppText>
                </View>
              ) : null}
              <GlassButton label={actionLabel} icon="arrow-forward" onPress={start} />
            </View>
          </GlassCard>
        </Rise>

        <Rise index={2}>
          <View style={styles.tools}>
            {tools.map((tool) => (
              <GlassCard
                key={tool.title}
                containerStyle={styles.toolCard}
                padding={space.md}
                accessibilityLabel={tool.title}
                onPress={() => router.push(tool.route)}
              >
                <View style={styles.tool}>
                  <View style={[styles.tile, { backgroundColor: colors.tiles[tool.tint] }]}>
                    <Ionicons name={tool.icon} size={22} color={colors.tileGlyphs[tool.tint]} />
                  </View>
                  <AppText variant="label" align="center" numberOfLines={2}>
                    {tool.title}
                  </AppText>
                </View>
              </GlassCard>
            ))}
          </View>
        </Rise>

        <Rise index={3}>
          <GlassCard padding={space.lg} accessibilityLabel="My documents" onPress={() => router.push('/dashboard/documents')}>
            <View style={styles.row}>
              <View style={[styles.tile, { backgroundColor: colors.accent.tint }]}>
                <Ionicons name="document-text-outline" size={22} color={colors.text.accent} />
              </View>
              <View style={styles.grow}>
                <AppText variant="bodyStrong">My documents</AppText>
                <AppText variant="caption" tone="secondary">
                  Notes and handouts only you can see
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.text.secondary} />
            </View>
          </GlassCard>
        </Rise>

        <Rise index={4}>
          <GlassCard padding={space.lg} accessibilityLabel="Open BUILD AI chat" onPress={() => router.push('/dashboard/buildai')}>
            <View style={styles.row}>
              <View style={[styles.tile, { backgroundColor: scheme === 'dark' ? '#FFFFFF' : colors.tiles.blue }]}>
                <Image source={require('@/assets/images/build-ai-logo.png')} resizeMode="contain" style={styles.logo} />
              </View>
              <View style={styles.grow}>
                <AppText variant="bodyStrong">Talk through a topic</AppText>
                <AppText variant="caption" tone="secondary">
                  {aiReady ? 'Ask BUILD AI a question or plan what to study next.' : 'Explore the chat. AI replies need a service connection.'}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.text.secondary} />
            </View>
          </GlassCard>
        </Rise>

        <Rise index={5}>
          <View style={styles.stack}>
            <View style={styles.row}>
              <AppText variant="title3" style={styles.grow}>
                Upcoming
              </AppText>
              <GlassIconButton
                icon="add"
                accessibilityLabel="Open student calendar and day planner"
                onPress={() => router.push('/dashboard/calendar')}
              />
            </View>
            {calendarLoading ? (
              <SkeletonRows rows={2} label="Loading your calendar" />
            ) : (
              <GlassCard padding={space.lg}>
                {nextEvents.length ? (
                  nextEvents.map((event, i) => (
                    <Pressable
                      key={event.id}
                      onPress={() => router.push('/dashboard/calendar')}
                      style={[styles.event, i > 0 && divider]}
                      accessibilityRole="button"
                      accessibilityLabel={`Open calendar for ${event.title}`}
                    >
                      <View style={[styles.date, { backgroundColor: colors.accent.tint }]}>
                        <AppText variant="bodyStrong" tone="accent">
                          {Number(event.date.slice(-2))}
                        </AppText>
                        <AppText variant="caption" tone="accent">
                          {new Date(`${event.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short' })}
                        </AppText>
                      </View>
                      <View style={styles.grow}>
                        <AppText variant="bodyStrong" numberOfLines={2}>
                          {event.title}
                        </AppText>
                        <AppText variant="caption" tone="secondary">
                          {`${event.type.charAt(0).toUpperCase()}${event.type.slice(1)} · `}
                          {event.allDay ? 'All day' : `${event.startTime}–${event.endTime}`}
                          {event.courseCode ? ` · ${event.courseCode}` : ''}
                        </AppText>
                      </View>
                    </Pressable>
                  ))
                ) : (
                  <View style={styles.stack}>
                    <AppText variant="bodyStrong">{calendarError ? 'Calendar unavailable' : 'Nothing scheduled here yet'}</AppText>
                    <AppText variant="callout" tone="secondary">
                      {calendarError ? 'Open your calendar to try again.' : 'Add classes, study sessions, assignments and exams to your planner.'}
                    </AppText>
                  </View>
                )}
              </GlassCard>
            )}
            {nextEvents.length > 0 ? (
              <Pressable style={styles.link} onPress={() => router.push('/dashboard/calendar')} accessibilityRole="button">
                <AppText variant="label" tone="accent">
                  View calendar
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </Rise>

        <Rise index={6}>
          <View style={styles.stack}>
            <View style={styles.row}>
              <AppText variant="title3" style={styles.grow}>
                Your courses
              </AppText>
              <Pressable style={styles.link} onPress={() => router.push('/dashboard/courses')} accessibilityRole="button" accessibilityLabel="Manage courses">
                <AppText variant="label" tone="accent">
                  Manage
                </AppText>
              </Pressable>
            </View>
            <GlassCard padding={space.lg}>
              {selectedCourses.length ? (
                selectedCourses.slice(0, 4).map((course, i) => (
                  <View key={course.id} style={[styles.course, i > 0 && divider]}>
                    <AppText variant="label" tone="accent">
                      {course.code}
                    </AppText>
                    <AppText variant="callout" numberOfLines={1}>
                      {course.name}
                    </AppText>
                  </View>
                ))
              ) : (
                <AppText variant="callout" tone="secondary">
                  No courses selected yet. Add yours to keep them close at hand.
                </AppText>
              )}
              {selectedCourses.length > 4 ? (
                <AppText variant="caption" tone="secondary">
                  +{selectedCourses.length - 4} more selected
                </AppText>
              ) : null}
            </GlassCard>
          </View>
        </Rise>
      </GlassScroll>
    </GlassScreen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  grow: { flex: 1, minWidth: 0 },
  stack: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tools: { flexDirection: 'row', gap: space.md },
  toolCard: { flex: 1 },
  tool: { alignItems: 'center', gap: space.sm, minHeight: 96 },
  tile: { width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 27, height: 32 },
  event: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: TOUCH_TARGET },
  date: { width: 48, paddingVertical: space.xs, borderRadius: radius.sm, alignItems: 'center' },
  link: { minHeight: TOUCH_TARGET, justifyContent: 'center' },
  course: { paddingVertical: space.sm },
});
