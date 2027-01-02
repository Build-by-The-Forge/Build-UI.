import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { useSession } from '@/auth/SessionProvider';
import DashboardBottomNav from '@/components/DashboardBottomNav';
import { useAcademicProfile } from '@/features/academic/ProfileProvider';
import { loadStudyShelf, openStudyNote, saveStudyShelf, storePickedNote, type StudyShelf, type ShelfNote } from '@/services/studyShelf';
import { useGlassTheme } from '@/theme/glass/GlassThemeProvider';
import { radius, space, TOUCH_TARGET } from '@/theme/glass/tokens';
import {
  AppText,
  GlassButton,
  GlassCard,
  GlassHeader,
  GlassIconButton,
  GlassInput,
  GlassModal,
  GlassNotice,
  GlassScreen,
  GlassScroll,
  Rise,
} from '@/ui/glass';
import { SkeletonRows } from '@/ui/states';

const newCourseSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z]{2,5}\s?\d{3,4}[A-Z]?$/, 'Use a course code like MTH 101.').max(12),
  name: z.string().trim().regex(/^[\p{L}\p{N}][\p{L}\p{N}\s&(),.'/-]{2,79}$/u, 'Enter a course name of 3–80 characters.'),
});
const modes = [
  { name: 'Read mode', description: 'Read a lesson at your own pace.', action: 'Open reading', icon: 'book-outline' as const, tint: 'blue' as const, route: '/dashboard/readmode' as const },
  { name: 'CBT practice', description: 'Answer questions and check your understanding.', action: 'Start practice', icon: 'checkbox-outline' as const, tint: 'green' as const, route: '/dashboard/cbtquiz' as const },
  { name: 'Video lessons', description: 'Watch a lesson and come back to it.', action: 'Browse videos', icon: 'play-circle-outline' as const, tint: 'purple' as const, route: '/dashboard/videoplayer' as const },
];

