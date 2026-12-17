import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { ProgressModal } from '@/components/ProgressModal';
import { JobError } from '@/core/jobs/types';
import {
  EditPdfService,
  type EditedPageSpec,
  type PageNumberPosition,
  type TextOverlayPosition,
} from '@/core/services/editPdfService';
import { inspectPdf } from '@/core/services/inspect';
import type { PickedPdf } from '@/core/services/mergeService';
import type { FileRecord } from '@/core/storage/fileIndex';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

type EditMode = 'all' | 'remove' | 'organize' | 'rotate' | 'pageNumbers' | 'watermark';

const MODE_TITLE_KEY: Record<EditMode, string> = {
  all: 'tools.edit.title',
  remove: 'tools.removePages.title',
  organize: 'tools.organize.title',
  rotate: 'tools.rotate.title',
  pageNumbers: 'tools.pageNumbers.title',
  watermark: 'tools.watermark.title',
};

const MODE_SUFFIX: Record<EditMode, string> = {
  all: 'edited',
  remove: 'removed',
  organize: 'organized',
  rotate: 'rotated',
  pageNumbers: 'numbered',
  watermark: 'watermarked',
};

export default function EditPdfScreen() {
  const { mode: rawMode } = useLocalSearchParams<{ mode?: string }>();
  const mode: EditMode =
    rawMode && rawMode in MODE_TITLE_KEY ? (rawMode as EditMode) : 'all';

  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { running, progress, run, cancel } = useJobRunner();

  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [pages, setPages] = useState<EditedPageSpec[]>([]);
  const [inspecting, setInspecting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [watermark, setWatermark] = useState('');
  const [pageNumbers, setPageNumbers] = useState<PageNumberPosition>(
    mode === 'pageNumbers' ? 'bottom-center' : 'none',
  );
  const [overlayText, setOverlayText] = useState('');
  const [overlayPageText, setOverlayPageText] = useState('1');
  const [overlayPos, setOverlayPos] = useState<TextOverlayPosition>('top');
  const [whiteout, setWhiteout] = useState(true);
  const [fileName, setFileName] = useState(() => defaultBaseName(MODE_SUFFIX[mode]));

  const showPages = mode === 'all' || mode === 'remove' || mode === 'organize' || mode === 'rotate';
  const allowReorder = mode === 'all' || mode === 'organize';
  const allowRotate = mode === 'all' || mode === 'organize' || mode === 'rotate';
  const allowDelete = mode === 'all' || mode === 'organize' || mode === 'remove';
  const showWatermark = mode === 'all' || mode === 'watermark';
  const showPageNumbers = mode === 'all' || mode === 'pageNumbers';
  const showTextOverlay = mode === 'all';

  const loadSelected = async (uri: string, name: string, sizeBytes: number) => {
    setInspecting(true);
    try {
      const info = await inspectPdf(uri, name);
      setPdf({ uri, name, sizeBytes, pageCount: info.pageCount });
      setPages(Array.from({ length: info.pageCount }, (_, i) => ({ index: i, rotationDelta: 0 })));
      setFileName(`${name.replace(/\.pdf$/i, '')}_${MODE_SUFFIX[mode]}`);
    } catch (e) {
      const err = e instanceof JobError ? e : new JobError('corrupt', undefined, name);
      Alert.alert(t('errors.title'), t(`errors.${err.code}`, { name: err.fileName ?? name }));
    } finally {
      setInspecting(false);
    }
  };

  const pickPdf = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      await loadSelected(asset.uri, asset.name, asset.size ?? 0);
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const pickFromMyFiles = (file: FileRecord) => {
    void loadSelected(file.path, file.name, file.sizeBytes);
  };

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    [next[idx], next[target]] = [next[target], next[idx]];
    setPages(next);
    void Haptics.selectionAsync();
  };

  const rotate = (idx: number) => {
    setPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, rotationDelta: (p.rotationDelta + 90) % 360 } : p)),
    );
  };

  const rotateAll = () => {
    setPages((prev) => prev.map((p) => ({ ...p, rotationDelta: (p.rotationDelta + 90) % 360 })));
    void Haptics.selectionAsync();
  };

  const remove = (idx: number) => {
    if (pages.length <= 1) {
      Alert.alert(t(MODE_TITLE_KEY[mode]), t('edit.cantDeleteLast'));
      return;
    }
    setPages((prev) => prev.filter((_, i) => i !== idx));
  };

  const canSave =
    Boolean(pdf && pages.length > 0) &&
    (mode !== 'watermark' || watermark.trim().length > 0) &&
    (mode !== 'pageNumbers' || pageNumbers !== 'none');

  const handleSave = () => {
    if (!pdf || pages.length === 0) return;
    const targetPage = Math.max(0, Math.min(pages.length, Number(overlayPageText) || 0));

    void run(EditPdfService, pdf, {
      pages,
      watermark: showWatermark && watermark.trim() ? watermark.trim() : undefined,
      pageNumbers: showPageNumbers ? pageNumbers : 'none',
      textOverlay:
        showTextOverlay && overlayText.trim()
          ? {
              page: targetPage,
              text: overlayText.trim(),
              position: overlayPos,
              whiteout,
            }
          : undefined,
      fileName: fileName || defaultBaseName(MODE_SUFFIX[mode]),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: t(MODE_TITLE_KEY[mode]) }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pickerRow}>
          <Button
            label={pdf ? t('common.pickAnother') : t('edit.pickPdf')}
            icon="document-outline"
            variant={pdf ? 'secondary' : 'primary'}
            loading={inspecting}
            onPress={() => void pickPdf()}
            style={{ flex: 1 }}
          />
          <Button
            label={t('common.fromMyFiles')}
            icon="folder-outline"
            variant="secondary"
            onPress={() => setPickerOpen(true)}
            style={{ flex: 1 }}
          />
        </View>

        {!pdf ? (
          <EmptyState icon="create-outline" message={t('edit.empty')} />
        ) : (
          <>
            <View
              style={[
                styles.fileCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="document-text-outline" size={24} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
                  {pdf.name}
                </Text>
                <Text style={[styles.fileMeta, { color: colors.textMuted }]}>
                  {t('common.pages', { count: pages.length })} ·{' '}
                  {formatBytes(pdf.sizeBytes, i18n.language)}
                </Text>
              </View>
            </View>

            {showPages ? (
              <View
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.sectionRow}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    {t('edit.pagesTitle', { count: pages.length })}
                  </Text>
                  {allowRotate ? (
                    <Button
                      label={t('edit.rotateAll')}
                      icon="refresh-outline"
                      variant="secondary"
                      onPress={rotateAll}
                    />
                  ) : null}
                </View>
                <View style={styles.pageList}>
                  {pages.map((p, idx) => (
                    <View
                      key={`${p.index}-${idx}`}
                      style={[
                        styles.pageRow,
                        { backgroundColor: colors.background, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.pageLabel, { color: colors.text }]}>
                        {t('edit.pageLabel', { num: p.index + 1 })}
                        {p.rotationDelta ? ` (+${p.rotationDelta}°)` : ''}
                      </Text>
                      <View style={styles.controls}>
                        {allowReorder ? (
                          <>
                            <Pressable
                              onPress={() => move(idx, -1)}
                              disabled={idx === 0}
                              accessibilityLabel={t('common.moveUp')}
                              style={[styles.iconBtn, idx === 0 && styles.disabled]}
                            >
                              <Ionicons name="arrow-up" size={18} color={colors.text} />
                            </Pressable>
                            <Pressable
                              onPress={() => move(idx, 1)}
                              disabled={idx === pages.length - 1}
                              accessibilityLabel={t('common.moveDown')}
                              style={[styles.iconBtn, idx === pages.length - 1 && styles.disabled]}
                            >
                              <Ionicons name="arrow-down" size={18} color={colors.text} />
                            </Pressable>
                          </>
                        ) : null}
                        {allowRotate ? (
                          <Pressable
                            onPress={() => rotate(idx)}
                            accessibilityLabel={t('common.rotate')}
                            style={styles.iconBtn}
                          >
                            <Ionicons name="refresh" size={18} color={colors.text} />
                          </Pressable>
                        ) : null}
                        {allowDelete ? (
                          <Pressable
                            onPress={() => remove(idx)}
                            accessibilityLabel={t('common.remove')}
                            style={styles.iconBtn}
                          >
                            <Ionicons name="trash-outline" size={18} color={colors.danger} />
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {showWatermark || showPageNumbers ? (
              <View
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                {showWatermark ? (
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>
                      {t('edit.watermark')}
                    </Text>
                    <TextInput
                      value={watermark}
                      onChangeText={setWatermark}
                      placeholder={t('edit.watermarkPlaceholder')}
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                          color: colors.text,
                        },
                      ]}
                    />
                  </View>
                ) : null}

                {showPageNumbers ? (
                  <ChipGroup<PageNumberPosition>
                    label={t('edit.pageNumbers')}
                    value={pageNumbers}
                    onChange={setPageNumbers}
                    options={
                      mode === 'pageNumbers'
                        ? [
                            { value: 'bottom-center', label: t('edit.pageNumberOpts.center') },
                            { value: 'bottom-right', label: t('edit.pageNumberOpts.right') },
                          ]
                        : [
                            { value: 'none', label: t('edit.pageNumberOpts.none') },
                            { value: 'bottom-center', label: t('edit.pageNumberOpts.center') },
                            { value: 'bottom-right', label: t('edit.pageNumberOpts.right') },
                          ]
                    }
                  />
                ) : null}
              </View>
            ) : null}

            <View
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              {showTextOverlay ? (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>
                      {t('edit.addText')}
                    </Text>
                    <TextInput
                      value={overlayText}
                      onChangeText={setOverlayText}
                      placeholder={t('edit.textPlaceholder')}
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.border,
                          color: colors.text,
                        },
                      ]}
                    />
                  </View>

                  {overlayText.trim().length > 0 ? (
                    <>
                      <View style={styles.field}>
                        <Text style={[styles.label, { color: colors.textMuted }]}>
                          {t('edit.targetPage')}
                        </Text>
                        <TextInput
                          value={overlayPageText}
                          onChangeText={setOverlayPageText}
                          keyboardType="number-pad"
                          style={[
                            styles.input,
                            {
                              backgroundColor: colors.background,
                              borderColor: colors.border,
                              color: colors.text,
                            },
                          ]}
                        />
                      </View>

                      <ChipGroup<TextOverlayPosition>
                        label={t('edit.position')}
                        value={overlayPos}
                        onChange={setOverlayPos}
                        options={[
                          { value: 'top', label: t('edit.positions.top') },
                          { value: 'middle', label: t('edit.positions.middle') },
                          { value: 'bottom', label: t('edit.positions.bottom') },
                        ]}
                      />

                      <View style={styles.switchRow}>
                        <Text style={[styles.switchLabel, { color: colors.text }]}>
                          {t('edit.whiteout')}
                        </Text>
                        <Switch value={whiteout} onValueChange={setWhiteout} />
                      </View>
                    </>
                  ) : null}
                </>
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>
                  {t('common.outputName')}
                </Text>
                <TextInput
                  value={fileName}
                  onChangeText={setFileName}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>
            </View>

            <Button
              label={t('edit.save')}
              icon="save-outline"
              disabled={!canSave}
              onPress={handleSave}
            />
          </>
        )}
      </ScrollView>

      <MyFilesPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={pickFromMyFiles}
      />
      <ProgressModal visible={running} progress={progress} onCancel={cancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  pickerRow: { flexDirection: 'row', gap: spacing.sm },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  fileName: { fontSize: 15, fontWeight: '600' },
  fileMeta: { fontSize: 12 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  pageList: { gap: spacing.xs },
  pageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  pageLabel: { flex: 1, fontSize: 14, fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: MIN_TOUCH - 4,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.3 },
  field: { gap: spacing.xs },
  label: { fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchLabel: { flex: 1, fontSize: 14 },
});
