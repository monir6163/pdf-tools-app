import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ProgressModal } from '@/components/ProgressModal';
import { HtmlToPdfService } from '@/core/services/printPdfService';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

const SAMPLE_HTML = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><style>body{font-family:sans-serif;padding:24px;}</style></head>
<body>
  <h1>Hello PDF</h1>
  <p>Paste any HTML here or import an .html file.</p>
</body>
</html>`;

export default function HtmlToPdfScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { running, progress, run, cancel } = useJobRunner();

  const [html, setHtml] = useState(SAMPLE_HTML);
  const [fileName, setFileName] = useState(() => defaultBaseName('Webpage'));

  const importHtml = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['text/html', 'text/plain'],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setHtml(await new File(asset.uri).text());
      setFileName(asset.name.replace(/\.[^.]+$/, ''));
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button
          label={t('htmlToPdf.import')}
          icon="code-slash-outline"
          variant="secondary"
          onPress={() => void importHtml()}
        />

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t('htmlToPdf.code')}</Text>
            <TextInput
              value={html}
              onChangeText={setHtml}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              textAlignVertical="top"
              style={[
                styles.textarea,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t('common.outputName')}</Text>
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
          label={t('htmlToPdf.create')}
          icon="document-outline"
          disabled={!html.trim()}
          onPress={() =>
            void run(HtmlToPdfService, html, { fileName: fileName || defaultBaseName('Webpage') })
          }
        />
      </ScrollView>
      <ProgressModal visible={running} progress={progress} onCancel={cancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  card: {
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
  textarea: {
    minHeight: 220,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    fontSize: 13,
    fontFamily: 'monospace',
  },
});
