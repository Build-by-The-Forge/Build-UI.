import Ionicons from '@expo/vector-icons/Ionicons';
import { randomUUID } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorFromTransport } from '@/api/errors';
import type { StudentDocument } from '@/api/types';
import { documentsApi } from '@/features/documents';
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES, withExtension, type PickedFile } from '@/features/documents/api';
import { LightPage, Steps } from '@/features/documents/LightPage';
import { stageOf, uploadProblem } from '@/features/documents/status';
import { useDocuments } from '@/features/documents/useDocuments';
import { useGlassTheme } from '@/theme/glass/GlassThemeProvider';
import { radius, space } from '@/theme/glass/tokens';
import {
  AppText,
  GlassButton,
  GlassCard,
  GlassHeader,
  GlassIconButton,
  GlassModal,
  GlassNotice,
  GlassScreen,
  GlassScroll,
  Rise,
} from '@/ui/glass';
import { LoadBoundary } from '@/ui/states';

type Upload =
  | { phase: 'idle' }
  | { phase: 'sending'; name: string; fraction: number }
  | { phase: 'failed'; message: string; retry: boolean };

const IDLE: Upload = { phase: 'idle' };
const KINDS: Record<StudentDocument['mime_type'], string> = { 'application/pdf': 'PDF', 'image/png': 'PNG', 'image/jpeg': 'JPEG' };

function sizeOf(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentsScreen() {
  const router = useRouter();
  const list = useCallback(() => documentsApi().list(), []);
  const { status, items, error, reload } = useDocuments(list);
  const [open, setOpen] = useState(false);
  const [upload, setUpload] = useState<Upload>(IDLE);
  // One file and its key, kept so that a retry can't store it twice.
  const job = useRef<{ file: PickedFile; key: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const picking = useRef(false);

  useEffect(() => () => abort.current?.abort(), []);

  const add = () => {
    setUpload(IDLE);
    setOpen(true);
  };

  const send = async () => {
    const current = job.current;
    if (!current) return;
    const controller = new AbortController();
    abort.current = controller;
    setUpload({ phase: 'sending', name: current.file.name, fraction: 0 });
    try {
      await documentsApi().upload(current.file, {
        key: current.key,
        signal: controller.signal,
        onProgress: (fraction) => {
          if (!controller.signal.aborted) setUpload((u) => (u.phase === 'sending' ? { ...u, fraction } : u));
        },
      });
      if (controller.signal.aborted) return;
      job.current = null;
      setUpload(IDLE);
      setOpen(false);
      reload();
    } catch (e) {
      if (controller.signal.aborted) return;
      setUpload({ phase: 'failed', ...uploadProblem(errorFromTransport(e, null)) });
    }
  };

  const choose = async () => {
    if (picking.current) return;
    picking.current = true;
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: ACCEPTED_TYPES, copyToCacheDirectory: true });
      const asset = picked.canceled ? undefined : picked.assets?.[0];
      if (!asset) return;
      if (asset.size && asset.size > MAX_UPLOAD_BYTES) {
        setUpload({ phase: 'failed', message: 'That file is too large. The limit is 25 MB.', retry: false });
        return;
      }
      job.current = { file: { uri: asset.uri, name: withExtension(asset.name, asset.mimeType) }, key: randomUUID() };
      await send();
    } catch {
      setUpload({ phase: 'failed', message: "That file couldn't be opened. Choose it again.", retry: false });
    } finally {
      picking.current = false;
    }
  };

  const cancel = () => {
    abort.current?.abort();
    setUpload(IDLE);
    setOpen(false);
    reload(); // it may have arrived just before the cancel
  };

  const addButton = <GlassButton label="Add a document" icon="add" onPress={add} />;
  const percent = upload.phase === 'sending' ? Math.round(upload.fraction * 100) : 0;

  return (
    <GlassScreen
      header={
        <GlassHeader
          title="My documents"
          left={<GlassIconButton icon="arrow-back" accessibilityLabel="Back" variant="plain" onPress={() => router.back()} />}
        />
      }
      footer={items.length > 0 ? <View style={styles.footer}>{addButton}</View> : undefined}
    >
      <GlassScroll>
        <AppText tone="secondary">Notes and handouts only you can see.</AppText>
        <LoadBoundary
          status={status}
          error={error}
          onRetry={reload}
          what="your documents"
          loadingLabel="Loading your documents"
          isEmpty={items.length === 0}
          empty={{
            title: 'Add your first document',
            message: 'Lecture notes, slides or a handout. PDF, PNG or JPEG.',
            icon: 'document-text-outline',
            action: addButton,
          }}
        >
          <View style={styles.list}>
            {items.map((document, index) => (
              <Rise key={document.id} index={index}>
                <DocumentCard document={document} />
              </Rise>
            ))}
          </View>
        </LoadBoundary>
      </GlassScroll>

      <GlassModal
        visible={open}
        title="Add a document"
        dismissible={upload.phase !== 'sending'}
        onClose={() => setOpen(false)}
        actions={
          upload.phase === 'sending' ? (
            <GlassButton label="Cancel upload" variant="ghost" onPress={cancel} />
          ) : upload.phase === 'failed' && upload.retry ? (
            <>
              <GlassButton label="Try again" icon="refresh" onPress={() => void send()} />
              <GlassButton label="Choose another file" variant="ghost" onPress={() => void choose()} />
            </>
          ) : (
            <>
              <GlassButton label="Choose a file" icon="document-attach-outline" onPress={() => void choose()} />
              <GlassButton label="Not now" variant="ghost" onPress={() => setOpen(false)} />
            </>
          )
        }
      >
        {upload.phase === 'sending' ? (
          <Progress name={upload.name} percent={percent} />
        ) : upload.phase === 'failed' ? (
          <GlassNotice tone="danger" title="That didn't upload" message={upload.message} />
        ) : (
          <AppText tone="secondary">
            Private to you. Every file is checked for safety before it is read. PDF, PNG or JPEG, up to 25 MB.
          </AppText>
        )}
      </GlassModal>
    </GlassScreen>
  );
}

