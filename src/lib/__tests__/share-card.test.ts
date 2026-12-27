import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  sharePlanLink,
  renderPlanCard,
  sharePlanCard,
  type PlanCardData,
} from '../share-card';
import { getShareCardCopy } from '../../i18n/island-copy';

interface FillTextCall {
  text: string;
  x: number;
  y: number;
  maxWidth?: number;
  font: string;
  fillStyle: unknown;
}

interface FillRectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: unknown;
}

function createMockCanvas(charWidth = 22) {
  const fillTexts: FillTextCall[] = [];
  const fillRects: FillRectCall[] = [];
  const fontsUsed = new Set<string>();
  const gradientStops: string[] = [];
  const fillStylesUsed = new Set<string>();
  const strokeStylesUsed = new Set<string>();

  let currentFont = '';
  let currentFillStyle: unknown = '';
  let currentStrokeStyle: unknown = '';

  const makeGradient = () => ({
    addColorStop: (_offset: number, color: string) => {
      gradientStops.push(color);
    },
  });

  const ctx = {
    get font() {
      return currentFont;
    },
    set font(value: string) {
      currentFont = value;
      fontsUsed.add(value);
    },
    get fillStyle() {
      return currentFillStyle;
    },
    set fillStyle(value: unknown) {
      currentFillStyle = value;
      if (typeof value === 'string') fillStylesUsed.add(value);
    },
    get strokeStyle() {
      return currentStrokeStyle;
    },
    set strokeStyle(value: unknown) {
      currentStrokeStyle = value;
      if (typeof value === 'string') strokeStylesUsed.add(value);
    },
    lineWidth: 1,
    textAlign: 'left' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    createLinearGradient: vi.fn(makeGradient),
    createRadialGradient: vi.fn(makeGradient),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
      fillRects.push({ x, y, w, h, fillStyle: currentFillStyle });
    }),
    fillText: vi.fn((text: string, x: number, y: number, maxWidth?: number) => {
      fillTexts.push({
        text,
        x,
        y,
        maxWidth,
        font: currentFont,
        fillStyle: currentFillStyle,
      });
    }),
    measureText: vi.fn((text: string) => ({
      width: text.length * charWidth,
    })),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arcTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    clip: vi.fn(),
  };

  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    toBlob: vi.fn((cb: BlobCallback) =>
      cb(new Blob(['png'], { type: 'image/png' })),
    ),
  } as unknown as HTMLCanvasElement;

  return {
    canvas,
    ctx,
    fillTexts,
    fillRects,
    fontsUsed,
    gradientStops,
    fillStylesUsed,
    strokeStylesUsed,
  };
}

