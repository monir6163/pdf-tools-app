import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { ProgressModal } from '@/components/ProgressModal';
import { JobError } from '@/core/jobs/types';
import { checkMax } from '@/core/limits';
import { CompressService, type CompressPreset } from '@/core/services/compressService';
import { inspectPdf } from '@/core/services/inspect';
import type { PickedPdf } from '@/core/services/mergeService';
import type { FileRecord } from '@/core/storage/fileIndex';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

export default function CompressScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const plan = useSettings((s) => s.plan);
  const { running, progress, run, cancel } = useJobRunner();

  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [preset, setPreset] = useState<CompressPreset>('medium');
  const [fileName, setFileName] = useState(() => defaultBaseName('Compressed'));

  const loadSelected = async (uri: string, name: string, sizeBytes: number) => {
    const sizeCheck = checkMax(plan, 'compressMaxFileBytes', sizeBytes);
    if (!sizeCheck.ok) {
      Alert.alert(
        t('limits.title'),
        `${t('limits.compressMaxFileBytes', { max: formatBytes(sizeCheck.max, i18n.language) })} ${t('limits.upgrade')}`,
      );
      return;
    }

    setInspecting(true);
    try {
      const info = await inspectPdf(uri, name);
      setPdf({ uri, name, sizeBytes, pageCount: info.pageCount });
      setFileName(`${name.replace(/\.pdf$/i, '')}_compressed`);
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

  const handleCompress = () => {
    if (!pdf) return;
    void run(CompressService, pdf, {
      preset,
      fileName: fileName || defaultBaseName('Compressed'),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pickerRow}>
          <Button
            label={pdf ? t('common.pickAnother') : t('compress.pickPdf')}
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
          <EmptyState icon="contract-outline" message={t('compress.empty')} />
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
                  {[
                    pdf.pageCount ? t('common.pages', { count: pdf.pageCount }) : null,
                    formatBytes(pdf.sizeBytes, i18n.language),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.optionsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <ChipGroup<CompressPreset>
                label={t('compress.preset')}
                value={preset}
                onChange={setPreset}
                options={[
                  { value: 'low', label: t('compress.presets.low') },
                  { value: 'medium', label: t('compress.presets.medium') },
                  { value: 'high', label: t('compress.presets.high') },
                ]}
              />

              <Text style={[styles.note, { color: colors.textMuted }]}>{t('compress.note')}</Text>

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
              label={t('compress.compress')}
              icon="contract-outline"
              onPress={handleCompress}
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
  note: { fontSize: 12, lineHeight: 18 },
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
