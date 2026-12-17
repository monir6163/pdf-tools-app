import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { ProgressModal } from '@/components/ProgressModal';
import { ServerBanner } from '@/components/ServerBanner';
import { callJsonTool } from '@/core/api/client';
import { TextToPdfService } from '@/core/services/printPdfService';
import type { FileRecord } from '@/core/storage/fileIndex';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

type AiMode = 'markdown' | 'summarize' | 'translate';

export default function CloudAiScreen() {
  const { mode: rawMode } = useLocalSearchParams<{ mode?: string }>();
  const mode: AiMode =
    rawMode === 'summarize' || rawMode === 'translate' ? rawMode : 'markdown';

  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { running, progress, run, cancel } = useJobRunner();

  const [file, setFile] = useState<{ uri: string; name: string; sizeBytes: number } | null>(null);
  const [targetLang, setTargetLang] = useState('Bengali');
  const [outputText, setOutputText] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const title =
    mode === 'summarize'
      ? t('cloud.summarizeTitle')
      : mode === 'translate'
        ? t('cloud.translateTitle')
        : t('cloud.markdownTitle');

  const pickPdf = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      setFile({ uri: a.uri, name: a.name, sizeBytes: a.size ?? 0 });
      setOutputText('');
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const handleProcess = async () => {
    if (!file) return;
    setBusy(true);
    try {
      if (mode === 'markdown') {
        const res = await callJsonTool<{ markdown: string }>(
          '/api/v1/intelligence/to-markdown',
          { uri: file.uri, name: file.name, mimeType: 'application/pdf' },
        );
        setOutputText(res.markdown);
      } else if (mode === 'summarize') {
        const res = await callJsonTool<{ summary: string }>(
          '/api/v1/intelligence/summarize',
          { uri: file.uri, name: file.name, mimeType: 'application/pdf' },
        );
        setOutputText(res.summary);
      } else {
        const res = await callJsonTool<{ translated_text: string }>(
          '/api/v1/intelligence/translate',
          { uri: file.uri, name: file.name, mimeType: 'application/pdf' },
          { target_language: targetLang },
        );
        setOutputText(res.translated_text);
      }
    } catch (e) {
      Alert.alert(t('errors.title'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAsPdf = () => {
    if (!outputText.trim()) return;
    void run(
      TextToPdfService,
      { title: file?.name.replace(/\.pdf$/i, '') ?? title, body: outputText },
      {
        fontSize: 'medium',
        align: 'left',
        rtl: targetLang === 'Arabic',
        fileName: `${(file?.name.replace(/\.pdf$/i, '') ?? defaultBaseName())}_${mode}`,
      },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={styles.content}>
        <ServerBanner />

        <View style={styles.pickerRow}>
          <Button
            label={file ? t('common.pickAnother') : t('cloud.pickPdf')}
            icon="document-outline"
            variant={file ? 'secondary' : 'primary'}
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

        {!file ? (
          <EmptyState icon="sparkles-outline" message={t('cloud.aiEmpty', { tool: title })} />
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

            {mode === 'translate' ? (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <ChipGroup<string>
                  label={t('cloud.targetLang')}
                  value={targetLang}
                  onChange={setTargetLang}
                  options={[
                    { value: 'Bengali', label: 'বাংলা' },
                    { value: 'English', label: 'English' },
                    { value: 'Hindi', label: 'हिन्दी' },
                    { value: 'Arabic', label: 'العربية' },
                    { value: 'Spanish', label: 'Español' },
                  ]}
                />
                <TextInput
                  value={targetLang}
                  onChangeText={setTargetLang}
                  placeholder="Or type any language..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                />
              </View>
            ) : null}

            <Button label={title} icon="sparkles-outline" loading={busy} onPress={() => void handleProcess()} />

            {outputText ? (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.output, { color: colors.text }]} selectable>
                  {outputText}
                </Text>
                <View style={styles.pickerRow}>
                  <Button
                    label={t('common.share')}
                    icon="share-outline"
                    variant="secondary"
                    onPress={() => void Share.share({ message: outputText })}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label={t('cloud.saveAsPdf')}
                    icon="document-outline"
                    onPress={handleSaveAsPdf}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <MyFilesPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(f: FileRecord) => {
          setFile({ uri: f.path, name: f.name, sizeBytes: f.sizeBytes });
          setOutputText('');
        }}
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
  input: { minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: spacing.md, fontSize: 15 },
  output: { fontSize: 14, lineHeight: 22 },
});
