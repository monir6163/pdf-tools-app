/**
 * Free vs Pro limits. Defaults match the requirements doc; at runtime these
 * can be overridden by remote config (see `applyRemoteLimits`).
 */
export type Plan = 'free' | 'pro';

export interface Limits {
  imageToPdfMaxImages: number;
  mergeMaxFiles: number;
  mergeMaxTotalBytes: number;
  splitMaxFileBytes: number;
  compressMaxFileBytes: number;
  pdfToImageMaxPages: number;
  pdfToImageMaxDpi: number;
  scanMaxPages: number;
}

const MB = 1024 * 1024;

let LIMITS: Record<Plan, Limits> = {
  free: {
    imageToPdfMaxImages: 30,
    mergeMaxFiles: 5,
    mergeMaxTotalBytes: 100 * MB,
    splitMaxFileBytes: 100 * MB,
    compressMaxFileBytes: 50 * MB,
    pdfToImageMaxPages: 20,
    pdfToImageMaxDpi: 150,
    scanMaxPages: 20,
  },
  pro: {
    imageToPdfMaxImages: 300,
    mergeMaxFiles: 50,
    mergeMaxTotalBytes: Number.POSITIVE_INFINITY,
    splitMaxFileBytes: 500 * MB,
    compressMaxFileBytes: 500 * MB,
    pdfToImageMaxPages: Number.POSITIVE_INFINITY,
    pdfToImageMaxDpi: 300,
    scanMaxPages: Number.POSITIVE_INFINITY,
  },
};

export function getLimits(plan: Plan): Limits {
  return LIMITS[plan];
}

export function applyRemoteLimits(overrides: Partial<Record<Plan, Partial<Limits>>>): void {
  LIMITS = {
    free: { ...LIMITS.free, ...overrides.free },
    pro: { ...LIMITS.pro, ...overrides.pro },
  };
}

export type LimitCheck = { ok: true } | { ok: false; limit: keyof Limits; max: number };

export function checkMax(plan: Plan, limit: keyof Limits, value: number): LimitCheck {
  const max = LIMITS[plan][limit];
  return value <= max ? { ok: true } : { ok: false, limit, max };
}
