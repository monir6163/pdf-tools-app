import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { EmptyState } from '@/components/EmptyState';
import { ProgressModal } from '@/components/ProgressModal';
import type { PageSize } from '@/core/engine';
import { checkMax } from '@/core/limits';
import { ImageToPdfService, type PickedImage } from '@/core/services/imageToPdfService';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

export default function ScanScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const plan = useSettings((s) => s.plan);
  const defaultQuality = useSettings((s) => s.defaultQuality);
  const { running, progress, run, cancel } = useJobRunner();

  const [pages, setPages] = useState<PickedImage[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>('a4');
  const [fileName, setFileName] = useState(() => defaultBaseName('Scan'));

  const addChecked = (incoming: PickedImage[]) => {
    const combined = [...pages, ...incoming];
    const check = checkMax(plan, 'scanMaxPages', combined.length);
    if (!check.ok) {
      Alert.alert(
        t('limits.title'),
        `${t('limits.scanMaxPages', { max: check.max })} ${t('limits.upgrade')}`,
      );
      return;
    }
    setPages(combined);
  };

  const capturePage = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('scan.title'), t('scan.cameraDenied'));
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: true,
    });
    if (res.canceled || !res.assets?.length) return;
    addChecked(
      res.assets.map((a) => ({
        uri: a.uri,
        width: a.width,
        height: a.height,
        rotation: 0,
        mimeType: a.mimeType,
      })),
    );
  };

  const importPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      orderedSelection: true,
      quality: 0.9,
    });
    if (res.canceled || !res.assets?.length) return;
    addChecked(
      res.assets.map((a) => ({
        uri: a.uri,
        width: a.width,
        height: a.height,
        rotation: 0,
        mimeType: a.mimeType,
      })),
    );
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    [next[index], next[target]] = [next[target], next[index]];
    setPages(next);
    void Haptics.selectionAsync();
  };

  const rotate = (index: number) => {
    setPages((prev) =>
      prev.map((p, i) => (i === index ? { ...p, rotation: (p.rotation + 90) % 360 } : p)),
    );
  };

  const remove = (index: number) => {
    setPages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleExport = async () => {
    if (pages.length === 0) return;
    const ok = await run(ImageToPdfService, pages, {
      pageSize,
      orientation: 'auto',
      margin: 'small',
      quality: defaultQuality,
      fileName: fileName || defaultBaseName('Scan'),
    });
    if (ok) {
      setPages([]);
      setFileName(defaultBaseName('Scan'));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.note, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
          <Text style={[styles.noteText, { color: colors.textMuted }]}>{t('scan.nativeNote')}</Text>
        </View>

        <View style={styles.actionsRow}>
          <Button
            label={t('scan.addPage')}
            icon="camera-outline"
            onPress={() => void capturePage()}
            style={{ flex: 1 }}
          />
          <Button
            label={t('scan.import')}
            icon="images-outline"
            variant="secondary"
            onPress={() => void importPhotos()}
            style={{ flex: 1 }}
          />
        </View>

        {pages.length === 0 ? (
          <EmptyState icon="scan-outline" message={t('scan.hint')} />
        ) : (
          <>
            <View style={styles.list}>
              {pages.map((p, idx) => (
                <View
                  key={`${p.uri}-${idx}`}
                  style={[
                    styles.item,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Image
                    source={{ uri: p.uri }}
                    style={[styles.thumb, { transform: [{ rotate: `${p.rotation}deg` }] }]}
                  />
                  <Text style={[styles.pageNum, { color: colors.text }]}>
                    {t('common.pages', { count: idx + 1 })}
                  </Text>
                  <View style={styles.itemControls}>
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
                      disabled={idx === pages.length - 1}
                      accessibilityLabel={t('common.moveDown')}
                      style={[styles.iconBtn, idx === pages.length - 1 && styles.disabled]}
                    >
                      <Ionicons name="arrow-down" size={18} color={colors.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => rotate(idx)}
                      accessibilityLabel={t('common.rotate')}
                      style={styles.iconBtn}
                    >
                      <Ionicons name="refresh" size={18} color={colors.text} />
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

            <ChipGroup
              label={t('imageToPdf.pageSize')}
              value={pageSize}
              onChange={setPageSize}
              options={[
                { value: 'a4', label: t('imageToPdf.sizes.a4') },
                { value: 'letter', label: t('imageToPdf.sizes.letter') },
                { value: 'fit', label: t('imageToPdf.sizes.fit') },
              ]}
            />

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
              label={`${t('scan.exportPdf')} (${t('common.pages', { count: pages.length })})`}
              icon="document-outline"
              onPress={() => void handleExport()}
            />
          </>
        )}
      </ScrollView>
      <ProgressModal visible={running} progress={progress} onCancel={cancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  noteText: { flex: 1, fontSize: 12, lineHeight: 18 },
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  list: { gap: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  thumb: { width: 48, height: 60, borderRadius: radius.sm, backgroundColor: '#ccc' },
  pageNum: { flex: 1, fontSize: 14, fontWeight: '600' },
  itemControls: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: MIN_TOUCH - 4,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.3 },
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
