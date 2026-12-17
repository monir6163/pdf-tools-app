import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { ProgressModal } from '@/components/ProgressModal';
import type { SignPosition } from '@/core/engine/advancedPdf';
import { JobError } from '@/core/jobs/types';
import { SignPdfService } from '@/core/services/advancedServices';
import { inspectPdf } from '@/core/services/inspect';
import type { PickedPdf } from '@/core/services/mergeService';
import type { FileRecord } from '@/core/storage/fileIndex';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

type SignMode = 'type' | 'image';

export default function SignPdfScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { running, progress, run, cancel } = useJobRunner();

  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [mode, setMode] = useState<SignMode>('type');
  const [signText, setSignText] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [pageText, setPageText] = useState('0');
  const [position, setPosition] = useState<SignPosition>('bottom-right');
  const [fileName, setFileName] = useState(() => defaultBaseName('Signed'));

  const loadSelected = async (uri: string, name: string, sizeBytes: number) => {
    setInspecting(true);
    try {
      const info = await inspectPdf(uri, name);
      setPdf({ uri, name, sizeBytes, pageCount: info.pageCount });
      setFileName(`${name.replace(/\.pdf$/i, '')}_signed`);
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
      const a = res.assets[0];
      await loadSelected(a.uri, a.name, a.size ?? 0);
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const pickSignImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1,
    });
    if (!res.canceled && res.assets?.[0]) setImageUri(res.assets[0].uri);
  };

  const canSign = Boolean(pdf && (mode === 'type' ? signText.trim() : imageUri));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pickerRow}>
          <Button
            label={pdf ? t('common.pickAnother') : t('sign.pickPdf')}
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
          <EmptyState icon="pencil-outline" message={t('sign.empty')} />
        ) : (
          <>
            <View style={[styles.fileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="document-text-outline" size={24} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>{pdf.name}</Text>
                <Text style={[styles.fileMeta, { color: colors.textMuted }]}>
                  {t('common.pages', { count: pdf.pageCount ?? 0 })} · {formatBytes(pdf.sizeBytes, i18n.language)}
                </Text>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <ChipGroup<SignMode>
                label={t('sign.typeLabel')}
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'type', label: t('sign.modes.type') },
                  { value: 'image', label: t('sign.modes.image') },
                ]}
              />

              {mode === 'type' ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textMuted }]}>{t('sign.yourName')}</Text>
                  <TextInput
                    value={signText}
                    onChangeText={setSignText}
                    placeholder="e.g. Monirul Islam"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                  />
                </View>
              ) : (
                <View style={styles.field}>
                  <Button
                    label={t('sign.pickImage')}
                    icon="image-outline"
                    variant="secondary"
                    onPress={() => void pickSignImage()}
                  />
                  {imageUri ? (
                    <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="contain" />
                  ) : null}
                </View>
              )}

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>{t('sign.targetPage')}</Text>
                <TextInput
                  value={pageText}
                  onChangeText={setPageText}
                  keyboardType="number-pad"
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                />
              </View>

              <ChipGroup<SignPosition>
                label={t('sign.position')}
                value={position}
                onChange={setPosition}
                options={[
                  { value: 'bottom-left', label: t('sign.positions.left') },
                  { value: 'bottom-center', label: t('sign.positions.center') },
                  { value: 'bottom-right', label: t('sign.positions.right') },
                ]}
              />

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>{t('common.outputName')}</Text>
                <TextInput
                  value={fileName}
                  onChangeText={setFileName}
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                />
              </View>
            </View>

            <Button
              label={t('sign.action')}
              icon="checkmark-done-outline"
              disabled={!canSign}
              onPress={() =>
                void run(SignPdfService, pdf, {
                  page: Number(pageText) || 0,
                  position,
                  text: mode === 'type' ? signText : undefined,
                  imageUri: mode === 'image' ? (imageUri ?? undefined) : undefined,
                  fileName: fileName || defaultBaseName('Signed'),
                })
              }
            />
          </>
        )}
      </ScrollView>
      <MyFilesPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(f: FileRecord) => void loadSelected(f.path, f.name, f.sizeBytes)}
      />
      <ProgressModal visible={running} progress={progress} onCancel={cancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  pickerRow: { flexDirection: 'row', gap: spacing.sm },
  fileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1 },
  fileName: { fontSize: 15, fontWeight: '600' },
  fileMeta: { fontSize: 12 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md },
  field: { gap: spacing.xs },
  label: { fontSize: 13, fontWeight: '600' },
  input: { minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: spacing.md, fontSize: 15 },
  preview: { width: '100%', height: 80, borderRadius: radius.sm, backgroundColor: '#fff', marginTop: spacing.xs },
});