function Progress({ name, percent }: { name: string; percent: number }) {
  const { colors } = useGlassTheme();
  return (
    <View style={styles.progress}>
      <AppText variant="label" numberOfLines={1}>
        {name}
      </AppText>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Uploading"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={[styles.track, { backgroundColor: colors.accent.tint }]}
      >
        <View style={[styles.bar, { width: `${percent}%`, backgroundColor: colors.accent.gradient[0] }]} />
      </View>
      <AppText variant="caption" tone="secondary">
        {percent}% uploaded
      </AppText>
    </View>
  );
}

function DocumentCard({ document }: { document: StudentDocument }) {
  const { colors } = useGlassTheme();
  const stage = stageOf(document.ingestion);
  const added = new Date(document.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return (
    <GlassCard padding={space.lg}>
      <View style={styles.card}>
        <View style={styles.row}>
          <LightPage stage={stage} />
          <View style={styles.copy}>
            <AppText variant="bodyStrong" numberOfLines={2}>
              {document.title}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {KINDS[document.mime_type]} · {sizeOf(document.size_bytes)} · {added}
            </AppText>
            {stage.state === 'ready' ? (
              <View style={[styles.chip, { backgroundColor: colors.status.successTint }]}>
                <Ionicons name="checkmark-circle" size={14} color={colors.text.success} />
                <AppText variant="caption" tone="success">
                  {stage.label}
                </AppText>
              </View>
            ) : (
              <AppText variant="label" tone={stage.state === 'failed' ? 'danger' : 'accent'}>
                {stage.label}
              </AppText>
            )}
            {stage.detail ? (
              <AppText variant="caption" tone="secondary">
                {stage.detail}
              </AppText>
            ) : null}
          </View>
        </View>
        {stage.state === 'working' ? <Steps stage={stage} /> : null}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xxl },
  list: { gap: space.md },
  card: { gap: space.md },
  row: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  copy: { flex: 1, minWidth: 0, gap: space.xxs },
  chip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, paddingVertical: space.xxs, borderRadius: radius.pill },
  progress: { gap: space.sm },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4 },
});
