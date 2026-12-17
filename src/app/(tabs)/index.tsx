import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FileRow } from '@/components/FileRow';
import { openFile } from '@/core/storage/exportManager';
import { useFileIndex } from '@/core/storage/fileIndex';
import { MIN_TOUCH, radius, spacing, toolColors, useTheme } from '@/theme';

interface ToolTile {
  key: 'imageToPdf' | 'pdfToImage' | 'merge' | 'split' | 'compress' | 'scan' | 'edit';
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const files = useFileIndex((s) => s.files);
  const recent = files.slice(0, 5);

  const tiles: ToolTile[] = [
    {
      key: 'imageToPdf',
      icon: 'images-outline',
      color: toolColors.imageToPdf,
      onPress: () => router.push('/tools/image-to-pdf'),
    },
    {
      key: 'merge',
      icon: 'git-merge-outline',
      color: toolColors.merge,
      onPress: () => router.push('/tools/merge'),
    },
    {
      key: 'split',
      icon: 'cut-outline',
      color: toolColors.split,
      onPress: () => router.push('/tools/split'),
    },
    {
      key: 'scan',
      icon: 'scan-outline',
      color: toolColors.scan,
      onPress: () => router.navigate('/(tabs)/scan'),
    },
    {
      key: 'pdfToImage',
      icon: 'image-outline',
      color: toolColors.pdfToImage,
      onPress: () => router.push('/tools/pdf-to-image'),
    },
    {
      key: 'compress',
      icon: 'contract-outline',
      color: toolColors.compress,
      onPress: () => router.push('/tools/compress'),
    },
    {
      key: 'edit',
      icon: 'create-outline',
      color: toolColors.edit,
      onPress: () => router.push('/tools/edit'),
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.heading, { color: colors.text }]}>{t('home.greeting')}</Text>

      <View style={styles.grid}>
        {tiles.map((tile) => (
          <Pressable
            key={tile.key}
            onPress={tile.onPress}
            accessibilityRole="button"
            accessibilityLabel={t(`tools.${tile.key}.title`)}
            style={({ pressed }) => [
              styles.tile,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <View style={[styles.tileIcon, { backgroundColor: `${tile.color}1F` }]}>
              <Ionicons name={tile.icon} size={24} color={tile.color} />
            </View>
            <Text style={[styles.tileTitle, { color: colors.text }]} numberOfLines={1}>
              {t(`tools.${tile.key}.title`)}
            </Text>
            <Text style={[styles.tileDesc, { color: colors.textMuted }]} numberOfLines={2}>
              {t(`tools.${tile.key}.desc`)}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.privacyBanner, { backgroundColor: colors.surfaceAlt }]}>
        <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
        <Text style={[styles.privacyText, { color: colors.textMuted }]}>{t('home.privacy')}</Text>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('home.recent')}</Text>
        {files.length > 0 ? (
          <Pressable
            onPress={() => router.navigate('/(tabs)/files')}
            hitSlop={8}
            style={styles.seeAllBtn}
          >
            <Text style={[styles.seeAll, { color: colors.primary }]}>{t('home.seeAll')}</Text>
          </Pressable>
        ) : null}
      </View>

      {recent.length === 0 ? (
        <View
          style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>{t('home.noRecent')}</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {recent.map((file) => (
            <FileRow
              key={file.id}
              file={file}
              onPress={() => void openFile(file.path, file.name)}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  heading: { fontSize: 22, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: {
    width: '47.5%',
    flexGrow: 1,
    minWidth: 150,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: { fontSize: 15, fontWeight: '700' },
  tileDesc: { fontSize: 12, lineHeight: 17 },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  privacyText: { flex: 1, fontSize: 12, lineHeight: 18 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  seeAllBtn: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.xs },
  seeAll: { fontSize: 14, fontWeight: '600' },
  emptyCard: {
    padding: spacing.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  emptyText: { fontSize: 14, textAlign: 'center' },
  list: { gap: spacing.sm },
});
