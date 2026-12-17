import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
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
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { ProgressModal } from '@/components/ProgressModal';
import { JobError } from '@/core/jobs/types';
import { checkMax } from '@/core/limits';
import { inspectPdf } from '@/core/services/inspect';
import { MergeService, type PickedPdf } from '@/core/services/mergeService';
import type { FileRecord } from '@/core/storage/fileIndex';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

export default function MergeScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const plan = useSettings((s) => s.plan);
  const { running, progress, run, cancel } = useJobRunner();

  const [pdfs, setPdfs] = useState<PickedPdf[]>([]);
  const [inspecting, setInspecting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [fileName, setFileName] = useState(() => defaultBaseName('Merged'));

  const totalBytes = pdfs.reduce((sum, f) => sum + f.sizeBytes, 0);

  const addAssets = async (items: { uri: string; name: string; sizeBytes: number }[]) => {
    const countCheck = checkMax(plan, 'mergeMaxFiles', pdfs.length + items.length);
    if (!countCheck.ok) {
      Alert.alert(
        t('limits.title'),
        `${t('limits.mergeMaxFiles', { max: countCheck.max })} ${t('limits.upgrade')}`,
      );
      return;
    }

    const incomingBytes = items.reduce((sum, a) => sum + a.sizeBytes, 0);
    const sizeCheck = checkMax(plan, 'mergeMaxTotalBytes', totalBytes + incomingBytes);
    if (!sizeCheck.ok) {
      Alert.alert(
        t('limits.title'),
        `${t('limits.mergeMaxTotalBytes', { max: formatBytes(sizeCheck.max, i18n.language) })} ${t('limits.upgrade')}`,
      );
      return;
    }

    setInspecting(true);
    const valid: PickedPdf[] = [];
    const errors: string[] = [];

    for (const asset of items) {
      try {
        const info = await inspectPdf(asset.uri, asset.name);
        valid.push({
          uri: asset.uri,
          name: asset.name,
          sizeBytes: asset.sizeBytes,
          pageCount: info.pageCount,
        });
      } catch (e) {
        const err = e instanceof JobError ? e : new JobError('corrupt', undefined, asset.name);
        errors.push(t(`errors.${err.code}`, { name: err.fileName ?? asset.name }));
      }
    }
    setInspecting(false);

    if (valid.length > 0) setPdfs((prev) => [...prev, ...valid]);
    if (errors.length > 0) {
      Alert.alert(t('errors.title'), errors.join('\n'));
    }
  };

  const pickPdfs = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      await addAssets(
        res.assets.map((a) => ({ uri: a.uri, name: a.name, sizeBytes: a.size ?? 0 })),
      );
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const pickFromMyFiles = (file: FileRecord) => {
    void addAssets([{ uri: file.path, name: file.name, sizeBytes: file.sizeBytes }]);
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= pdfs.length) return;
    const next = [...pdfs];
    [next[index], next[target]] = [next[target], next[index]];
    setPdfs(next);
    void Haptics.selectionAsync();
  };

  const remove = (index: number) => {
    setPdfs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMerge = () => {
    if (pdfs.length < 2) {
      Alert.alert(t('tools.merge.title'), t('merge.needTwo'));
      return;
    }
    void run(MergeService, pdfs, { fileName: fileName || defaultBaseName('Merged') });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pickerRow}>
          <Button
            label={t('merge.addPdfs')}
            icon="add-circle-outline"
            loading={inspecting}
            onPress={() => void pickPdfs()}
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

        {pdfs.length === 0 ? (
          <EmptyState icon="git-merge-outline" message={t('merge.empty')} />
        ) : (
          <>
            <View style={styles.list}>
              {pdfs.map((pdf, idx) => (
                <View
                  key={`${pdf.uri}-${idx}`}
                  style={[
                    styles.item,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>
                    <Ionicons name="document-text-outline" size={20} color={colors.primary} />
                  </View>
                  <View style={styles.info}>
                    <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                      {pdf.name}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {[
                        pdf.pageCount ? t('common.pages', { count: pdf.pageCount }) : null,
                        formatBytes(pdf.sizeBytes, i18n.language),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <View style={styles.controls}>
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
                      disabled={idx === pdfs.length - 1}
                      accessibilityLabel={t('common.moveDown')}
                      style={[styles.iconBtn, idx === pdfs.length - 1 && styles.disabled]}
                    >
                      <Ionicons name="arrow-down" size={18} color={colors.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => remove(idx)}
                      accessibilityLabel={t('common.remove')}
                      style={styles.iconBtn}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>

            <Text style={[styles.summary, { color: colors.textMuted }]}>
              {t('common.files', { count: pdfs.length })} ·{' '}
              {t('merge.totalSize', { size: formatBytes(totalBytes, i18n.language) })}
            </Text>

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
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            <Button
              label={t('merge.merge')}
              icon="git-merge-outline"
              disabled={pdfs.length < 2}
              onPress={handleMerge}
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
  list: { gap: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 14, fontWeight: '600' },
  meta: { fontSize: 12 },
  controls: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: MIN_TOUCH - 4,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.3 },
  summary: { fontSize: 13, fontWeight: '600' },
  field: { gap: spacing.xs },
  label: { fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
});
