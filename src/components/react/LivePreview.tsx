import {
  formatWeeklyDuration,
  formatVolumePercent,
} from '../../lib/weekly-volume';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { panelProps, tabIndexForKey, tabProps } from './tabs';
import { computeLivePreview } from '../../lib/live-preview';
import { trackEvent } from '../../lib/analytics';
import { formatWeeklyPlanLabel, useTranslations } from '../../i18n/ui';
import type { Locale, SubTMode, Unit, UserInput } from '../../types';
import './LivePreview.css';

export const LIVE_PREVIEW_COMPUTE_DEBOUNCE_MS = 600;
const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/jramosg';
const EQUIV_LABELS: Record<string, Record<Locale, string>> = {
  '42K': {
    en: 'Marathon',
    it: 'Maratona',
    'pt-BR': 'Maratona',
    es: 'Maratón',
    ko: '마라톤',
    de: 'Marathon',
    fr: 'Marathon',
  },
  '21K': {
    en: 'Half Marathon',
    it: 'Mezza maratona',
    'pt-BR': 'Meia maratona',
    es: 'Media Maratón',
    ko: '하프 마라톤',
    de: 'Halbmarathon',
    fr: 'Semi-marathon',
  },
  '15K': {
    en: '15K',
    it: '15K',
    'pt-BR': '15K',
    es: '15K',
    ko: '15K',
    de: '15K',
    fr: '15K',
  },
  '10K': {
    en: '10K',
    it: '10K',
    'pt-BR': '10K',
    es: '10K',
    ko: '10K',
    de: '10K',
    fr: '10K',
  },
  '5K': {
    en: '5K',
    it: '5K',
    'pt-BR': '5K',
    es: '5K',
    ko: '5K',
    de: '5K',
    fr: '5K',
  },
};

const SHORT_DAY_NAMES: Record<Locale, readonly string[]> = {
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  it: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
  'pt-BR': ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  ko: ['월', '화', '수', '목', '금', '토', '일'],
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  fr: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
};

