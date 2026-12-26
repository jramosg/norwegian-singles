/**
 * Share card — renders a branded PNG of the user's training paces entirely
 * client-side with the Canvas API (no dependencies). Every card carries the
 * site URL, so a user posting it to Instagram / WhatsApp / Strava effectively
 * advertises the app for free.
 */

import type { Locale } from '../types';
import { useTranslations } from '../i18n/ui';

/** One pace row on the card. */
export interface PlanCardRow {
  label: string;
  value: string;
  /** Accent color for the value + dot (hex). */
  color: string;
}

/** One day cell on the card's weekly schedule strip. */
export interface PlanCardScheduleDay {
  dayShort: string;
  label: string;
  kind: 'rest' | 'easy' | 'double' | 'subT';
}

export interface PlanCardData {
  /** Weekly plan tier label, e.g. "6h · Intermediate". */
  planLabel: string;
  /** Formatted 5K time, e.g. "19:30". */
  fiveKLabel: string;
  /** Unit label, e.g. "min/km". */
  unitLabel: string;
  rows: PlanCardRow[];
  /** Optional customized 7-day schedule in display order (respects weekStart & swaps). */
  schedule?: PlanCardScheduleDay[];
  /** Optional schedule section title. */
  scheduleTitle?: string;
}

const W = 1080;
const H = 1350;

const COLORS = {
  bgTop: '#f2f5f8',
  bgBottom: '#e7eef4',
  surface: '#ffffff',
  border: 'rgba(13, 34, 54, 0.1)',
  textPrimary: '#0d2236',
  textSecondary: '#3d4f62',
  textMuted: '#56677a',
  accent: '#c8102e',
};

const FONT = `'Schibsted Grotesk Variable', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif`;
const MONO = FONT;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawNordicFlagBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 8,
): void {
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();

  // Red field
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(x, y, w, h);

  // White Nordic cross (Norwegian flag 22:16 proportions)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y + (h * 6) / 16, w, (h * 4) / 16);
  ctx.fillRect(x + (w * 6) / 22, y, (w * 4) / 22, h);

  // Deep fjord ink / navy cross
  ctx.fillStyle = '#0d2236';
  ctx.fillRect(x, y + (h * 7) / 16, w, (h * 2) / 16);
  ctx.fillRect(x + (w * 7) / 22, y, (w * 2) / 22, h);

  ctx.restore();

  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, radius);
  ctx.stroke();
}

function clampLabel(
  ctx: CanvasRenderingContext2D,
  label: string,
  maxWidth: number,
): string {
  if (ctx.measureText(label).width <= maxWidth) return label;
  const ellipsis = '…';
  let end = label.length;
  while (end > 0) {
    const candidate = `${label.slice(0, end).trimEnd()}${ellipsis}`;
    if (ctx.measureText(candidate).width <= maxWidth) return candidate;
    end -= 1;
  }
  return ellipsis;
}

const T = {
  es: {
    subtitle: 'Mis ritmos sub-umbral',
    fiveK: '5K',
    tagline: 'Calcula los tuyos gratis en',
  },
  en: {
    subtitle: 'My sub-threshold paces',
    fiveK: '5K',
    tagline: 'Calculate yours free at',
  },
  it: {
    subtitle: 'I miei ritmi sotto soglia',
    fiveK: '5K',
    tagline: 'Calcola gratis i tuoi ritmi su',
  },
  'pt-BR': {
    subtitle: 'Meus ritmos sub-limiar',
    fiveK: '5K',
    tagline: 'Calcule seus ritmos grátis em',
  },
  ko: {
    subtitle: '내 서브스레숄드 페이스',
    fiveK: '5K',
    tagline: '무료로 계산하기',
  },
  de: {
    subtitle: 'Meine Sub-Threshold-Paces',
    fiveK: '5K',
    tagline: 'Kostenlos berechnen auf',
  },
  fr: {
    subtitle: 'Mes allures sous-seuil',
    fiveK: '5K',
    tagline: 'Calculez les vôtres gratuitement sur',
  },
} as const;

