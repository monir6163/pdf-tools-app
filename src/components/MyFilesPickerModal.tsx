import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useFileIndex, type FileRecord } from '@/core/storage/fileIndex';
import { formatBytes } from '@/lib/format';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

import { Button } from './Button';

interface MyFilesPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (file: FileRecord) => void;
}

export function MyFilesPickerModal({ visible, onClose, onSelect }: MyFilesPickerModalProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const files = useFileIndex((s) => s.files);
  const pdfs = files.filter((f) => f.type === 'pdf');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>{t('common.fromMyFiles')}</Text>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          {pdfs.length === 0 ? (
            <Text style={[styles.empty, { color: colors.textMuted }]}>{t('files.empty')}</Text>
          ) : (
            <FlatList
              data={pdfs}
              keyExtractor={(item) => item.id}
              style={styles.list}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    onSelect(item);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.row,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Ionicons name="document-text-outline" size={20} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {[
                        item.pageCount ? t('common.pages', { count: item.pageCount }) : null,
                        formatBytes(item.sizeBytes, i18n.language),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                </Pressable>
              )}
            />
          )}

          <Button label={t('common.cancel')} variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '75%',
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontWeight: '700' },
  closeBtn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { fontSize: 14, textAlign: 'center', paddingVertical: spacing.xl },
  list: { maxHeight: 360 },
  listContent: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: MIN_TOUCH,
  },
  name: { fontSize: 14, fontWeight: '600' },
  meta: { fontSize: 12 },
});
