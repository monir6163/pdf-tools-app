import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { ServerBanner } from '@/components/ServerBanner';
import { callBinaryTool } from '@/core/api/client';
import { useFileIndex, type FileRecord } from '@/core/storage/fileIndex';
import { defaultBaseName, sanitizeFileName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

type CloudToolKey = 'officeToPdf' | 'pdfToWord' | 'pdfToExcel' | 'pdfToPptx' | 'pdfToPdfa' | 'ocr';

const TOOL_CONFIG: Record<
  CloudToolKey,
  {
    title: string;
    endpoint: string;
    accept: string | string[];
    outExt: string;
    isPdfInput: boolean;
  }
> = {
  officeToPdf: {
    title: 'Office to PDF',
    endpoint: '/api/v1/convert/office-to-pdf',
    accept: '*/*',
    outExt: 'pdf',
    isPdfInput: false,
  },
  pdfToWord: {
    title: 'PDF to Word',
    endpoint: '/api/v1/convert/pdf-to-word',
    accept: 'application/pdf',
    outExt: 'docx',
    isPdfInput: true,
  },
  pdfToExcel: {
    title: 'PDF to Excel',
    endpoint: '/api/v1/convert/pdf-to-excel',
    accept: 'application/pdf',
    outExt: 'xlsx',
    isPdfInput: true,
  },
  pdfToPptx: {
    title: 'PDF to PowerPoint',
    endpoint: '/api/v1/convert/pdf-to-pptx',
    accept: 'application/pdf',
    outExt: 'pptx',
    isPdfInput: true,
  },
  pdfToPdfa: {
    title: 'PDF to PDF/A',
    endpoint: '/api/v1/convert/pdf-to-pdfa',
    accept: 'application/pdf',
    outExt: 'pdf',
    isPdfInput: true,
  },
  ocr: {
    title: 'OCR PDF',
    endpoint: '/api/v1/ocr',
    accept: 'application/pdf',
    outExt: 'pdf',
    isPdfInput: true,
  },
};

export default function CloudConvertScreen() {
  const { tool: rawTool, label } = useLocalSearchParams<{ tool?: string; label?: string }>();
  const toolKey: CloudToolKey =
    rawTool && rawTool in TOOL_CONFIG ? (rawTool as CloudToolKey) : 'pdfToWord';
  const cfg = TOOL_CONFIG[toolKey];

  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const addFiles = useFileIndex((s) => s.add);
  const incrementCompletedTasks = useSettings((s) => s.incrementCompletedTasks);

  const [file, setFile] = useState<{ uri: string; name: string; sizeBytes: number; mimeType: string } | null>(null);
  const [ocrLang, setOcrLang] = useState<'eng' | 'ben' | 'eng+ben'>('eng+ben');
  const [fileName, setFileName] = useState(() => defaultBaseName('Converted'));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const screenTitle = label || cfg.title;

  const pickFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: cfg.accept,
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      setFile({
        uri: a.uri,
        name: a.name,
        sizeBytes: a.size ?? 0,
        mimeType: a.mimeType ?? 'application/octet-stream',
      });
      setFileName(a.name.replace(/\.[^.]+$/, ''));
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const handleRun = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const out = await callBinaryTool(
        cfg.endpoint,
        { uri: file.uri, name: file.name, mimeType: file.mimeType },
        sanitizeFileName(fileName || defaultBaseName('Converted'), cfg.outExt),
        cfg.outExt === 'pdf' ? 'pdf' : 'doc',
        toolKey === 'ocr' ? { language: ocrLang } : undefined,
      );
      const records = addFiles([out], 'edit');
      incrementCompletedTasks();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (records[0]) router.replace({ pathname: '/result', params: { id: records[0].id } });
    } catch (e) {
      Alert.alert(t('errors.title'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: screenTitle }} />
      <ScrollView contentContainerStyle={styles.content}>
        <ServerBanner />

        <View style={styles.pickerRow}>
          <Button
            label={file ? t('common.pickAnother') : t('cloud.pickFile')}
            icon="document-outline"
            variant={file ? 'secondary' : 'primary'}
            onPress={() => void pickFile()}
            style={{ flex: 1 }}
          />
          {cfg.isPdfInput ? (
            <Button
              label={t('common.fromMyFiles')}
              icon="folder-outline"
              variant="secondary"
              onPress={() => setPickerOpen(true)}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>

        {!file ? (
          <EmptyState icon="cloud-upload-outline" message={t('cloud.convertEmpty', { tool: screenTitle })} />
        ) : (
          <>
            <View style={[styles.fileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="document-text-outline" size={24} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>{file.name}</Text>
                <Text style={[styles.fileMeta, { color: colors.textMuted }]}>
                  {formatBytes(file.sizeBytes, i18n.language)}
                </Text>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {toolKey === 'ocr' ? (
                <ChipGroup<'eng' | 'ben' | 'eng+ben'>
                  label={t('cloud.ocrLang')}
                  value={ocrLang}
                  onChange={setOcrLang}
                  options={[
                    { value: 'eng', label: 'English' },
                    { value: 'ben', label: 'বাংলা' },
                    { value: 'eng+ben', label: 'English + বাংলা' },
                  ]}
                />
              ) : null}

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
              label={screenTitle}
              icon="cloud-upload-outline"
              loading={busy}
              onPress={() => void handleRun()}
            />
          </>
        )}
      </ScrollView>
      <MyFilesPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(f: FileRecord) => {
          setFile({ uri: f.path, name: f.name, sizeBytes: f.sizeBytes, mimeType: 'application/pdf' });
          setFileName(f.name.replace(/\.[^.]+$/, ''));
        }}
      />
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
});