export default function StudyModesScreen() {
  const owner = useSession().userId ?? '';
  const { colors, scheme } = useGlassTheme();
  const router = useRouter();
  const { profile } = useAcademicProfile();
  const selectedCourses = (profile?.courses ?? []).map(course => ({ id: course.id, code: course.code, name: course.title }));
  const manageCourses = () => router.push('/dashboard/courses');
  const aiReady = !!process.env.EXPO_PUBLIC_BUILD_AI_API_URL;
  const [shelf, setShelf] = useState<StudyShelf>({ courses: [], notes: [] });
  const [shelfLoading, setShelfLoading] = useState(true);
  const [shelfError, setShelfError] = useState('');
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [courseFormOpen, setCourseFormOpen] = useState(false);
  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const allCourses = [...selectedCourses.map(course => ({ id: course.id, code: course.code, name: course.name })), ...shelf.courses];

  useFocusEffect(useCallback(() => {
    let active = true;
    loadStudyShelf(owner).then(value => { if (active) { setShelf(value); setShelfError(''); } }).catch(() => { if (active) setShelfError('Your saved shelf could not be loaded.'); }).finally(() => { if (active) setShelfLoading(false); });
    return () => { active = false; };
  }, [owner]));

  const persist = async (next: StudyShelf) => {
    await saveStudyShelf(owner, next);
    setShelf(next);
  };

  const addCourse = async () => {
    const result = newCourseSchema.safeParse({ code: courseCode, name: courseName });
    if (!result.success) { setShelfError(result.error.issues[0]?.message || 'Check the course details.'); return; }
    if (allCourses.some(course => course.code.replace(/\s/g, '').toUpperCase() === result.data.code.replace(/\s/g, ''))) {
      setShelfError('This course is already on your shelf.'); return;
    }
    setBusy(true); setShelfError('');
    try {
      await persist({ ...shelf, courses: [...shelf.courses, { id: `custom-${Date.now()}`, ...result.data }] });
      setCourseCode(''); setCourseName(''); setCourseFormOpen(false); setAddOpen(false);
    } catch { setShelfError('Could not save the course. Try again.'); }
    finally { setBusy(false); }
  };

  const pickNote = async (courseId: string | null = null) => {
    setShelfError('');
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'text/plain', 'image/*'], copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]) return;
      setBusy(true);
      const note = await storePickedNote(owner, result.assets[0], courseId);
      await persist({ ...shelf, notes: [...shelf.notes, note] });
      setAddOpen(false);
    } catch (error) { setShelfError(error instanceof Error ? error.message : 'Could not add this note. Try again.'); }
    finally { setBusy(false); }
  };

  const openNote = async (note: ShelfNote) => {
    setShelfError('');
    try { await openStudyNote(note); }
    catch (error) { setShelfError(error instanceof Error ? error.message : 'Could not open this note.'); }
  };

  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.text.secondary };
  const closeAdd = () => {
    setAddOpen(false);
    setCourseFormOpen(false);
    setShelfError('');
  };

  return (
    <GlassScreen
      header={
        <GlassHeader
          title="Study"
          left={<GlassIconButton icon="arrow-back" accessibilityLabel="Back to home" variant="plain" onPress={() => router.replace('/dashboard/home')} />}
        />
      }
      footer={<DashboardBottomNav activeTab="study" inline />}
    >
      <GlassScroll>
        {modes.map((item, i) => (
          <Rise key={item.name} index={i}>
            <GlassCard padding={space.lg} accessibilityLabel={item.action} onPress={() => router.push(item.route)}>
              <View style={styles.row}>
                <View style={[styles.tile, { backgroundColor: colors.tiles[item.tint] }]}>
                  <Ionicons name={item.icon} size={24} color={colors.tileGlyphs[item.tint]} />
                </View>
                <View style={styles.grow}>
                  <AppText variant="bodyStrong">{item.name}</AppText>
                  <AppText variant="caption" tone="secondary">
                    {item.description}
                  </AppText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.text.secondary} />
              </View>
            </GlassCard>
          </Rise>
        ))}

        <Rise index={3}>
          <GlassCard padding={space.lg} accessibilityLabel="My documents" onPress={() => router.push('/dashboard/documents')}>
            <View style={styles.row}>
              <View style={[styles.tile, { backgroundColor: colors.accent.tint }]}>
                <Ionicons name="document-text-outline" size={24} color={colors.text.accent} />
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
          <View style={styles.stack}>
            <View style={styles.row}>
              <AppText variant="title3" style={styles.grow}>
                Course shelf
              </AppText>
              <Pressable style={styles.link} onPress={manageCourses} accessibilityRole="button" accessibilityLabel="Choose catalogue courses">
                <AppText variant="label" tone="accent">
                  Manage
                </AppText>
              </Pressable>
              <GlassIconButton icon="add" accessibilityLabel="Add a course or a file" onPress={() => setAddOpen(true)} />
            </View>
            {shelfError && !addOpen ? <GlassNotice tone="danger" message={shelfError} /> : null}
            {shelfLoading ? (
              <SkeletonRows rows={2} label="Loading your shelf" />
            ) : (
              <GlassCard padding={space.lg}>
                {allCourses.length ? (
                  allCourses.map((course, i) => (
                    <View key={course.id} style={[styles.courseRow, i > 0 && divider]}>
                      <View style={styles.grow}>
                        <AppText variant="label" tone="accent">
                          {course.code}
                        </AppText>
                        <AppText variant="callout" numberOfLines={2}>
                          {course.name}
                        </AppText>
                      </View>
                      <GlassIconButton
                        icon="attach-outline"
                        variant="plain"
                        accessibilityLabel={`Keep a file for ${course.code}`}
                        onPress={() => void pickNote(course.id)}
                      />
                    </View>
                  ))
                ) : (
                  <View style={styles.stack}>
                    <AppText variant="bodyStrong">Your courses, in one place</AppText>
                    <AppText variant="callout" tone="secondary">
                      Add a course to start your shelf.
                    </AppText>
                    <GlassButton label="Add to your shelf" variant="secondary" icon="add" onPress={() => setAddOpen(true)} />
                  </View>
                )}
              </GlassCard>
            )}
          </View>
        </Rise>

        {shelf.notes.length > 0 ? (
          <Rise index={5}>
            <View style={styles.stack}>
              <AppText variant="title3">Files on this phone</AppText>
              <GlassCard padding={space.lg}>
                {shelf.notes.map((note, i) => (
                  <Pressable
                    key={note.id}
                    style={[styles.courseRow, i > 0 && divider]}
                    onPress={() => void openNote(note)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${note.name}`}
                  >
                    <View style={styles.grow}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {note.name}
                      </AppText>
                      <AppText variant="caption" tone="secondary">
                        {allCourses.find((course) => course.id === note.courseId)?.code || 'General'} · {new Date(note.addedAt).toLocaleDateString()}
                      </AppText>
                    </View>
                    <Ionicons name="open-outline" size={18} color={colors.text.secondary} />
                  </Pressable>
                ))}
              </GlassCard>
            </View>
          </Rise>
        ) : null}

        <Rise index={6}>
          <GlassCard padding={space.lg} accessibilityLabel="Open BUILD AI chat" onPress={() => router.push('/dashboard/buildai')}>
            <View style={styles.row}>
              <View style={[styles.tile, { backgroundColor: scheme === 'dark' ? '#FFFFFF' : colors.tiles.blue }]}>
                <Image source={require('@/assets/images/build-ai-logo.png')} resizeMode="contain" style={styles.logo} />
              </View>
              <View style={styles.grow}>
                <AppText variant="bodyStrong">Think it through with BUILD AI</AppText>
                <AppText variant="caption" tone="secondary">
                  {aiReady ? 'Ask about a concept or plan your next study session.' : 'Explore the chat. AI replies need a service connection.'}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.text.secondary} />
            </View>
          </GlassCard>
        </Rise>
      </GlassScroll>

      <GlassModal
        visible={addOpen}
        title={courseFormOpen ? 'Add a course' : 'Add to your shelf'}
        onClose={closeAdd}
        actions={
          courseFormOpen ? (
            <>
              <GlassButton label="Add course" loading={busy} onPress={() => void addCourse()} />
              <GlassButton label="Cancel" variant="ghost" onPress={closeAdd} />
            </>
          ) : (
            <>
              <GlassButton
                label="Add a course"
                icon="book-outline"
                onPress={() => {
                  setCourseFormOpen(true);
                  setShelfError('');
                }}
              />
              <GlassButton label="Keep a file on this phone" variant="secondary" icon="phone-portrait-outline" loading={busy} onPress={() => void pickNote()} />
              <GlassButton label="Cancel" variant="ghost" onPress={closeAdd} />
            </>
          )
        }
      >
        {courseFormOpen ? (
          <>
            <GlassInput label="Course code" value={courseCode} onChangeText={setCourseCode} autoCapitalize="characters" placeholder="e.g. MTH 101" />
            <GlassInput label="Course name" value={courseName} onChangeText={setCourseName} placeholder="e.g. General Mathematics" />
          </>
        ) : (
          <AppText tone="secondary">
            A file kept here stays on this phone, so you can open it without data. To upload it to your account, use My documents.
          </AppText>
        )}
        {shelfError ? <GlassNotice tone="danger" message={shelfError} /> : null}
      </GlassModal>
    </GlassScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  stack: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tile: { width: 48, height: 48, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 27, height: 31 },
  link: { minHeight: TOUCH_TARGET, justifyContent: 'center' },
  courseRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm },
});