const SAMPLE_CARD: PlanCardData = {
  planLabel: '6h · Intermediate',
  fiveKLabel: '19:30',
  unitLabel: 'min/km',
  rows: [
    { label: '3-min reps', value: '4:05', color: '#b5650d' },
    { label: '6-min reps', value: '4:12', color: '#b5650d' },
    { label: '10-min reps', value: '4:18', color: '#b5650d' },
    { label: 'Marathon pace', value: '4:27', color: '#c8102e' },
    { label: 'Easy pace', value: '5:25', color: '#2e6b5a' },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('renderPlanCard', () => {
  it('uses the Nordic light palette and never legacy dark palette fills', () => {
    const mock = createMockCanvas();
    renderPlanCard(mock.canvas, SAMPLE_CARD, getShareCardCopy('en'));

    expect(mock.gradientStops).toContain('#f2f5f8');
    expect(mock.gradientStops).toContain('#e7eef4');
    expect(mock.gradientStops).toContain('rgba(200, 16, 46, 0.08)');
    expect(mock.fillStylesUsed).toContain('#ffffff');
    expect(mock.fillStylesUsed).toContain('#0d2236');
    expect(mock.fillStylesUsed).toContain('#3d4f62');
    expect(mock.fillStylesUsed).toContain('#56677a');
    expect(mock.fillStylesUsed).toContain('#c8102e');
    expect(mock.strokeStylesUsed).toContain('rgba(13, 34, 54, 0.1)');

    for (const legacyColor of ['#141417', '#0a0a0b', '#1c1c1f', '#ef4444']) {
      expect(mock.gradientStops).not.toContain(legacyColor);
      expect(mock.fillStylesUsed).not.toContain(legacyColor);
    }
  });

  it('uses loaded Schibsted Grotesk Variable with Korean fallbacks and no unloaded fonts', () => {
    const mock = createMockCanvas();
    renderPlanCard(mock.canvas, SAMPLE_CARD, getShareCardCopy('ko'));

    expect(mock.fontsUsed.size).toBeGreaterThan(0);
    for (const font of mock.fontsUsed) {
      expect(font).toContain("'Schibsted Grotesk Variable'");
      expect(font).toContain("'Apple SD Gothic Neo'");
      expect(font).toContain("'Noto Sans KR'");
      expect(font).toContain("'Malgun Gothic'");
      expect(font).not.toContain('Inter Variable');
      expect(font).not.toContain('JetBrains Mono');
    }
  });

  it('draws a vector Nordic flag badge without rendering the raw flag emoji', () => {
    const mock = createMockCanvas();
    renderPlanCard(mock.canvas, SAMPLE_CARD, getShareCardCopy('en'));

    expect(mock.fillTexts.some((call) => call.text.includes('🇳🇴'))).toBe(false);

    const badgeRects = mock.fillRects.filter(
      (r) => r.x >= 90 && r.x < 160 && r.y >= 120 && r.y < 180,
    );
    const badgeColors = new Set(badgeRects.map((r) => r.fillStyle));
    expect(badgeColors.has('#c8102e')).toBe(true);
    expect(badgeColors.has('#ffffff')).toBe(true);
    expect(badgeColors.has('#0d2236')).toBe(true);
  });

  it('clamps long localized labels with maxWidth and ellipsis so they never overlap pace values', () => {
    // Use a wide character width (28px) so German/French labels exceed available label width.
    const mock = createMockCanvas(28);
    const localizedCard: PlanCardData = {
      ...SAMPLE_CARD,
      rows: [
        { label: '10-Minuten-Intervalle', value: '4:18', color: '#b5650d' },
        { label: 'Répétitions de 10 min', value: '4:18', color: '#b5650d' },
        {
          label: 'Extremadamente larga etiqueta de ritmo sub-umbral',
          value: '4:18',
          color: '#b5650d',
        },
      ],
    };

    renderPlanCard(mock.canvas, localizedCard, getShareCardCopy('de'));

    const rowLabelCalls = mock.fillTexts.filter((call) => call.x === 190);
    expect(rowLabelCalls).toHaveLength(3);

    for (const call of rowLabelCalls) {
      expect(call.maxWidth).toBeDefined();
      expect(call.maxWidth!).toBeGreaterThan(0);
      expect(call.text.endsWith('…')).toBe(true);
      expect(call.text.length * 28).toBeLessThanOrEqual(call.maxWidth!);
    }
  });
});

describe('sharePlanCard', () => {
  function stubBrowserEnvironment(options: {
    blob?: Blob | null;
    canShare?: boolean;
    shareImpl?: () => Promise<void>;
  }) {
    const mock = createMockCanvas();
    mock.canvas.toBlob = vi.fn((cb: BlobCallback) =>
      cb(options.blob === undefined ? new Blob(['png']) : options.blob),
    );

    const anchor = {
      href: '',
      download: '',
      click: vi.fn(),
      remove: vi.fn(),
    };

    const documentMock = {
      fonts: { ready: Promise.resolve() },
      createElement: vi.fn((tag: string) => {
        if (tag === 'canvas') return mock.canvas;
        if (tag === 'a') return anchor;
        throw new Error(`Unexpected tag: ${tag}`);
      }),
      body: {
        appendChild: vi.fn(),
      },
    };

    const navigatorMock = {
      canShare: vi.fn(() => Boolean(options.canShare)),
      share: vi.fn(options.shareImpl ?? (() => Promise.resolve())),
    };

    const createObjectURL = vi.fn(() => 'blob:mock-card');
    const revokeObjectURL = vi.fn();

    vi.stubGlobal('document', documentMock);
    vi.stubGlobal('navigator', navigatorMock);
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });

    return { anchor, navigatorMock, createObjectURL, revokeObjectURL };
  }

  it('returns "shared" when Web Share API supports files and succeeds', async () => {
    const { navigatorMock } = stubBrowserEnvironment({ canShare: true });

    const result = await sharePlanCard(
      SAMPLE_CARD,
      getShareCardCopy('en'),
      'https://norwegian-singles.app/en/plan/',
    );

    expect(result).toBe('shared');
    expect(navigatorMock.share).toHaveBeenCalledTimes(1);
  });

  it('returns "downloaded" when Web Share API is unavailable and triggers anchor download', async () => {
    const { anchor, createObjectURL, revokeObjectURL } = stubBrowserEnvironment(
      { canShare: false },
    );

    const result = await sharePlanCard(
      SAMPLE_CARD,
      getShareCardCopy('en'),
      'https://norwegian-singles.app/en/plan/',
    );

    expect(result).toBe('downloaded');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchor.download).toBe('norwegian-singles-plan.png');
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(anchor.remove).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-card');
  });

  it('returns "failed" when canvas blob generation returns null', async () => {
    stubBrowserEnvironment({ blob: null, canShare: false });

    const result = await sharePlanCard(
      SAMPLE_CARD,
      getShareCardCopy('en'),
      'https://norwegian-singles.app/en/plan/',
    );

    expect(result).toBe('failed');
  });

  it('returns "failed" when navigator.share rejects', async () => {
    stubBrowserEnvironment({
      canShare: true,
      shareImpl: () => Promise.reject(new Error('Share failed')),
    });

    const result = await sharePlanCard(
      SAMPLE_CARD,
      getShareCardCopy('en'),
      'https://norwegian-singles.app/en/plan/',
    );

    expect(result).toBe('failed');
  });

  it('copies a link after a recoverable native failure', async () => {
    const writeText = vi.fn();
    vi.stubGlobal('navigator', {
      share: vi.fn().mockRejectedValue(new Error()),
      clipboard: { writeText },
    });
    expect(await sharePlanLink('/plan')).toBe('clipboard');
    expect(writeText).toHaveBeenCalledWith('/plan');
  });
  it('leaves the clipboard unchanged when users dismiss the share sheet', async () => {
    const writeText = vi.fn();
    const share = vi.fn().mockRejectedValue({ name: 'AbortError' });
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
    expect(await sharePlanLink('/plan')).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
    stubBrowserEnvironment({ canShare: true, shareImpl: share });
    expect(
      await sharePlanCard(SAMPLE_CARD, getShareCardCopy('en'), '/plan'),
    ).toBe('cancelled');
  });
});