/** Draw the card onto a 1080×1350 canvas. */
export function renderPlanCard(
  canvas: HTMLCanvasElement,
  data: PlanCardData,
  locale: Locale,
): void {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const t = T[locale];

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, COLORS.bgTop);
  bg.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Accent glow top-left
  const glow = ctx.createRadialGradient(180, 120, 0, 180, 120, 720);
  glow.addColorStop(0, 'rgba(200, 16, 46, 0.08)');
  glow.addColorStop(1, 'rgba(200, 16, 46, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const pad = 90;

  // Header: Nordic flag badge + wordmark
  drawNordicFlagBadge(ctx, pad, 126, 66, 48);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText('NORWEGIAN SINGLES', pad + 88, 168);

  // Subtitle
  ctx.fillStyle = COLORS.textSecondary;
  ctx.font = `400 36px ${FONT}`;
  ctx.fillText(t.subtitle, pad, 235);

  // Divider
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, 285);
  ctx.lineTo(W - pad, 285);
  ctx.stroke();

  // Plan tier + 5K chip
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = `700 46px ${FONT}`;
  ctx.fillText(data.planLabel, pad, 360);

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(`${t.fiveK}  `, pad, 415);
  const fiveKLabelW = ctx.measureText(`${t.fiveK}  `).width;
  ctx.fillStyle = COLORS.textSecondary;
  ctx.font = `700 34px ${MONO}`;
  ctx.fillText(data.fiveKLabel, pad + fiveKLabelW, 415);

  // Pace panel
  const hasSchedule = Boolean(data.schedule && data.schedule.length === 7);
  const panelX = pad;
  const panelY = hasSchedule ? 445 : 470;
  const panelW = W - pad * 2;
  const rowH = hasSchedule ? 96 : 122;
  const panelPadY = hasSchedule ? 16 : 20;
  const panelH = data.rows.length * rowH + panelPadY * 2;
  ctx.fillStyle = COLORS.surface;
  roundRect(ctx, panelX, panelY, panelW, panelH, 36);
  ctx.fill();
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  data.rows.forEach((row, i) => {
    const cy = panelY + panelPadY + i * rowH + rowH / 2;
    const innerX = panelX + 56;
    const rightX = panelX + panelW - 56;

    // colored dot
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(innerX + 9, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    // Measure right-aligned value + unit before drawing label so localized
    // labels never overlap pace values.
    ctx.font = `300 ${hasSchedule ? 26 : 30}px ${FONT}`;
    const unitW = ctx.measureText(` ${data.unitLabel}`).width;
    ctx.font = `800 ${hasSchedule ? 46 : 52}px ${MONO}`;
    const valueW = ctx.measureText(row.value).width;

    const labelX = innerX + 44;
    const minGap = 24;
    const maxLabelWidth = Math.max(
      80,
      rightX - unitW - valueW - minGap - labelX,
    );

    // label
    ctx.fillStyle = COLORS.textPrimary;
    ctx.font = `600 ${hasSchedule ? 36 : 40}px ${FONT}`;
    ctx.textBaseline = 'middle';
    const labelText = clampLabel(ctx, row.label, maxLabelWidth);
    ctx.fillText(labelText, labelX, cy, maxLabelWidth);

    // value (right-aligned) + unit
    ctx.textAlign = 'right';
    ctx.font = `300 ${hasSchedule ? 26 : 30}px ${FONT}`;
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText(` ${data.unitLabel}`, rightX, cy + 1);
    ctx.font = `800 ${hasSchedule ? 46 : 52}px ${MONO}`;
    ctx.fillStyle = row.color;
    ctx.fillText(row.value, rightX - unitW, cy);
    ctx.textAlign = 'left';

    // row divider
    if (i < data.rows.length - 1) {
      ctx.strokeStyle = COLORS.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerX, panelY + panelPadY + (i + 1) * rowH);
      ctx.lineTo(panelX + panelW - 56, panelY + panelPadY + (i + 1) * rowH);
      ctx.stroke();
    }
  });

  // Optional customized weekly schedule strip
  if (hasSchedule && data.schedule) {
    const schedY = panelY + panelH + 28;
    const schedH = 192;
    ctx.fillStyle = COLORS.surface;
    roundRect(ctx, panelX, schedY, panelW, schedH, 32);
    ctx.fill();
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    if (data.scheduleTitle) {
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = `600 24px ${FONT}`;
      ctx.fillText(data.scheduleTitle.toUpperCase(), panelX + 36, schedY + 42);
    }

    const colW = (panelW - 40) / 7;
    const baseColY = data.scheduleTitle ? schedY + 86 : schedY + 64;
    data.schedule.forEach((day, idx) => {
      const cx = panelX + 20 + colW * idx + colW / 2;
      const dotColor =
        day.kind === 'subT'
          ? '#f59e0b'
          : day.kind === 'rest'
            ? '#52525b'
            : '#22c55e';

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.textSecondary;
      ctx.font = `600 24px ${FONT}`;
      ctx.fillText(day.dayShort, cx, baseColY);

      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(cx, baseColY + 34, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle =
        day.kind === 'rest' ? COLORS.textMuted : COLORS.textPrimary;
      ctx.font = `600 22px ${MONO}`;
      ctx.fillText(day.label, cx, baseColY + 68, colW - 8);
    });
    ctx.textAlign = 'left';
  }

  // Footer
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `400 32px ${FONT}`;
  ctx.fillText(t.tagline, W / 2, H - 110);
  ctx.fillStyle = COLORS.accent;
  ctx.font = `800 46px ${FONT}`;
  ctx.fillText('norwegian-singles.app', W / 2, H - 55);
  ctx.textAlign = 'left';
}

/** Render to a PNG Blob. */
export function planCardBlob(
  data: PlanCardData,
  locale: Locale,
): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  renderPlanCard(canvas, data, locale);
  return new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
}

/**
 * Share the card as an image file (Web Share API) where supported, otherwise
 * download it. Cancellation leaves the UI unchanged.
 */
export async function sharePlanCard(
  data: PlanCardData,
  locale: Locale,
  shareUrl: string,
): Promise<'shared' | 'downloaded' | 'failed' | 'cancelled'> {
  try {
    // Web fonts must be ready before drawing or the canvas falls back to serif.
    if (document.fonts?.ready) await document.fonts.ready;
    const blob = await planCardBlob(data, locale);
    if (!blob) return 'failed';

    const file = new File([blob], 'norwegian-singles-plan.png', {
      type: 'image/png',
    });

    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };
    if (nav.canShare?.({ files: [file] })) {
      await nav.share({
        files: [file],
        url: shareUrl,
        title: 'Norwegian Singles',
        text: useTranslations(locale)('share.caption'),
      });
      return 'shared';
    }

    // Fallback: trigger a download.
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
    return 'downloaded';
  } catch (err) {
    return isAbortError(err) ? 'cancelled' : 'failed';
  }
}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: unknown }).name === 'AbortError'
  );
}

export async function sharePlanLink(url: string) {
  if (navigator.share) {
    try {
      await navigator.share({ url });
      return 'native';
    } catch (error) {
      if (isAbortError(error)) return 'cancelled';
    }
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
  } else {
    const input = document.createElement('textarea');
    input.value = url;
    input.setAttribute('readonly', '');
    input.style.position = 'absolute';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
  }
  return 'clipboard';
}
