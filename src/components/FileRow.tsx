import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FileRecord } from '@/core/storage/fileIndex';
import { formatBytes, formatDate } from '@/lib/format';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

interface FileRowProps {
  file: FileRecord;
  onPress: () => void;
  onLongPress?: () => void;
  onMore?: () => void;
  selectable?: boolean;
  selected?: boolean;
}

const ICON: Record<FileRecord['type'], keyof typeof Ionicons.glyphMap> = {
  pdf: 'document-text-outline',
  zip: 'archive-outline',
  image: 'image-outline',
  doc: 'document-outline',
};

export function FileRow({
  file,
  onPress,
  onLongPress,
  onMore,
  selectable = false,
  selected = false,
}: FileRowProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();

  const subtitleParts = [formatBytes(file.sizeBytes, i18n.language)];
  if (file.pageCount) subtitleParts.push(t('common.pages', { count: file.pageCount }));
  subtitleParts.push(formatDate(file.createdAt, i18n.language));

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={file.name}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: selected ? colors.surfaceAlt : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {selectable ? (
        <Ionicons
          name={selected ? 'checkbox' : 'square-outline'}
          size={22}
          color={selected ? colors.primary : colors.textMuted}
        />
      ) : (
        <View style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>
          <Ionicons name={ICON[file.type]} size={22} color={colors.primary} />
        </View>
      )}
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {file.name}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {subtitleParts.join(' · ')}
        </Text>
      </View>
      {onMore && !selectable ? (
        <Pressable
          onPress={onMore}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.open')}
          style={styles.moreBtn}
        >
          <Ionicons name="ellipsis-vertical" size={20} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: MIN_TOUCH + 16,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12 },
  moreBtn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
