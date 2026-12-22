import { useId, useState, useRef, useMemo } from 'react';
import { panelProps, tabIndexForKey, tabProps } from './tabs';
import { computeLivePreview } from '../../lib/live-preview';
import { formatWeeklyPlanLabel, useTranslations } from '../../i18n/ui';
import type { Locale, SubTMode, UserInput } from '../../types';
import './LivePreview.css';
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
}: {
  locale: Locale;
  input: UserInput;
  distanceLabel: string;
  validHours: boolean;
  onSubTModeChange?: (mode: SubTMode) => void;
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
            },
      ),
    [activeSubTMode, input, validHours],
  );
  const effectiveDistanceLabel = livePreview.isSample ? '5K' : distanceLabel;
  const prefix = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const [outputTab, setOutputTab] = useState<'nsa' | 'vdot'>('nsa');
  const [vdotSubTab, setVdotSubTab] = useState<'training' | 'equivalent'>(
    'training',
  );
  const T = {
    en: {
      sampleBadge: 'Example',
      liveBadge: 'Live paces',
      tabNsa: 'Key sessions',
      tabVdot: 'VDOT Zones',
      outputTabsLabel: 'Live pace view',
      easySession: '{minutes} min easy',
      doubleEasySession: '{morning} + {afternoon} min easy',
      liveFooter: 'Updates live as you type or switch km / mi',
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
      easySession: '{minutes} min corsa lenta',
      doubleEasySession: '{morning} + {afternoon} min lenta',
      liveFooter: 'Si aggiorna dal vivo digitando o cambiando km / mi',
      vdotTraining: 'Zone',
      vdotEquivalent: 'Equivalenze',
      vdotEasy: 'Lento (E)',
      vdotMarathon: 'Maratona (M)',
      vdotThreshold: 'Soglia (T)',
      vdotInterval: 'Intervallo (I)',
      vdotRepetition: 'Ripetizione (R)',
      vdotOutOfRange:
        'Questo risultato è fuori dall’intervallo abituale del VDOT (30 a 85), quindi considera i numeri indicativi.',
    },
    'pt-BR': {
      sampleBadge: 'Exemplo',
      liveBadge: 'Ritmos ao vivo',
      tabNsa: 'Treinos principais',
      tabVdot: 'Zonas VDOT',
      outputTabsLabel: 'Visualização de ritmos',
      easySession: '{minutes} min leve',
      doubleEasySession: '{morning} + {afternoon} min leve',
      liveFooter: 'Atualiza ao vivo ao digitar ou trocar km / mi',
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
      easySession: '{minutes} min fácil',
      doubleEasySession: '{morning} + {afternoon} min fácil',
      liveFooter: 'Se actualiza al instante al escribir o cambiar km / mi',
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
      easySession: '{minutes}분 이지',
      doubleEasySession: '{morning} + {afternoon}분 이지',
      liveFooter: '입력하거나 km / mi를 바꾸면 즉시 업데이트됩니다',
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
      easySession: '{minutes} min locker',
      doubleEasySession: '{morning} + {afternoon} min locker',
      liveFooter: 'Aktualisiert live beim Tippen oder Wechseln von km / mi',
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
      easySession: '{minutes} min facile',
      doubleEasySession: '{morning} + {afternoon} min facile',
      liveFooter: 'Mise à jour en direct en tapant ou en changeant km / mi',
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

  const badgeText = `${
    livePreview.isSample ? T.sampleBadge : T.liveBadge
  } · ${livePreview.effectiveRaceTime} ${effectiveDistanceLabel} · ${formattedPlanLabel}`;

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
                onClick={() => setOutputTab(id)}
                onKeyDown={(event) => {
                  const next = tabIndexForKey(event.key, i, 2);
                  if (next === null) return;
                  event.preventDefault();
                  setOutputTab(next === 0 ? 'nsa' : 'vdot');
                  refs.current[next]?.focus();
                }}
              >
                {id === 'nsa' ? T.tabNsa : T.tabVdot}
              </button>
            ))}
          </div>
        </div>
        <div className="tf-output-head">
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
                  onClick={() => setVdotSubTab('training')}
                >
                  {T.vdotTraining}
                </button>
                <button
                  type="button"
                  aria-pressed={vdotSubTab === 'equivalent'}
                  className={`tf-vdot-subtab ${
                    vdotSubTab === 'equivalent' ? 'is-active' : ''
                  }`}
                  onClick={() => setVdotSubTab('equivalent')}
                >
                  {T.vdotEquivalent}
                </button>
              </div>
            </div>
          )}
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
              <div className="tf-session-card" key={row.dayIndex}>
                <span className="tf-session-day">{dayLabel}</span>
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
                    <strong>{easyTitle}</strong>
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

      <p className="tf-output-footer">{T.liveFooter}</p>
    </aside>
  );
}
