import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { MyFilesPickerModal } from '@/components/MyFilesPickerModal';
import { ServerBanner } from '@/components/ServerBanner';
import { callBinaryTool } from '@/core/api/client';
import { useFileIndex, type FileRecord } from '@/core/storage/fileIndex';
import { defaultBaseName, sanitizeFileName } from '@/lib/filename';
import { formatBytes } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

export default function CloudSecurityScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isUnlock = mode === 'unlock';

  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const addFiles = useFileIndex((s) => s.add);
  const incrementCompletedTasks = useSettings((s) => s.incrementCompletedTasks);

  const [file, setFile] = useState<{ uri: string; name: string; sizeBytes: number } | null>(null);
  const [password, setPassword] = useState('');
  const [fileName, setFileName] = useState(() => defaultBaseName(isUnlock ? 'Unlocked' : 'Protected'));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const title = isUnlock ? t('cloud.unlockTitle') : t('cloud.protectTitle');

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
      setFileName(`${a.name.replace(/\.pdf$/i, '')}_${isUnlock ? 'unlocked' : 'protected'}`);
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const handleRun = async () => {
    if (!file || !password) return;
    setBusy(true);
    try {
      const out = await callBinaryTool(
        isUnlock ? '/api/v1/security/unlock' : '/api/v1/security/protect',
        { uri: file.uri, name: file.name, mimeType: 'application/pdf' },
        sanitizeFileName(fileName || defaultBaseName(isUnlock ? 'Unlocked' : 'Protected'), 'pdf'),
        'pdf',
        { password },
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
          <EmptyState
            icon={isUnlock ? 'lock-open-outline' : 'lock-closed-outline'}
            message={isUnlock ? t('cloud.unlockEmpty') : t('cloud.protectEmpty')}
          />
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
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textMuted }]}>{t('cloud.password')}</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="••••••••"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                />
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
              label={title}
              icon={isUnlock ? 'lock-open-outline' : 'lock-closed-outline'}
              disabled={!password}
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
          setFile({ uri: f.path, name: f.name, sizeBytes: f.sizeBytes });
          setFileName(`${f.name.replace(/\.pdf$/i, '')}_${isUnlock ? 'unlocked' : 'protected'}`);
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
