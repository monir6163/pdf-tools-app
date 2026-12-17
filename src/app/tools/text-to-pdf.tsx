import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { ProgressModal } from '@/components/ProgressModal';
import {
  TextToPdfService,
  type FontSizeOption,
  type TextAlign,
} from '@/core/services/printPdfService';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

export default function TextToPdfScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { running, progress, run, cancel } = useJobRunner();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [fontSize, setFontSize] = useState<FontSizeOption>('medium');
  const [align, setAlign] = useState<TextAlign>('left');
  const [rtl, setRtl] = useState(false);
  const [fileName, setFileName] = useState(() => defaultBaseName('Document'));

  const importTxt = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'text/markdown', 'text/*'],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const decoded = await new File(asset.uri).text();
      setBody(decoded);
      if (!title) setTitle(asset.name.replace(/\.[^.]+$/, ''));
      setFileName(asset.name.replace(/\.[^.]+$/, ''));
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const handleCreate = () => {
    if (!title.trim() && !body.trim()) {
      Alert.alert(t('tools.textToPdf.title'), t('textToPdf.emptyError'));
      return;
    }
    void run(
      TextToPdfService,
      { title, body },
      { fontSize, align, rtl, fileName: fileName || defaultBaseName('Document') },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button
          label={t('textToPdf.importTxt')}
          icon="document-text-outline"
          variant="secondary"
          onPress={() => void importTxt()}
        />

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t('textToPdf.docTitle')}</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={t('textToPdf.titlePlaceholder')}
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

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t('textToPdf.body')}</Text>
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder={t('textToPdf.bodyPlaceholder')}
              placeholderTextColor={colors.textMuted}
              multiline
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

          <ChipGroup<FontSizeOption>
            label={t('textToPdf.fontSize')}
            value={fontSize}
            onChange={setFontSize}
            options={[
              { value: 'small', label: t('textToPdf.sizes.small') },
              { value: 'medium', label: t('textToPdf.sizes.medium') },
              { value: 'large', label: t('textToPdf.sizes.large') },
            ]}
          />

          <ChipGroup<TextAlign>
            label={t('textToPdf.align')}
            value={align}
            onChange={setAlign}
            options={[
              { value: 'left', label: t('textToPdf.aligns.left') },
              { value: 'center', label: t('textToPdf.aligns.center') },
              { value: 'right', label: t('textToPdf.aligns.right') },
              { value: 'justify', label: t('textToPdf.aligns.justify') },
            ]}
          />

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>{t('textToPdf.rtl')}</Text>
            <Switch value={rtl} onValueChange={setRtl} />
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
          label={t('textToPdf.create')}
          icon="document-outline"
          disabled={!title.trim() && !body.trim()}
          onPress={handleCreate}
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
    minHeight: 180,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    fontSize: 15,
    lineHeight: 22,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchLabel: { flex: 1, fontSize: 14 },
});
