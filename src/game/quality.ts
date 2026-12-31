export type QualityLevel = 'high' | 'medium' | 'low';
export type QualityPreference = 'auto' | QualityLevel;

export const QUALITY_LEVELS: readonly QualityLevel[] = ['high', 'medium', 'low'];
export const QUALITY_PREFERENCES: readonly QualityPreference[] = ['auto', 'high', 'medium', 'low'];

export interface QualityProfile {
  level: QualityLevel;
  label: string;
  /** Überspringt EffectComposer, Bloom, Scatter und Color-Grading komplett. */
  direct: boolean;
  pixelRatioCap: number;
  reflection: boolean;
  reflectionInterval: number;
  reflectionScale: number;
  bloom: boolean;
  scatter: boolean;
  msaa: number;
  chunkBeams: boolean;
  searchlights: boolean;
  motes: boolean;
  particleScale: number;
}

export const QUALITY_PROFILES: Record<QualityLevel, QualityProfile> = {
  high: {
    level: 'high',
    label: 'HOCH',
    direct: false,
    pixelRatioCap: 1.6,
    reflection: true,
    reflectionInterval: 1,
    reflectionScale: 0.55,
    bloom: true,
    scatter: true,
    msaa: 4,
    chunkBeams: true,
    searchlights: true,
    motes: true,
    particleScale: 1,
  },
  medium: {
    level: 'medium',
    label: 'MITTEL',
    direct: false,
    pixelRatioCap: 1.05,
    reflection: true,
    reflectionInterval: 2,
    reflectionScale: 0.36,
    bloom: true,
    scatter: false,
    msaa: 0,
    chunkBeams: false,
    searchlights: true,
    motes: true,
    particleScale: 0.68,
  },
  low: {
    level: 'low',
    label: 'NIEDRIG',
    direct: true,
    pixelRatioCap: 0.8,
    reflection: false,
    reflectionInterval: 0,
    reflectionScale: 0.25,
    bloom: false,
    scatter: false,
    msaa: 0,
    chunkBeams: false,
    searchlights: false,
    motes: false,
    particleScale: 0.42,
  },
};

export function detectRendererName(): string {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return 'none';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return 'unknown';
  }
}

export function detectInitialQuality(): QualityLevel {
  const nativeHost = (window as Window & { VeyronHost?: { isLowRamDevice?: () => boolean } }).VeyronHost;
  try {
    if (nativeHost?.isLowRamDevice?.()) return 'low';
  } catch {
    // Native-Bridge optional
  }

  const renderer = detectRendererName();
  if (/swiftshader|llvmpipe|software|softpipe|basic render/i.test(renderer)) return 'low';

  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (!coarse && !mobileUa) return 'high';

  // Ältere Mobile-GPUs (Adreno 3xx–5xx, Mali-T/4xx/G3x/G5x/G71, PowerVR)
  if (/adreno[^)]*\b(3|4|5)\d\d\b|mali-(?:t|4\d\d|g(?:3\d|5\d|7[0-2]))|powervr/i.test(renderer)) return 'low';

  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (cores <= 4 || memory <= 3) return 'low';
  return 'medium';
}

export function qualityPreferenceLabel(preference: QualityPreference, activeLevel: QualityLevel): string {
  if (preference === 'auto') return `AUTO (${QUALITY_PROFILES[activeLevel].label})`;
  return QUALITY_PROFILES[preference].label;
}
