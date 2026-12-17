import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { ChipGroup } from '@/components/ChipGroup';
import { EmptyState } from '@/components/EmptyState';
import { FileRow } from '@/components/FileRow';
import { openFile, saveToDevice, shareFile } from '@/core/storage/exportManager';
import { useFileIndex, type FileRecord } from '@/core/storage/fileIndex';
import { sanitizeFileName } from '@/lib/filename';
import { MIN_TOUCH, radius, spacing, useTheme } from '@/theme';

type SortBy = 'date' | 'name' | 'size';

export default function FilesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const files = useFileIndex((s) => s.files);
  const removeFiles = useFileIndex((s) => s.remove);
  const renameFile = useFileIndex((s) => s.rename);

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('date');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [actionFile, setActionFile] = useState<FileRecord | null>(null);
  const [renaming, setRenaming] = useState<FileRecord | null>(null);
  const [renameText, setRenameText] = useState('');

  const selecting = selected.size > 0;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? files.filter((f) => f.name.toLowerCase().includes(q)) : files;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return b.sizeBytes - a.sizeBytes;
      return b.createdAt - a.createdAt;
    });
  }, [files, query, sortBy]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const confirmDelete = (ids: string[]) => {
    Alert.alert(t('common.delete'), t('files.deleteConfirm', { count: ids.length }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeFiles(ids);
          setSelected(new Set());
          setActionFile(null);
        },
      },
    ]);
  };

  const startRename = (file: FileRecord) => {
    setActionFile(null);
    setRenaming(file);
    setRenameText(file.name.replace(/\.[^.]+$/, ''));
  };

  const commitRename = () => {
    if (!renaming) return;
    const ext = renaming.name.split('.').pop() ?? 'pdf';
    const clean = sanitizeFileName(renameText, ext);
    try {
      renameFile(renaming.id, clean);
      setRenaming(null);
    } catch {
      Alert.alert(t('errors.title'), t('errors.unknown'));
    }
  };

  const handleSave = async (file: FileRecord) => {
    setActionFile(null);
    try {
      const saved = await saveToDevice(file.path, file.name);
      if (saved) Alert.alert(t('result.savedTo'));
    } catch {
      Alert.alert(t('errors.title'), t('result.saveFailed'));
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.controls}>
        <View
          style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('files.search')}
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {selecting ? (
          <View style={styles.selectionBar}>
            <Text style={[styles.selectionText, { color: colors.text }]}>
              {t('files.selected', { count: selected.size })}
            </Text>
            <View style={styles.selectionActions}>
              <Button
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setSelected(new Set())}
              />
              <Button
                label={t('common.delete')}
                variant="danger"
                onPress={() => confirmDelete([...selected])}
              />
            </View>
          </View>
        ) : (
          <ChipGroup
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: 'date', label: t('files.sort.date') },
              { value: 'name', label: t('files.sort.name') },
              { value: 'size', label: t('files.sort.size') },
            ]}
          />
        )}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={<EmptyState icon="folder-open-outline" message={t('files.empty')} />}
        renderItem={({ item }) => (
          <FileRow
            file={item}
            selectable={selecting}
            selected={selected.has(item.id)}
            onPress={() =>
              selecting ? toggleSelect(item.id) : void openFile(item.path, item.name)
            }
            onLongPress={() => toggleSelect(item.id)}
            onMore={() => setActionFile(item)}
          />
        )}
      />

      {/* File actions sheet */}
      <Modal
        visible={actionFile !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActionFile(null)}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={() => setActionFile(null)}
        >
          {actionFile ? (
            <View
              style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text style={[styles.sheetTitle, { color: colors.text }]} numberOfLines={1}>
                {actionFile.name}
              </Text>
              <Button
                label={t('common.open')}
                icon="open-outline"
                variant="secondary"
                onPress={() => {
                  const f = actionFile;
                  setActionFile(null);
                  void openFile(f.path, f.name);
                }}
              />
              <Button
                label={t('common.share')}
                icon="share-outline"
                variant="secondary"
                onPress={() => {
                  const f = actionFile;
                  setActionFile(null);
                  void shareFile(f.path, f.name);
                }}
              />
              <Button
                label={t('result.saveToDevice')}
                icon="download-outline"
                variant="secondary"
                onPress={() => void handleSave(actionFile)}
              />
              <Button
                label={t('common.rename')}
                icon="pencil-outline"
                variant="secondary"
                onPress={() => startRename(actionFile)}
              />
              <Button
                label={t('common.delete')}
                icon="trash-outline"
                variant="danger"
                onPress={() => confirmDelete([actionFile.id])}
              />
            </View>
          ) : null}
        </Pressable>
      </Modal>

      {/* Rename modal */}
      <Modal
        visible={renaming !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setRenaming(null)}
      >
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <View
            style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.sheetTitle, { color: colors.text }]}>
              {t('files.renameTitle')}
            </Text>
            <TextInput
              value={renameText}
              onChangeText={setRenameText}
              autoFocus
              style={[
                styles.renameInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
            <View style={styles.selectionActions}>
              <Button
                label={t('common.cancel')}
                variant="secondary"
                onPress={() => setRenaming(null)}
                style={{ flex: 1 }}
              />
              <Button label={t('common.save')} onPress={commitRename} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  controls: { padding: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15 },
  selectionBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectionText: { fontSize: 15, fontWeight: '600' },
  selectionActions: { flexDirection: 'row', gap: spacing.sm },
  listContent: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm, flexGrow: 1 },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  sheet: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sheetTitle: { fontSize: 16, fontWeight: '700', marginBottom: spacing.xs },
  renameInput: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    marginBottom: spacing.sm,
  },
});
