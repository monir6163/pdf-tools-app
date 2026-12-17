import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { comparePdfBytes, type PdfCompareReport } from '@/core/engine/advancedPdf';
import { JobError } from '@/core/jobs/types';
import type { PickedPdf } from '@/core/services/mergeService';
import { readBytes } from '@/core/services/output';
import type { FileRecord } from '@/core/storage/fileIndex';
import { formatBytes } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

export default function ComparePdfScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();

  const [pdfA, setPdfA] = useState<PickedPdf | null>(null);
  const [pdfB, setPdfB] = useState<PickedPdf | null>(null);
  const [pickerSlot, setPickerSlot] = useState<'a' | 'b' | null>(null);
  const [comparing, setComparing] = useState(false);
  const [report, setReport] = useState<PdfCompareReport | null>(null);

  const pickDevice = async (slot: 'a' | 'b') => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      const item: PickedPdf = { uri: a.uri, name: a.name, sizeBytes: a.size ?? 0 };
      if (slot === 'a') setPdfA(item);
      else setPdfB(item);
      setReport(null);
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const handleCompare = async () => {
    if (!pdfA || !pdfB) return;
    setComparing(true);
    try {
      const [aBytes, bBytes] = await Promise.all([readBytes(pdfA.uri), readBytes(pdfB.uri)]);
      setReport(await comparePdfBytes(aBytes, bBytes));
    } catch (e) {
      const err = e instanceof JobError ? e : new JobError('corrupt');
      Alert.alert(t('errors.title'), t(`errors.${err.code}`, { name: '' }));
    } finally {
      setComparing(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{t('compare.fileA')}</Text>
          <Text style={[styles.pickedName, { color: colors.text }]} numberOfLines={1}>
            {pdfA ? pdfA.name : '—'}
          </Text>
          <View style={styles.row}>
            <Button label={t('compare.pickDevice')} variant="secondary" onPress={() => void pickDevice('a')} style={{ flex: 1 }} />
            <Button label={t('common.fromMyFiles')} variant="secondary" onPress={() => setPickerSlot('a')} style={{ flex: 1 }} />
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{t('compare.fileB')}</Text>
          <Text style={[styles.pickedName, { color: colors.text }]} numberOfLines={1}>
            {pdfB ? pdfB.name : '—'}
          </Text>
          <View style={styles.row}>
            <Button label={t('compare.pickDevice')} variant="secondary" onPress={() => void pickDevice('b')} style={{ flex: 1 }} />
            <Button label={t('common.fromMyFiles')} variant="secondary" onPress={() => setPickerSlot('b')} style={{ flex: 1 }} />
          </View>
        </View>

        <Button
          label={t('compare.action')}
          icon="git-compare-outline"
          disabled={!pdfA || !pdfB}
          loading={comparing}
          onPress={() => void handleCompare()}
        />

        {!report ? (
          <EmptyState icon="git-compare-outline" message={t('compare.empty')} />
        ) : (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('compare.summary')}</Text>
            <Text style={[styles.diffLine, { color: colors.text }]}>
              {t('compare.pages')}: {report.aPages} vs {report.bPages}
            </Text>
            <Text style={[styles.diffLine, { color: colors.text }]}>
              {t('compare.size')}: {formatBytes(report.aSize, i18n.language)} vs {formatBytes(report.bSize, i18n.language)}
            </Text>
            <Text style={[styles.diffLine, { color: colors.textMuted }]}>
              {t('compare.titleMeta')}: {report.aTitle} vs {report.bTitle}
            </Text>
            <Text style={[styles.diffLine, { color: colors.textMuted }]}>
              {t('compare.authorMeta')}: {report.aAuthor} vs {report.bAuthor}
            </Text>
            {report.dimensionDiffs.length === 0 ? (
              <Text style={[styles.same, { color: colors.success }]}>{t('compare.sameLayout')}</Text>
            ) : (
              report.dimensionDiffs.slice(0, 10).map((d) => (
                <Text key={d.page} style={[styles.diffLine, { color: colors.warning }]}>
                  Page {d.page}: {d.a} → {d.b}
                </Text>
              ))
            )}
          </View>
        )}
      </ScrollView>
      <MyFilesPickerModal
        visible={pickerSlot !== null}
        onClose={() => setPickerSlot(null)}
        onSelect={(f: FileRecord) => {
          const item: PickedPdf = { uri: f.path, name: f.name, sizeBytes: f.sizeBytes, pageCount: f.pageCount };
          if (pickerSlot === 'a') setPdfA(item);
          else if (pickerSlot === 'b') setPdfB(item);
          setReport(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  label: { fontSize: 12, fontWeight: '600' },
  pickedName: { fontSize: 15, fontWeight: '600' },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  diffLine: { fontSize: 14 },
  same: { fontSize: 14, fontWeight: '600', marginTop: spacing.xs },
});
