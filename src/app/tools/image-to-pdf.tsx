import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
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
import type { Margin, Orientation, PageSize } from '@/core/engine';
import { checkMax } from '@/core/limits';
import {
  ImageToPdfService,
  type ImageQuality,
  type PickedImage,
} from '@/core/services/imageToPdfService';
import { useJobRunner } from '@/hooks/useJobRunner';
import { defaultBaseName } from '@/lib/filename';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

export default function ImageToPdfScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const plan = useSettings((s) => s.plan);
  const defaultQuality = useSettings((s) => s.defaultQuality);
  const { running, progress, run, cancel } = useJobRunner();

  const [images, setImages] = useState<PickedImage[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>('a4');
  const [orientation, setOrientation] = useState<Orientation>('auto');
  const [margin, setMargin] = useState<Margin>('small');
  const [quality, setQuality] = useState<ImageQuality>(defaultQuality);
  const [fileName, setFileName] = useState(() => defaultBaseName());

  const addChecked = (incoming: PickedImage[]) => {
    const combined = [...images, ...incoming];
    const check = checkMax(plan, 'imageToPdfMaxImages', combined.length);
    if (!check.ok) {
      Alert.alert(
        t('limits.title'),
        `${t('limits.imageToPdfMaxImages', { max: check.max })} ${t('limits.upgrade')}`,
      );
      return;
    }
    setImages(combined);
  };

  const pickGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      orderedSelection: true,
      quality: 1,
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

  const pickCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t('tools.imageToPdf.title'), t('scan.cameraDenied'));
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 1,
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

  const pickFiles = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.length) return;
    addChecked(
      res.assets.map((a) => ({
        uri: a.uri,
        width: 0,
        height: 0,
        rotation: 0,
        mimeType: a.mimeType,
      })),
    );
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
    void Haptics.selectionAsync();
  };

  const rotate = (index: number) => {
    setImages((prev) =>
      prev.map((img, i) => (i === index ? { ...img, rotation: (img.rotation + 90) % 360 } : img)),
    );
  };

  const remove = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreate = () => {
    if (images.length === 0) return;
    void run(ImageToPdfService, images, {
      pageSize,
      orientation,
      margin,
      quality,
      fileName: fileName || defaultBaseName(),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pickerRow}>
          <Button
            label={t('imageToPdf.gallery')}
            icon="images-outline"
            onPress={() => void pickGallery()}
            style={{ flex: 1 }}
          />
          <Button
            label={t('imageToPdf.camera')}
            icon="camera-outline"
            variant="secondary"
            onPress={() => void pickCamera()}
            style={{ flex: 1 }}
          />
          <Button
            label={t('imageToPdf.browse')}
            icon="folder-outline"
            variant="secondary"
            onPress={() => void pickFiles()}
            style={{ flex: 1 }}
          />
        </View>

        {images.length === 0 ? (
          <EmptyState icon="images-outline" message={t('imageToPdf.empty')} />
        ) : (
          <>
            <View style={styles.list}>
              {images.map((img, idx) => (
                <View
                  key={`${img.uri}-${idx}`}
                  style={[
                    styles.item,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Image
                    source={{ uri: img.uri }}
                    style={[styles.thumb, { transform: [{ rotate: `${img.rotation}deg` }] }]}
                  />
                  <Text style={[styles.itemLabel, { color: colors.text }]}>#{idx + 1}</Text>
                  <View style={styles.controls}>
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
                      disabled={idx === images.length - 1}
                      accessibilityLabel={t('common.moveDown')}
                      style={[styles.iconBtn, idx === images.length - 1 && styles.disabled]}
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

            <View
              style={[
                styles.optionsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <ChipGroup<PageSize>
                label={t('imageToPdf.pageSize')}
                value={pageSize}
                onChange={setPageSize}
                options={[
                  { value: 'fit', label: t('imageToPdf.sizes.fit') },
                  { value: 'a4', label: t('imageToPdf.sizes.a4') },
                  { value: 'letter', label: t('imageToPdf.sizes.letter') },
                  { value: 'legal', label: t('imageToPdf.sizes.legal') },
                ]}
              />
              {pageSize !== 'fit' ? (
                <ChipGroup<Orientation>
                  label={t('imageToPdf.orientation')}
                  value={orientation}
                  onChange={setOrientation}
                  options={[
                    { value: 'auto', label: t('imageToPdf.orientations.auto') },
                    { value: 'portrait', label: t('imageToPdf.orientations.portrait') },
                    { value: 'landscape', label: t('imageToPdf.orientations.landscape') },
                  ]}
                />
              ) : null}
              <ChipGroup<Margin>
                label={t('imageToPdf.margins')}
                value={margin}
                onChange={setMargin}
                options={[
                  { value: 'none', label: t('imageToPdf.marginOpts.none') },
                  { value: 'small', label: t('imageToPdf.marginOpts.small') },
                  { value: 'large', label: t('imageToPdf.marginOpts.large') },
                ]}
              />
              <ChipGroup<ImageQuality>
                label={t('imageToPdf.quality')}
                value={quality}
                onChange={setQuality}
                options={[
                  { value: 'original', label: t('imageToPdf.qualities.original') },
                  { value: 'high', label: t('imageToPdf.qualities.high') },
                  { value: 'medium', label: t('imageToPdf.qualities.medium') },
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
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>
            </View>

            <Button
              label={`${t('imageToPdf.create')} (${t('common.pages', { count: images.length })})`}
              icon="document-outline"
              onPress={handleCreate}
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
  pickerRow: { flexDirection: 'row', gap: spacing.sm },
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
  itemLabel: { flex: 1, fontSize: 14, fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: MIN_TOUCH - 4,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.3 },
  optionsCard: {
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
});