export default function LivePreview({
  locale,
  input,
  distanceLabel,
  validHours,
  onSubTModeChange,
  onUnitChange,
  seoPage,
  submitting = false,
  onOpenFullPlan,
}: {
  locale: Locale;
  input: UserInput;
  distanceLabel: string;
  validHours: boolean;
  onSubTModeChange?: (mode: SubTMode) => void;
  onUnitChange: (unit: Unit) => void;
  seoPage?: string;
  submitting?: boolean;
  onOpenFullPlan?: () => void;
}) {
  const t = useTranslations(locale);
  const [localSubTMode, setLocalSubTMode] = useState<SubTMode>(
    input.subTMode === 'distance' ? 'distance' : 'time',
  );
  const activeSubTMode: SubTMode = onSubTModeChange
    ? input.subTMode === 'distance'
      ? 'distance'
      : 'time'
    : localSubTMode;
  const handleSubTModeChange = (mode: SubTMode) => {
    if (onSubTModeChange) onSubTModeChange(mode);
    else setLocalSubTMode(mode);
  };
  const livePreview = useMemo(
    () =>
      computeLivePreview(
        validHours
          ? { ...input, subTMode: activeSubTMode }
          : {
              ...input,
              weeklyHours: 6,
              raceTime: undefined,
              subTMode: activeSubTMode,
              thresholdPace: undefined,
            },
        locale,
      ),
    [activeSubTMode, input, locale, validHours],
  );
  const effectiveDistanceLabel = livePreview.isSample ? '5K' : distanceLabel;
  const prefix = useId();
  const displayUnitLabelId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const lastComputedKeyRef = useRef<string | null>(null);
  const [outputTab, setOutputTab] = useState<'nsa' | 'vdot'>('nsa');
  const [vdotSubTab, setVdotSubTab] = useState<'training' | 'equivalent'>(
    'training',
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
  }, []);

  const resolvedSeoPage =
    seoPage ??
    (typeof document === 'undefined'
      ? ''
      : document.documentElement.dataset.seoPage || window.location.pathname);

  useEffect(() => {
    if (livePreview.isSample) {
      lastComputedKeyRef.current = null;
      return;
    }

    const computeKey =
      livePreview.inputMode === 'threshold'
        ? `threshold|${livePreview.effectiveThresholdPace ?? ''}|${livePreview.effectiveThresholdPaceUnit ?? livePreview.unit}|${livePreview.weeklyPlan.hours}|${livePreview.unit}`
        : `${livePreview.effectiveRaceDistance}|${livePreview.effectiveRaceTime}|${livePreview.weeklyPlan.hours}|${livePreview.unit}`;
    if (lastComputedKeyRef.current === computeKey) return;

    const timer = setTimeout(() => {
      lastComputedKeyRef.current = computeKey;
      trackEvent('live_preview_compute', {
        locale,
        raceDistance:
          livePreview.inputMode === 'threshold'
            ? 'threshold'
            : livePreview.effectiveRaceDistance,
        weeklyHours: livePreview.weeklyPlan.hours,
        unit: livePreview.unit,
        seoPage: resolvedSeoPage,
      });
    }, LIVE_PREVIEW_COMPUTE_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [
    livePreview.effectiveRaceDistance,
    livePreview.effectiveRaceTime,
    livePreview.effectiveThresholdPace,
    livePreview.effectiveThresholdPaceUnit,
    livePreview.inputMode,
    livePreview.isSample,
    livePreview.unit,
    livePreview.weeklyPlan.hours,
    locale,
    resolvedSeoPage,
  ]);

  const handleOutputTabChange = (nextTab: 'nsa' | 'vdot') => {
    if (nextTab === outputTab) return;
    setOutputTab(nextTab);
    trackEvent('live_preview_tab_switch', {
      locale,
      tab: nextTab,
      subTab: nextTab === 'vdot' ? vdotSubTab : undefined,
      isSample: livePreview.isSample,
      seoPage: resolvedSeoPage,
    });
  };

  const handleVdotSubTabChange = (nextSubTab: 'training' | 'equivalent') => {
    if (nextSubTab === vdotSubTab) return;
    setVdotSubTab(nextSubTab);
    trackEvent('live_preview_tab_switch', {
      locale,
      tab: 'vdot',
      subTab: nextSubTab,
      isSample: livePreview.isSample,
      seoPage: resolvedSeoPage,
    });
  };

  const handleOpenFullPlanClick = () => {
    trackEvent('live_preview_cta_click', {
      locale,
      tab: outputTab,
      seoPage: resolvedSeoPage,
    });
    onOpenFullPlan?.();
  };

  const T = {
    en: {
      sampleBadge: 'Example',
      liveBadge: 'Live paces',
      tabNsa: 'Key sessions',
      tabVdot: 'VDOT Zones',
      outputTabsLabel: 'Live pace view',
      displayUnit: 'Workout display unit',
      easySession: '{minutes} min easy',
      doubleEasySession: '{morning} + {afternoon} min easy',
      ctaButton: 'Open full 7-day plan & exports',
      ctaCaption: 'All 7 days, watch exports, and printable schedule',
      supportPrompt: 'Helpful paces? Keep this calculator free',
      vdotTraining: 'Zones',
      vdotEquivalent: 'Equivalents',
      vdotEasy: 'Easy (E)',
      vdotMarathon: 'Marathon (M)',
      vdotThreshold: 'Threshold (T)',
      vdotInterval: 'Interval (I)',
      vdotRepetition: 'Repetition (R)',
      vdotOutOfRange:
        'This result is outside the usual VDOT range (30 to 85), so treat the numbers as rough.',
    },
    it: {
      sampleBadge: 'Esempio',
      liveBadge: 'Ritmi live',
      tabNsa: 'Sessioni chiave',
      tabVdot: 'Zone VDOT',
      outputTabsLabel: 'Vista ritmi live',
      displayUnit: 'Unità di visualizzazione allenamento',
      easySession: '{minutes} min corsa lenta',
      doubleEasySession: '{morning} + {afternoon} min lenta',
      ctaButton: 'Apri il piano 7 giorni ed esportazioni',
      ctaCaption: 'Tutti i 7 giorni, export per orologio e scheda stampabile',
      supportPrompt: 'Ritmi utili? Aiuta a tenere gratuito questo strumento',
      vdotTraining: 'Zone',
      vdotEquivalent: 'Equivalenze',
      vdotEasy: 'Lento (E)',
      vdotMarathon: 'Maratona (M)',
      vdotThreshold: 'Soglia (T)',
      vdotInterval: 'Intervallo (I)',
      vdotRepetition: 'Ripetizione (R)',
      vdotOutOfRange:
        "Questo risultato è fuori dall'intervallo abituale del VDOT (30 a 85), quindi considera i numeri indicativi.",
    },
    'pt-BR': {
      sampleBadge: 'Exemplo',
      liveBadge: 'Ritmos ao vivo',
      tabNsa: 'Treinos principais',
      tabVdot: 'Zonas VDOT',
      outputTabsLabel: 'Visualização de ritmos',
      displayUnit: 'Unidade de exibição do treino',
      easySession: '{minutes} min leve',
      doubleEasySession: '{morning} + {afternoon} min leve',
      ctaButton: 'Abrir plano de 7 dias e exportações',
      ctaCaption:
        'Todos os 7 dias, exportação para relógio e versão para impressão',
      supportPrompt: 'Ritmos úteis? Ajude a manter esta calculadora gratuita',
      vdotTraining: 'Zonas',
      vdotEquivalent: 'Equivalências',
      vdotEasy: 'Leve (E)',
      vdotMarathon: 'Maratona (M)',
      vdotThreshold: 'Limiar (T)',
      vdotInterval: 'Intervalado (I)',
      vdotRepetition: 'Repetição (R)',
      vdotOutOfRange:
        'Este resultado está fora da faixa usual de VDOT (30 a 85), então trate os números como aproximados.',
    },
    es: {
      sampleBadge: 'Ejemplo',
      liveBadge: 'Ritmos en vivo',
      tabNsa: 'Sesiones clave',
      tabVdot: 'Zonas VDOT',
      outputTabsLabel: 'Vista de ritmos en vivo',
      displayUnit: 'Unidad de visualización del entrenamiento',
      easySession: '{minutes} min fácil',
      doubleEasySession: '{morning} + {afternoon} min fácil',
      ctaButton: 'Abrir plan de 7 días y descargas',
      ctaCaption: 'Los 7 días, exportación al reloj y calendario imprimible',
      supportPrompt: '¿Te sirven los ritmos? Mantén gratis esta calculadora',
      vdotTraining: 'Zonas',
      vdotEquivalent: 'Equivalentes',
      vdotEasy: 'Fácil (E)',
      vdotMarathon: 'Maratón (M)',
      vdotThreshold: 'Umbral (T)',
      vdotInterval: 'Intervalo (I)',
      vdotRepetition: 'Repetición (R)',
      vdotOutOfRange:
        'Este resultado queda fuera del rango habitual de VDOT (30 a 85), así que toma los números como orientativos.',
    },
    ko: {
      sampleBadge: '예시',
      liveBadge: '실시간 페이스',
      tabNsa: '주요 훈련',
      tabVdot: 'VDOT 구역',
      outputTabsLabel: '실시간 페이스 보기',
      displayUnit: '운동 표시 단위',
      easySession: '{minutes}분 이지',
      doubleEasySession: '{morning} + {afternoon}분 이지',
      ctaButton: '전체 7일 플랜 및 내보내기 열기',
      ctaCaption: '7일 전체 일정, 워치 내보내기, 인쇄용 스케줄',
      supportPrompt: '페이스가 도움이 됐나요? 무료 계산기 유지 응원하기',
      vdotTraining: '훈련 구역',
      vdotEquivalent: '등가 기록',
      vdotEasy: '이지 (E)',
      vdotMarathon: '마라톤 (M)',
      vdotThreshold: '역치 (T)',
      vdotInterval: '인터벌 (I)',
      vdotRepetition: '반복 (R)',
      vdotOutOfRange:
        '이 기록은 일반적인 VDOT 범위(30~85)를 벗어나므로 수치를 대략적인 참고용으로만 봐 주세요.',
    },
    de: {
      sampleBadge: 'Beispiel',
      liveBadge: 'Live-Paces',
      tabNsa: 'Kerneinheiten',
      tabVdot: 'VDOT-Zonen',
      outputTabsLabel: 'Live-Pace-Ansicht',
      displayUnit: 'Anzeigeeinheit für Training',
      easySession: '{minutes} min locker',
      doubleEasySession: '{morning} + {afternoon} min locker',
      ctaButton: 'Kompletten 7-Tage-Plan & Exporte öffnen',
      ctaCaption: 'Alle 7 Tage, Uhr-Exporte und druckbarer Plan',
      supportPrompt: 'Hilfreiche Paces? Halte diesen Rechner kostenlos',
      vdotTraining: 'Zonen',
      vdotEquivalent: 'Äquivalente',
      vdotEasy: 'Locker (E)',
      vdotMarathon: 'Marathon (M)',
      vdotThreshold: 'Schwelle (T)',
      vdotInterval: 'Intervall (I)',
      vdotRepetition: 'Wiederholung (R)',
      vdotOutOfRange:
        'Dieses Ergebnis liegt außerhalb des üblichen VDOT-Bereichs (30 bis 85), nimm die Werte also nur als grobe Orientierung.',
    },
    fr: {
      sampleBadge: 'Exemple',
      liveBadge: 'Allures en direct',
      tabNsa: 'Séances clés',
      tabVdot: 'Zones VDOT',
      outputTabsLabel: "Vue d'allures en direct",
      displayUnit: "Unité d'affichage de l'entraînement",
      easySession: '{minutes} min facile',
      doubleEasySession: '{morning} + {afternoon} min facile',
      ctaButton: 'Ouvrir le plan 7 jours et exports',
      ctaCaption: 'Les 7 jours, exports montre et planning imprimable',
      supportPrompt: 'Allures utiles ? Aidez à garder cet outil gratuit',
      vdotTraining: 'Zones',
      vdotEquivalent: 'Équivalents',
      vdotEasy: 'Facile (E)',
      vdotMarathon: 'Marathon (M)',
      vdotThreshold: 'Seuil (T)',
      vdotInterval: 'Intervalle (I)',
      vdotRepetition: 'Répétition (R)',
      vdotOutOfRange:
        'Ce résultat est hors de la plage habituelle du VDOT (30 à 85), considère donc les chiffres comme approximatifs.',
    },
  }[locale];

  const formattedPlanLabel = formatWeeklyPlanLabel(
    livePreview.weeklyPlan.label,
    locale,
  );

  const thresholdPaceUnitSuffix =
    livePreview.effectiveThresholdPaceUnit === 'mile' ? '/mi' : '/km';
  const inputSummary =
    !livePreview.isSample &&
    livePreview.inputMode === 'threshold' &&
    livePreview.effectiveThresholdPace
      ? `${livePreview.effectiveThresholdPace}${thresholdPaceUnitSuffix} LT2`
      : `${livePreview.effectiveRaceTime} ${effectiveDistanceLabel}`;

  const planSummary =
    validHours && input.weeklyHours >= 9
      ? `${t('plan.weeklyTarget')} ${formatWeeklyDuration(input.weeklyHours * 60)}`
      : formattedPlanLabel;

  const badgeText = `${
    livePreview.isSample ? T.sampleBadge : T.liveBadge
  } · ${inputSummary} · ${planSummary} · ${livePreview.estimatedDistanceLabel}`;

  const shortDays = SHORT_DAY_NAMES[locale];

  return (
    <aside
      className="tf-output-panel surface-dark"
      aria-label={outputTab === 'nsa' ? T.tabNsa : T.tabVdot}
    >
      <div className="tf-output-body">
        <div className="tf-output-topbar">
          <span
            role="status"
            className={`tf-output-badge ${
              livePreview.isSample ? 'is-sample' : 'is-live'
            }`}
          >
            {badgeText}
            {validHours && input.weeklyHours >= 9 && (
              <>
                <br />
                {t('plan.summaryWeeklyTime')}{' '}
                {formatWeeklyDuration(livePreview.volume.totalMinutes)} · Sub-T{' '}
                {livePreview.volume.subTMinutes} min (
                {formatVolumePercent(livePreview.volume.subTPercent, locale)}%)
                {livePreview.volume.xMinutes > 0 && (
                  <>
                    <br />X {livePreview.volume.xMinutes} min ·{' '}
                    {t('plan.quality')}{' '}
                    {formatVolumePercent(
                      livePreview.volume.qualityPercent,
                      locale,
                    )}
                    %
                  </>
                )}
              </>
            )}
          </span>

          <div
            className="tf-output-tabs"
            role="tablist"
            aria-label={T.outputTabsLabel}
          >
            {(['nsa', 'vdot'] as const).map((id, i) => (
              <button
                key={id}
                type="button"
                ref={(el) => {
                  refs.current[i] = el;
                }}
                {...tabProps(prefix, id, outputTab)}
                className={
                  'tf-output-tab' + (outputTab === id ? ' is-active' : '')
                }
                onClick={() => handleOutputTabChange(id)}
                onKeyDown={(event) => {
                  const next = tabIndexForKey(event.key, i, 2);
                  if (next === null) return;
                  event.preventDefault();
                  handleOutputTabChange(next === 0 ? 'nsa' : 'vdot');
                  refs.current[next]?.focus();
                }}
              >
                {id === 'nsa' ? T.tabNsa : T.tabVdot}
              </button>
            ))}
          </div>
        </div>
        <div className="tf-output-head">
          <div className="tf-output-title-row">
            <h3 className="tf-output-title">
              {outputTab === 'nsa' ? T.tabNsa : T.tabVdot}
            </h3>
            {outputTab === 'nsa' && (
              <div
                className="tf-vdot-subtabs"
                role="group"
                aria-label={t('schedule.subTModeAria')}
              >
                {(
                  [
                    { value: 'time' as const, label: t('schedule.subTTime') },
                    {
                      value: 'distance' as const,
                      label: t('schedule.subTDistance'),
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={activeSubTMode === opt.value}
                    className={`tf-vdot-subtab ${
                      activeSubTMode === opt.value ? 'is-active' : ''
                    }`}
                    onClick={() => handleSubTModeChange(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            {outputTab === 'vdot' && livePreview.vdot && (
              <div className="tf-vdot-meta">
                <span className="tf-vdot-pill">
                  VDOT <strong>{livePreview.vdot.vdot}</strong>
                </span>
                <div
                  className="tf-vdot-subtabs"
                  role="group"
                  aria-label={T.tabVdot}
                >
                  <button
                    type="button"
                    aria-pressed={vdotSubTab === 'training'}
                    className={`tf-vdot-subtab ${
                      vdotSubTab === 'training' ? 'is-active' : ''
                    }`}
                    onClick={() => handleVdotSubTabChange('training')}
                  >
                    {T.vdotTraining}
                  </button>
                  <button
                    type="button"
                    aria-pressed={vdotSubTab === 'equivalent'}
                    className={`tf-vdot-subtab ${
                      vdotSubTab === 'equivalent' ? 'is-active' : ''
                    }`}
                    onClick={() => handleVdotSubTabChange('equivalent')}
                  >
                    {T.vdotEquivalent}
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="tf-output-display-unit">
            <span
              className="tf-output-display-unit-label"
              id={displayUnitLabelId}
            >
              {T.displayUnit}
            </span>
            <div
              className="unit-toggle tf-output-unit-toggle"
              role="group"
              aria-labelledby={displayUnitLabelId}
            >
              {(['km', 'mile'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={livePreview.unit === u}
                  className={`unit-toggle-btn ${
                    livePreview.unit === u ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    if (u === livePreview.unit) return;
                    onUnitChange(u);
                  }}
                >
                  {u === 'km' ? 'km' : 'mi'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div
          {...panelProps(prefix, 'nsa', outputTab)}
          className="tf-session-list"
        >
          {livePreview.weekSessions.map((row) => {
            const dayLabel = shortDays[row.dayIndex] ?? '';
            const detailText =
              row.kind === 'subT'
                ? t('plan.totalMinutes').replace(
                    '{minutes}',
                    String(row.totalDurationMin),
                  )
                : null;
            const easyTitle = row.doubleDurationsMin
              ? T.doubleEasySession
                  .replace('{morning}', String(row.doubleDurationsMin[0]))
                  .replace('{afternoon}', String(row.doubleDurationsMin[1]))
              : T.easySession.replace(
                  '{minutes}',
                  String(row.totalDurationMin),
                );

            return (
              <div
                className="tf-session-card"
                key={`${row.dayIndex}-${row.part}`}
              >
                <span className="tf-session-day">
                  {dayLabel}
                  {row.part && (
                    <>
                      <br />
                      {t(`plan.${row.part}`)}
                    </>
                  )}
                </span>
                <div className="tf-session-main">
                  {row.kind === 'subT' ? (
                    <>
                      <strong>
                        {row.repDistanceLabel
                          ? `${row.reps} × ${row.repDistanceLabel}`
                          : `${row.reps} × ${row.repDurationMin} min`}
                      </strong>
                      {detailText && (
                        <span className="tf-session-detail">
                          ({detailText})
                        </span>
                      )}
                    </>
                  ) : (
                    <strong>
                      {row.kind === 'x'
                        ? `X · ${row.reps ?? 18} × 45/15 · 55 min`
                        : easyTitle}
                    </strong>
                  )}
                </div>
                <div className="tf-session-pace-wrap">
                  <em className="tf-session-pace">{row.paceWithUnit}</em>
                  <span className="tf-session-speed">{row.treadmillSpeed}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div
          {...panelProps(prefix, 'vdot', outputTab)}
          className="tf-vdot-panel"
        >
          {livePreview.vdot && !livePreview.vdot.inTableRange && (
            <p className="tf-vdot-note">{T.vdotOutOfRange}</p>
          )}
          {livePreview.vdot && vdotSubTab === 'training' && (
            <div className="tf-vdot-rows">
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotEasy}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.easyRange}
                </em>
              </div>
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotMarathon}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.marathon}
                </em>
              </div>
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotThreshold}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.threshold}
                </em>
              </div>
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotInterval}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.interval}
                </em>
              </div>
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotRepetition}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.repetition}
                </em>
              </div>
            </div>
          )}

          {livePreview.vdot && vdotSubTab === 'equivalent' && (
            <div className="tf-vdot-rows">
              {livePreview.vdot.raceEquivalents.map((eq) => (
                <div className="tf-vdot-row" key={eq.distance}>
                  <span className="tf-vdot-label">
                    {EQUIV_LABELS[eq.distance][locale]}
                  </span>
                  <div className="tf-vdot-equiv-values">
                    <span className="tf-vdot-equiv-time">{eq.time}</span>
                    <em className="tf-session-pace">{eq.paceWithUnit}</em>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="tf-output-footer">
        <div className="tf-output-cta-group">
          <button
            type="button"
            className="tf-output-cta-btn"
            disabled={submitting}
            onClick={handleOpenFullPlanClick}
          >
            <span>{submitting ? '...' : T.ctaButton}</span>
            {!submitting && (
              <svg
                aria-hidden="true"
                className="tf-output-cta-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            )}
          </button>
          <p className="tf-output-cta-caption">{T.ctaCaption}</p>
        </div>

        <div
          className="tf-output-support"
          data-monetization-block="live-preview-support"
          data-placement="live-preview"
        >
          <span className="tf-output-support-copy">
            <svg
              aria-hidden="true"
              className="tf-output-support-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
              <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
            </svg>
            <span>{T.supportPrompt}</span>
          </span>
          <a
            className="tf-output-support-link"
            href={BUY_ME_A_COFFEE_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-monetization="support"
            data-placement="live-preview"
            data-item="buy-me-a-coffee"
          >
            {t('support.floatingButton')}
          </a>
        </div>
      </div>
    </aside>
  );
}
