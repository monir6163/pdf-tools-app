import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FileRow } from '@/components/FileRow';
import { openFile } from '@/core/storage/exportManager';
import { useFileIndex } from '@/core/storage/fileIndex';
import { MIN_TOUCH, radius, spacing, toolColors, useTheme } from '@/theme';

interface ToolItem {
  id: string;
  title: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
}

interface ToolSection {
  title: string;
  items: ToolItem[];
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const files = useFileIndex((s) => s.files);
  const recent = files.slice(0, 5);

  const sections: ToolSection[] = [
    {
      title: t('categories.organize'),
      items: [
        {
          id: 'merge',
          title: t('tools.merge.title'),
          desc: t('tools.merge.desc'),
          icon: 'git-merge-outline',
          color: toolColors.merge,
          onPress: () => router.push('/tools/merge'),
        },
        {
          id: 'split',
          title: t('tools.split.title'),
          desc: t('tools.split.desc'),
          icon: 'cut-outline',
          color: toolColors.split,
          onPress: () => router.push('/tools/split'),
        },
        {
          id: 'removePages',
          title: t('tools.removePages.title'),
          desc: t('tools.removePages.desc'),
          icon: 'close-circle-outline',
          color: toolColors.edit,
          onPress: () => router.push({ pathname: '/tools/edit', params: { mode: 'remove' } }),
        },
        {
          id: 'extractPages',
          title: t('tools.extractPages.title'),
          desc: t('tools.extractPages.desc'),
          icon: 'arrow-redo-outline',
          color: toolColors.split,
          onPress: () => router.push('/tools/split'),
        },
        {
          id: 'organize',
          title: t('tools.organize.title'),
          desc: t('tools.organize.desc'),
          icon: 'albums-outline',
          color: toolColors.edit,
          onPress: () => router.push({ pathname: '/tools/edit', params: { mode: 'organize' } }),
        },
        {
          id: 'scan',
          title: t('tools.scan.title'),
          desc: t('tools.scan.desc'),
          icon: 'scan-outline',
          color: toolColors.scan,
          onPress: () => router.navigate('/(tabs)/scan'),
        },
      ],
    },
    {
      title: t('categories.convertTo'),
      items: [
        {
          id: 'textToPdf',
          title: t('tools.textToPdf.title'),
          desc: t('tools.textToPdf.desc'),
          icon: 'document-text-outline',
          color: toolColors.textToPdf,
          onPress: () => router.push('/tools/text-to-pdf'),
        },
        {
          id: 'imageToPdf',
          title: t('tools.imageToPdf.title'),
          desc: t('tools.imageToPdf.desc'),
          icon: 'images-outline',
          color: toolColors.imageToPdf,
          onPress: () => router.push('/tools/image-to-pdf'),
        },
        {
          id: 'htmlToPdf',
          title: t('tools.htmlToPdf.title'),
          desc: t('tools.htmlToPdf.desc'),
          icon: 'code-slash-outline',
          color: toolColors.htmlToPdf,
          onPress: () => router.push('/tools/html-to-pdf'),
        },
        {
          id: 'wordToPdf',
          title: 'Word to PDF',
          desc: 'Convert .doc / .docx to PDF',
          icon: 'document-text-outline',
          color: toolColors.merge,
          onPress: () =>
            router.push({
              pathname: '/tools/cloud-convert',
              params: { tool: 'officeToPdf', label: 'Word to PDF' },
            }),
        },
        {
          id: 'pptToPdf',
          title: 'PowerPoint to PDF',
          desc: 'Convert .ppt / .pptx to PDF',
          icon: 'easel-outline',
          color: toolColors.imageToPdf,
          onPress: () =>
            router.push({
              pathname: '/tools/cloud-convert',
              params: { tool: 'officeToPdf', label: 'PowerPoint to PDF' },
            }),
        },
        {
          id: 'excelToPdf',
          title: 'Excel to PDF',
          desc: 'Convert .xls / .xlsx to PDF',
          icon: 'grid-outline',
          color: toolColors.pdfToImage,
          onPress: () =>
            router.push({
              pathname: '/tools/cloud-convert',
              params: { tool: 'officeToPdf', label: 'Excel to PDF' },
            }),
        },
      ],
    },
    {
      title: t('categories.optimize'),
      items: [
        {
          id: 'compress',
          title: t('tools.compress.title'),
          desc: t('tools.compress.desc'),
          icon: 'contract-outline',
          color: toolColors.compress,
          onPress: () => router.push('/tools/compress'),
        },
        {
          id: 'repair',
          title: t('tools.repair.title'),
          desc: t('tools.repair.desc'),
          icon: 'build-outline',
          color: toolColors.repair,
          onPress: () => router.push('/tools/repair'),
        },
        {
          id: 'ocr',
          title: 'OCR PDF',
          desc: 'Make scanned PDFs searchable',
          icon: 'scan-circle-outline',
          color: toolColors.pdfToImage,
          onPress: () =>
            router.push({
              pathname: '/tools/cloud-convert',
              params: { tool: 'ocr', label: 'OCR PDF' },
            }),
        },
      ],
    },
    {
      title: t('categories.convertFrom'),
      items: [
        {
          id: 'pdfToImage',
          title: t('tools.pdfToImage.title'),
          desc: t('tools.pdfToImage.desc'),
          icon: 'image-outline',
          color: toolColors.pdfToImage,
          onPress: () => router.push('/tools/pdf-to-image'),
        },
        {
          id: 'pdfToWord',
          title: 'PDF to Word',
          desc: 'Export PDF as editable .docx',
          icon: 'document-text-outline',
          color: toolColors.merge,
          onPress: () =>
            router.push({
              pathname: '/tools/cloud-convert',
              params: { tool: 'pdfToWord', label: 'PDF to Word' },
            }),
        },
        {
          id: 'pdfToExcel',
          title: 'PDF to Excel',
          desc: 'Extract tables to .xlsx',
          icon: 'grid-outline',
          color: toolColors.pdfToImage,
          onPress: () =>
            router.push({
              pathname: '/tools/cloud-convert',
              params: { tool: 'pdfToExcel', label: 'PDF to Excel' },
            }),
        },
        {
          id: 'pdfToPptx',
          title: 'PDF to PowerPoint',
          desc: 'Convert pages to .pptx slides',
          icon: 'easel-outline',
          color: toolColors.imageToPdf,
          onPress: () =>
            router.push({
              pathname: '/tools/cloud-convert',
              params: { tool: 'pdfToPptx', label: 'PDF to PowerPoint' },
            }),
        },
        {
          id: 'pdfToPdfa',
          title: 'PDF to PDF/A',
          desc: 'Archival format via server',
          icon: 'archive-outline',
          color: toolColors.compare,
          onPress: () =>
            router.push({
              pathname: '/tools/cloud-convert',
              params: { tool: 'pdfToPdfa', label: 'PDF to PDF/A' },
            }),
        },
      ],
    },
    {
      title: t('categories.edit'),
      items: [
        {
          id: 'edit',
          title: t('tools.edit.title'),
          desc: t('tools.edit.desc'),
          icon: 'create-outline',
          color: toolColors.edit,
          onPress: () => router.push({ pathname: '/tools/edit', params: { mode: 'all' } }),
        },
        {
          id: 'rotate',
          title: t('tools.rotate.title'),
          desc: t('tools.rotate.desc'),
          icon: 'refresh-outline',
          color: toolColors.edit,
          onPress: () => router.push({ pathname: '/tools/edit', params: { mode: 'rotate' } }),
        },
        {
          id: 'pageNumbers',
          title: t('tools.pageNumbers.title'),
          desc: t('tools.pageNumbers.desc'),
          icon: 'list-outline',
          color: toolColors.forms,
          onPress: () => router.push({ pathname: '/tools/edit', params: { mode: 'pageNumbers' } }),
        },
        {
          id: 'watermark',
          title: t('tools.watermark.title'),
          desc: t('tools.watermark.desc'),
          icon: 'water-outline',
          color: toolColors.forms,
          onPress: () => router.push({ pathname: '/tools/edit', params: { mode: 'watermark' } }),
        },
        {
          id: 'crop',
          title: t('tools.crop.title'),
          desc: t('tools.crop.desc'),
          icon: 'crop-outline',
          color: toolColors.crop,
          onPress: () => router.push('/tools/crop'),
        },
        {
          id: 'forms',
          title: t('tools.forms.title'),
          desc: t('tools.forms.desc'),
          icon: 'checkbox-outline',
          color: toolColors.forms,
          onPress: () => router.push('/tools/forms'),
        },
      ],
    },
    {
      title: t('categories.security'),
      items: [
        {
          id: 'protect',
          title: 'Protect PDF',
          desc: 'Lock PDF with password',
          icon: 'lock-closed-outline',
          color: toolColors.sign,
          onPress: () =>
            router.push({ pathname: '/tools/cloud-security', params: { mode: 'protect' } }),
        },
        {
          id: 'unlock',
          title: 'Unlock PDF',
          desc: 'Remove PDF password',
          icon: 'lock-open-outline',
          color: toolColors.sign,
          onPress: () =>
            router.push({ pathname: '/tools/cloud-security', params: { mode: 'unlock' } }),
        },
        {
          id: 'sign',
          title: t('tools.sign.title'),
          desc: t('tools.sign.desc'),
          icon: 'pencil-outline',
          color: toolColors.sign,
          onPress: () => router.push('/tools/sign'),
        },
        {
          id: 'redact',
          title: t('tools.redact.title'),
          desc: t('tools.redact.desc'),
          icon: 'eye-off-outline',
          color: toolColors.redact,
          onPress: () => router.push('/tools/redact'),
        },
        {
          id: 'compare',
          title: t('tools.compare.title'),
          desc: t('tools.compare.desc'),
          icon: 'git-compare-outline',
          color: toolColors.compare,
          onPress: () => router.push('/tools/compare'),
        },
      ],
    },
    {
      title: t('categories.intelligence'),
      items: [
        {
          id: 'summarize',
          title: 'AI Summarizer',
          desc: 'Summarize PDF key points',
          icon: 'sparkles-outline',
          color: toolColors.split,
          onPress: () =>
            router.push({ pathname: '/tools/cloud-ai', params: { mode: 'summarize' } }),
        },
        {
          id: 'translate',
          title: 'Translate PDF',
          desc: 'Translate PDF to any language',
          icon: 'language-outline',
          color: toolColors.split,
          onPress: () =>
            router.push({ pathname: '/tools/cloud-ai', params: { mode: 'translate' } }),
        },
        {
          id: 'markdown',
          title: 'PDF to Markdown',
          desc: 'Extract clean Markdown text',
          icon: 'logo-markdown',
          color: toolColors.compare,
          onPress: () =>
            router.push({ pathname: '/tools/cloud-ai', params: { mode: 'markdown' } }),
        },
      ],
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.heading, { color: colors.text }]}>{t('home.greeting')}</Text>

      <View style={[styles.privacyBanner, { backgroundColor: colors.surfaceAlt }]}>
        <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
        <Text style={[styles.privacyText, { color: colors.textMuted }]}>{t('home.privacy')}</Text>
      </View>

      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={[styles.catTitle, { color: colors.textMuted }]}>
            {section.title.toUpperCase()}
          </Text>
          <View style={styles.grid}>
            {section.items.map((tile) => (
              <Pressable
                key={tile.id}
                onPress={tile.onPress}
                accessibilityRole="button"
                accessibilityLabel={tile.title}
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
                  <Ionicons name={tile.icon} size={22} color={tile.color} />
                </View>
                <Text style={[styles.tileTitle, { color: colors.text }]} numberOfLines={1}>
                  {tile.title}
                </Text>
                <Text style={[styles.tileDesc, { color: colors.textMuted }]} numberOfLines={2}>
                  {tile.desc}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}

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
  section: { gap: spacing.sm },
  catTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '47.5%',
    flexGrow: 1,
    minWidth: 148,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.xs,
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  tileTitle: { fontSize: 14, fontWeight: '700' },
  tileDesc: { fontSize: 12, lineHeight: 16 },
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
