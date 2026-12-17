import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { JobError, toJobError, type Job } from '@/core/jobs/types';
import { useFileIndex } from '@/core/storage/fileIndex';
import { useSettings } from '@/store/settings';

export function useJobRunner() {
  const { t } = useTranslation();
  const router = useRouter();
  const addFiles = useFileIndex((s) => s.add);
  const incrementCompletedTasks = useSettings((s) => s.incrementCompletedTasks);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const run = useCallback(
    async <I, O>(job: Job<I, O>, input: I, options: O): Promise<boolean> => {
      const controller = new AbortController();
      abortRef.current = controller;
      setProgress(0);
      setRunning(true);

      try {
        const result = await job.run(input, options, (f) => setProgress(f), controller.signal);
        const records = addFiles(result.outputs, job.tool);
        incrementCompletedTasks();
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setRunning(false);
        const first = records[0];
        if (first) {
          const params: Record<string, string> = { id: first.id };
          if (typeof result.meta?.originalSize === 'number') {
            params.originalSize = String(result.meta.originalSize);
          }
          if (result.meta?.keptOriginal === true) {
            params.keptOriginal = '1';
          }
          router.replace({ pathname: '/result', params });
        }
        return true;
      } catch (e) {
        setRunning(false);
        const err = e instanceof JobError ? e : toJobError(e);
        if (err.code === 'cancelled') return false;
        const message = t(`errors.${err.code}`, { name: err.fileName ?? '' });
        Alert.alert(t('errors.title'), message, [{ text: t('common.ok') }]);
        return false;
      } finally {
        abortRef.current = null;
      }
    },
    [addFiles, incrementCompletedTasks, router, t],
  );

  return { running, progress, run, cancel };
}
