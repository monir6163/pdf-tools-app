import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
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
import { checkMax } from '@/core/limits';
import { inspectPdf } from '@/core/services/inspect';
import type { PickedPdf } from '@/core/services/mergeService';
import { SplitService } from '@/core/services/splitService';
import type { FileRecord } from '@/core/storage/fileIndex';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { chunkPages, parseRanges } from '@/lib/rangeParser';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

type SplitMode = 'range' | 'everyN' | 'select' | 'single';

export default function SplitScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const plan = useSettings((s) => s.plan);
  const { running, progress, run, cancel } = useJobRunner();

  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mode, setMode] = useState<SplitMode>('range');
  const [rangeText, setRangeText] = useState('1');
  const [everyNText, setEveryNText] = useState('2');
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [fileName, setFileName] = useState(() => defaultBaseName('Split'));

  const pageCount = pdf?.pageCount ?? 0;

  const loadSelected = async (uri: string, name: string, sizeBytes: number) => {
    const sizeCheck = checkMax(plan, 'splitMaxFileBytes', sizeBytes);
    if (!sizeCheck.ok) {
      Alert.alert(
        t('limits.title'),
        `${t('limits.splitMaxFileBytes', { max: formatBytes(sizeCheck.max, i18n.language) })} ${t('limits.upgrade')}`,
      );
      return;
    }

    setInspecting(true);
    try {
      const info = await inspectPdf(uri, name);
      setPdf({ uri, name, sizeBytes, pageCount: info.pageCount });
      setRangeText(info.pageCount > 1 ? `1-${Math.min(3, info.pageCount)}` : '1');
      setSelectedPages(new Set());
      setFileName(name.replace(/\.pdf$/i, '') + '_split');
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

  const togglePage = (idx: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const validation = useMemo<{ groups: number[][] | null; error: string | null }>(() => {
    if (!pdf || pageCount <= 0) return { groups: null, error: null };

    if (mode === 'range') {
      const parsed = parseRanges(rangeText, pageCount);
      if (!parsed.ok) {
        return {
          groups: null,
          error: t(`split.errors.${parsed.error}`, {
            token: parsed.token ?? '',
            max: pageCount,
          }),
        };
      }
      return { groups: [parsed.pages], error: null };
    }

    if (mode === 'everyN') {
      const n = Number(everyNText.trim());
      if (!Number.isInteger(n) || n < 1 || n > pageCount) {
        return { groups: null, error: t('split.errors.everyN', { max: pageCount }) };
      }
      return { groups: chunkPages(pageCount, n), error: null };
    }

    if (mode === 'select') {
      const list = [...selectedPages].sort((a, b) => a - b);
      if (list.length === 0) return { groups: null, error: t('split.errors.empty') };
      return { groups: [list], error: null };
    }

    // single pages
    return { groups: chunkPages(pageCount, 1), error: null };
  }, [pdf, pageCount, mode, rangeText, everyNText, selectedPages, t]);

  const handleSplit = () => {
    if (!pdf || !validation.groups) return;
    void run(SplitService, pdf, {
      groups: validation.groups,
      fileName: fileName || defaultBaseName('Split'),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pickerRow}>
          <Button
            label={pdf ? t('common.pickAnother') : t('split.pickPdf')}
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
          <EmptyState icon="cut-outline" message={t('split.empty')} />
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
                  {t('common.pages', { count: pageCount })} ·{' '}
                  {formatBytes(pdf.sizeBytes, i18n.language)}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.optionsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <ChipGroup<SplitMode>
                label={t('split.mode')}
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'range', label: t('split.modes.range') },
                  { value: 'everyN', label: t('split.modes.everyN') },
                  { value: 'select', label: t('split.modes.select') },
                  { value: 'single', label: t('split.modes.single') },
                ]}
              />

              {mode === 'range' ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    {t('split.rangeLabel')}
                  </Text>
                  <TextInput
                    value={rangeText}
                    onChangeText={setRangeText}
                    placeholder="1-3, 7, 10-12"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.background,
                        borderColor: validation.error ? colors.danger : colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                </View>
              ) : null}

              {mode === 'everyN' ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>
                    {t('split.everyNLabel')}
                  </Text>
                  <TextInput
                    value={everyNText}
                    onChangeText={setEveryNText}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.background,
                        borderColor: validation.error ? colors.danger : colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                </View>
              ) : null}

              {mode === 'select' ? (
                <View style={styles.field}>
                  <View style={styles.selectHeader}>
                    <Text style={[styles.label, { color: colors.textMuted }]}>
                      {t('split.selectedCount', { count: selectedPages.size })}
                    </Text>
                    <View style={styles.selectActions}>
                      <Pressable
                        onPress={() =>
                          setSelectedPages(new Set(Array.from({ length: pageCount }, (_, i) => i)))
                        }
                        hitSlop={8}
                      >
                        <Text style={[styles.link, { color: colors.primary }]}>
                          {t('split.selectAll')}
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => setSelectedPages(new Set())} hitSlop={8}>
                        <Text style={[styles.link, { color: colors.textMuted }]}>
                          {t('split.clear')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                  <View style={styles.pageGrid}>
                    {Array.from({ length: pageCount }, (_, i) => {
                      const active = selectedPages.has(i);
                      return (
                        <Pressable
                          key={i}
                          onPress={() => togglePage(i)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: active }}
                          style={[
                            styles.pageCell,
                            {
                              backgroundColor: active ? colors.primary : colors.surfaceAlt,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.pageCellText,
                              { color: active ? colors.primaryText : colors.text },
                            ]}
                          >
                            {i + 1}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {validation.error ? (
                <Text style={[styles.errorText, { color: colors.danger }]}>{validation.error}</Text>
              ) : validation.groups ? (
                <Text style={[styles.previewText, { color: colors.success }]}>
                  {t('split.willCreate', { count: validation.groups.length })}
                </Text>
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
              label={t('split.split')}
              icon="cut-outline"
              disabled={!validation.groups}
              onPress={handleSplit}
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
  optionsCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  field: { gap: spacing.xs },
  label: { fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  selectHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  selectActions: { flexDirection: 'row', gap: spacing.md },
  link: { fontSize: 13, fontWeight: '600' },
  pageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  pageCell: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageCellText: { fontSize: 14, fontWeight: '600' },
  errorText: { fontSize: 13, fontWeight: '500' },
  previewText: { fontSize: 13, fontWeight: '600' },
});
