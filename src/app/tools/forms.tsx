import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { ProgressModal } from '@/components/ProgressModal';
import { inspectFormFields, type FormFieldInfo } from '@/core/engine/advancedPdf';
import { JobError } from '@/core/jobs/types';
import { FillFormService } from '@/core/services/advancedServices';
import type { PickedPdf } from '@/core/services/mergeService';
import { readBytes } from '@/core/services/output';
import type { FileRecord } from '@/core/storage/fileIndex';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

export default function FormsScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { running, progress, run, cancel } = useJobRunner();

  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [fields, setFields] = useState<FormFieldInfo[]>([]);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [flatten, setFlatten] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [fileName, setFileName] = useState(() => defaultBaseName('Filled'));

  const loadSelected = async (uri: string, name: string, sizeBytes: number) => {
    setInspecting(true);
    try {
      const bytes = await readBytes(uri);
      const found = await inspectFormFields(bytes);
      setPdf({ uri, name, sizeBytes });
      setFields(found);
      const initial: Record<string, string | boolean> = {};
      for (const f of found) initial[f.name] = f.value;
      setValues(initial);
      setFileName(`${name.replace(/\.pdf$/i, '')}_filled`);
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

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pickerRow}>
          <Button
            label={pdf ? t('common.pickAnother') : t('forms.pickPdf')}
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
          <EmptyState icon="checkbox-outline" message={t('forms.empty')} />
        ) : (
          <>
            <View style={[styles.fileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="document-text-outline" size={24} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>{pdf.name}</Text>
                <Text style={[styles.fileMeta, { color: colors.textMuted }]}>
                  {formatBytes(pdf.sizeBytes, i18n.language)}
                </Text>
              </View>
            </View>

            {fields.length === 0 ? (
              <EmptyState icon="information-circle-outline" message={t('forms.noFields')} />
            ) : (
              <>
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {fields.map((f) =>
                    f.type === 'checkbox' ? (
                      <View key={f.name} style={styles.switchRow}>
                        <Text style={[styles.switchLabel, { color: colors.text }]}>{f.name}</Text>
                        <Switch
                          value={Boolean(values[f.name])}
                          onValueChange={(v) => setValues((prev) => ({ ...prev, [f.name]: v }))}
                        />
                      </View>
                    ) : (
                      <View key={f.name} style={styles.field}>
                        <Text style={[styles.label, { color: colors.textMuted }]}>{f.name}</Text>
                        <TextInput
                          value={String(values[f.name] ?? '')}
                          onChangeText={(v) => setValues((prev) => ({ ...prev, [f.name]: v }))}
                          style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                        />
                      </View>
                    ),
                  )}

                  <View style={styles.switchRow}>
                    <Text style={[styles.switchLabel, { color: colors.text }]}>{t('forms.flatten')}</Text>
                    <Switch value={flatten} onValueChange={setFlatten} />
                  </View>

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
                  label={t('forms.action')}
                  icon="save-outline"
                  onPress={() =>
                    void run(FillFormService, pdf, {
                      values,
                      flatten,
                      fileName: fileName || defaultBaseName('Filled'),
                    })
                  }
                />
              </>
            )}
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
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  switchLabel: { flex: 1, fontSize: 14 },
});
