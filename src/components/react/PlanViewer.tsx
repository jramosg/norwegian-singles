/**
 * PlanViewer: React island
 * Displays the weekly training plan, paces, and taper reference.
 */

import React, { useState, useEffect } from 'react';
import type { SavedPlan, Locale, TrainingPaces, WorkoutLog } from '../../types';
import {
  formatWeeklyPlanLabel,
  useTranslations,
  type TranslationKey,
} from '../../i18n/ui';
import { localizeMarathonBuildText } from '../../i18n/marathon-build';
import TrueLabsCard from './TrueLabsCard';
import ProgressTab from './ProgressTab';
import { loadPlanWithStatus, savePlan } from '../../lib/storage';
import PlanErrorBoundary from './PlanErrorBoundary';
import { createPlan } from '../../lib/plan-generator';
import { encodePlanInput, decodePlanInput } from '../../lib/plan-url';
import {
  getIsoWeekKey,
  getMarathonWeekAdherence,
  getWeekAdherence,
  inputsMatch,
  toggleMarathonWorkout,
  toggleWeekWorkout,
} from '../../lib/training-log';
import { sharePlanCard, type PlanCardData } from '../../lib/share-card';
import { trackEvent } from '../../lib/analytics';
import { formatPace } from '../../lib/paces';
import {
  DAYS_OF_WEEK,
  getPlanByHours,
  getNextPlan,
  PLAN_HOURS,
} from '../../lib/training-plans';
import type {
  DaySession,
  SubTSession,
  DoubleDaySession,
  PlanHours,
} from '../../lib/training-plans';
import {
  TAPER_10K,
  REVERSE_TAPER_10K,
  TAPER_HALF,
  REVERSE_TAPER_HALF,
} from '../../lib/tapering';
import {
  MARATHON_BUILD,
  parseIsoDate,
  getBuildStartDate,
  getWeekStartDate,
  getCurrentBuildWeek,
  getWeeksToMarathon,
  getMarathonSpecificDurationMin,
} from '../../lib/marathon-build';
import type { MarathonBuildDay } from '../../lib/marathon-build';

interface Props {
  locale: Locale;
}

const DAY_LABELS: Record<string, Record<Locale, string>> = {
  monday: {
    en: 'Monday',
    it: 'Lunedì',
    'pt-BR': 'Segunda-feira',
    es: 'Lunes',
    ko: '월요일',
    de: 'Montag',
    fr: 'Lundi',
  },
  tuesday: {
    en: 'Tuesday',
    it: 'Martedì',
    'pt-BR': 'Terça-feira',
    es: 'Martes',
    ko: '화요일',
    de: 'Dienstag',
    fr: 'Mardi',
  },
  wednesday: {
    en: 'Wednesday',
    it: 'Mercoledì',
    'pt-BR': 'Quarta-feira',
    es: 'Miércoles',
    ko: '수요일',
    de: 'Mittwoch',
    fr: 'Mercredi',
  },
  thursday: {
    en: 'Thursday',
    it: 'Giovedì',
    'pt-BR': 'Quinta-feira',
    es: 'Jueves',
    ko: '목요일',
    de: 'Donnerstag',
    fr: 'Jeudi',
  },
  friday: {
    en: 'Friday',
    it: 'Venerdì',
    'pt-BR': 'Sexta-feira',
    es: 'Viernes',
    ko: '금요일',
    de: 'Freitag',
    fr: 'Vendredi',
  },
  saturday: {
    en: 'Saturday',
    it: 'Sabato',
    'pt-BR': 'Sábado',
    es: 'Sábado',
    ko: '토요일',
    de: 'Samstag',
    fr: 'Samedi',
  },
  sunday: {
    en: 'Sunday',
    it: 'Domenica',
    'pt-BR': 'Domingo',
    es: 'Domingo',
    ko: '일요일',
    de: 'Sonntag',
    fr: 'Dimanche',
  },
};

type RecoveryReason =
  'invalid-link' | 'invalid-link-fallback' | 'corrupt-storage';

const PLAN_QUERY_KEYS = ['d', 'rt', 'cd', 'cu', 't5', 't10', 'h', 'u', 'm'];

const RECOVERY_COPY: Record<
  Locale,
  {
    invalidLinkTitle: string;
    invalidLinkBody: string;
    invalidLinkFallbackTitle: string;
    invalidLinkFallbackBody: string;
    corruptStorageTitle: string;
    corruptStorageBody: string;
    createNew: string;
  }
> = {
  en: {
    invalidLinkTitle: 'This plan link could not be loaded',
    invalidLinkBody:
      'Some details in the shared link were invalid or incomplete. Create a new plan to continue.',
    invalidLinkFallbackTitle: 'This plan link could not be loaded',
    invalidLinkFallbackBody:
      'Some details in the shared link were invalid, so we restored your saved plan instead.',
    corruptStorageTitle: 'Your saved plan had to be reset',
    corruptStorageBody:
      'The plan saved in this browser was incomplete or corrupted and has been cleared. Create a new plan to continue.',
    createNew: 'Create a new plan',
  },
  es: {
    invalidLinkTitle: 'No se pudo cargar este enlace del plan',
    invalidLinkBody:
      'Algunos datos del enlace compartido no son válidos o están incompletos. Crea un nuevo plan para continuar.',
    invalidLinkFallbackTitle: 'No se pudo cargar este enlace del plan',
    invalidLinkFallbackBody:
      'Algunos datos del enlace compartido no son válidos, así que restauramos tu plan guardado.',
    corruptStorageTitle: 'Tuvimos que restablecer tu plan guardado',
    corruptStorageBody:
      'El plan guardado en este navegador estaba incompleto o dañado y se eliminó. Crea un nuevo plan para continuar.',
    createNew: 'Crear un nuevo plan',
  },
  ko: {
    invalidLinkTitle: '이 플랜 링크를 불러올 수 없습니다',
    invalidLinkBody:
      '공유된 링크의 일부 정보가 올바르지 않거나 누락되었습니다. 새 플랜을 만들어 계속 진행해 주세요.',
    invalidLinkFallbackTitle: '이 플랜 링크를 불러올 수 없습니다',
    invalidLinkFallbackBody:
      '공유된 링크의 일부 정보가 올바르지 않아 저장된 플랜을 대신 불러왔습니다.',
    corruptStorageTitle: '저장된 플랜을 초기화해야 했습니다',
    corruptStorageBody:
      '이 브라우저에 저장된 플랜 데이터가 손상되었거나 불완전하여 삭제되었습니다. 새 플랜을 만들어 계속 진행해 주세요.',
    createNew: '새 플랜 만들기',
  },
  de: {
    invalidLinkTitle: 'Dieser Plan-Link konnte nicht geladen werden',
    invalidLinkBody:
      'Einige Angaben im geteilten Link waren ungültig oder unvollständig. Erstelle einen neuen Plan, um fortzufahren.',
    invalidLinkFallbackTitle: 'Dieser Plan-Link konnte nicht geladen werden',
    invalidLinkFallbackBody:
      'Einige Angaben im geteilten Link waren ungültig, daher wurde stattdessen dein gespeicherter Plan geladen.',
    corruptStorageTitle: 'Dein gespeicherter Plan musste zurückgesetzt werden',
    corruptStorageBody:
      'Der in diesem Browser gespeicherte Plan war unvollständig oder beschädigt und wurde gelöscht. Erstelle einen neuen Plan, um fortzufahren.',
    createNew: 'Neuen Plan erstellen',
  },
  fr: {
    invalidLinkTitle: 'Impossible de charger ce lien de plan',
    invalidLinkBody:
      'Certaines informations du lien partagé étaient invalides ou incomplètes. Créez un nouveau plan pour continuer.',
    invalidLinkFallbackTitle: 'Impossible de charger ce lien de plan',
    invalidLinkFallbackBody:
      'Certaines informations du lien partagé étaient invalides, nous avons donc restauré votre plan enregistré.',
    corruptStorageTitle: 'Votre plan enregistré a dû être réinitialisé',
    corruptStorageBody:
      'Le plan enregistré dans ce navigateur était incomplet ou corrompu et a été effacé. Créez un nouveau plan pour continuer.',
    createNew: 'Créer un nouveau plan',
  },
  it: {
    invalidLinkTitle: 'Impossibile caricare questo link del piano',
    invalidLinkBody:
      'Alcuni dati nel link condiviso non erano validi o erano incompleti. Crea un nuovo piano per continuare.',
    invalidLinkFallbackTitle: 'Impossibile caricare questo link del piano',
    invalidLinkFallbackBody:
      'Alcuni dati nel link condiviso non erano validi, quindi abbiamo ripristinato il tuo piano salvato.',
    corruptStorageTitle: 'Il tuo piano salvato è stato ripristinato',
    corruptStorageBody:
      'Il piano salvato in questo browser era incompleto o danneggiato ed è stato rimosso. Crea un nuovo piano per continuare.',
    createNew: 'Crea un nuovo piano',
  },
  'pt-BR': {
    invalidLinkTitle: 'Não foi possível carregar este link do plano',
    invalidLinkBody:
      'Algumas informações do link compartilhado eram inválidas ou incompletas. Crie um novo plano para continuar.',
    invalidLinkFallbackTitle: 'Não foi possível carregar este link do plano',
    invalidLinkFallbackBody:
      'Algumas informações do link compartilhado eram inválidas, então restauramos seu plano salvo.',
    corruptStorageTitle: 'Seu plano salvo precisou ser redefinido',
    corruptStorageBody:
      'O plano salvo neste navegador estava incompleto ou corrompido e foi limpo. Crie um novo plano para continuar.',
    createNew: 'Criar um novo plano',
  },
};

function isTrueLabsPreview() {
  return import.meta.env.DEV && window.location.hash === '#preview-truelabs';
}

export default function PlanViewer({ locale }: Props) {
  return (
    <PlanErrorBoundary locale={locale}>
      <PlanViewerContent locale={locale} />
    </PlanErrorBoundary>
  );
}

function PlanViewerContent({ locale }: Props) {
  const t = useTranslations(locale);
  const planLabel = (label: string) => formatWeeklyPlanLabel(label, locale);
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [unit, setUnit] = useState<'km' | 'mile'>('km');
  const [tab, setTab] = useState<
    'week' | 'paces' | 'taper' | 'progress' | 'marathon'
  >('week');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  const [recoveryReason, setRecoveryReason] = useState<RecoveryReason | null>(
    null,
  );

  useEffect(() => {
    // Prefer a plan encoded in the URL (shared / bookmarked link), then fall
    // back to the locally cached plan. Preserve local history when the URL
    // matches the saved plan.
    const params = new URLSearchParams(window.location.search);
    const hasPlanParams = PLAN_QUERY_KEYS.some((key) => params.has(key));
    const fromUrl = decodePlanInput(params);
    const loaded = loadPlanWithStatus();
    const existing = loaded.plan;

    let saved: SavedPlan | null = null;
    let urlSucceeded = false;
    let urlFailed = hasPlanParams && !fromUrl;
    let droppedInvalidMarathonParam = false;

    if (fromUrl) {
      if (existing && inputsMatch(fromUrl, existing.input)) {
        saved = {
          ...existing,
          input: { ...existing.input, unit: fromUrl.unit },
        };
        if (!isTrueLabsPreview() && fromUrl.unit !== existing.input.unit) {
          setStorageWarning(!savePlan(saved));
        }
        urlSucceeded = true;
        droppedInvalidMarathonParam = params.has('m') && !fromUrl.marathonDate;
      } else {
        try {
          saved = createPlan(fromUrl);
          if (!isTrueLabsPreview()) {
            setStorageWarning(!savePlan(saved));
          }
          urlSucceeded = true;
          droppedInvalidMarathonParam =
            params.has('m') && !fromUrl.marathonDate;
        } catch {
          saved = null;
          urlFailed = true;
        }
      }
    }

    let storageReason: 'corrupt-storage' | null = null;
    if (!saved) {
      saved = loaded.plan;
      storageReason = loaded.reason;
    }

    if (saved) {
      setPlan(saved);
      setUnit(saved.input.unit);
      document.documentElement.dataset.planReady = 'true';
      window.dispatchEvent(new CustomEvent('nsm:plan-ready'));
      // Make sure the URL carries the valid plan (cleaning broken or dropped params).
      if (!urlSucceeded || droppedInvalidMarathonParam) {
        const qs = encodePlanInput(saved.input);
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}?${qs}`,
        );
      }
      if (urlFailed) {
        setRecoveryReason('invalid-link-fallback');
      }
    } else {
      if (urlFailed) {
        window.history.replaceState(null, '', window.location.pathname);
        setRecoveryReason('invalid-link');
      } else if (storageReason === 'corrupt-storage') {
        setRecoveryReason('corrupt-storage');
      }
    }
    setLoading(false);
  }, []);

  const persistPlan = (nextPlan: SavedPlan, syncUrl = false) => {
    setPlan(nextPlan);
    if (!isTrueLabsPreview()) {
      setStorageWarning(!savePlan(nextPlan));
    }
    if (syncUrl) {
      const qs = encodePlanInput(nextPlan.input);
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}?${qs}`,
      );
    }
  };

  const handleToggleWeekWorkout = (weekKey: string, dayIndex: number) => {
    if (!plan) return;
    const nextLog = toggleWeekWorkout(plan.workoutLog, weekKey, dayIndex);
    persistPlan({ ...plan, workoutLog: nextLog });
  };

  const handleToggleMarathonWorkout = (
    weekNumber: number,
    dayIndex: number,
  ) => {
    if (!plan) return;
    const nextLog = toggleMarathonWorkout(
      plan.workoutLog,
      weekNumber,
      dayIndex,
    );
    persistPlan({ ...plan, workoutLog: nextLog });
  };

  const handlePlanUpdated = (nextPlan: SavedPlan) => {
    setUnit(nextPlan.input.unit);
    persistPlan(nextPlan, true);
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ url });
        trackEvent('plan_share', { locale, method: 'native' });
        return;
      }
      await navigator.clipboard.writeText(url);
      trackEvent('plan_share', { locale, method: 'clipboard' });
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // User cancelled the share sheet or clipboard is unavailable.
    }
  };

  const handleShareImage = async () => {
    if (!plan || imgBusy) return;
    setImgBusy(true);
    try {
      const { paces } = plan;
      const card: PlanCardData = {
        planLabel: planLabel(getPlanByHours(plan.input.weeklyHours).label),
        fiveKLabel: formatTime(paces.fiveKSeconds),
        unitLabel: unit === 'km' ? 'min/km' : 'min/mi',
        rows: [
          {
            label: locale === 'ko' ? '3분 반복' : t('plan.reps3'),
            value: formatPace(paces.rep3min, unit),
            color: 'var(--color-threshold)',
          },
          {
            label: locale === 'ko' ? '6분 반복' : t('plan.reps6'),
            value: formatPace(paces.rep6min, unit),
            color: 'var(--color-threshold)',
          },
          {
            label: locale === 'ko' ? '10분 반복' : t('plan.reps10'),
            value: formatPace(paces.rep10min, unit),
            color: 'var(--color-threshold)',
          },
          {
            label: locale === 'ko' ? '마라톤 페이스' : t('plan.marathonPace'),
            value: formatPace(paces.marathonPace, unit),
            color: '#ef4444',
          },
          {
            label: locale === 'ko' ? '이지 페이스' : t('plan.easyPace'),
            value: formatPace(paces.easy, unit),
            color: '#22c55e',
          },
        ].map((r) => ({
          ...r,
          // Resolve the two CSS-var colors to hex for the canvas.
          color: r.color === 'var(--color-threshold)' ? '#f59e0b' : r.color,
        })),
      };
      await sharePlanCard(card, locale, window.location.href);
      trackEvent('plan_share_image', {
        locale,
        weeklyHours: plan.input.weeklyHours,
      });
    } finally {
      setImgBusy(false);
    }
  };

  if (loading) return <div className="skeleton" style={{ height: 300 }} />;

  const text = {
    en: {
      empty: "You don't have a plan yet",
      create: 'Create my plan',
      paces: 'Paces',
      marathon: 'Marathon',
      share: 'Share',
      copied: 'Copied',
      image: 'Image',
      sharePlan: 'Share plan',
      shareImage: 'Share as image',
      unit: 'Unit',
      wucd: 'WU+CD incl.',
      recovery: 'recovery',
    },
    it: {
      empty: 'Non hai ancora un piano',
      create: 'Crea il mio piano',
      paces: 'Ritmi',
      marathon: 'Maratona',
      share: 'Condividi',
      copied: 'Copiato',
      image: 'Immagine',
      sharePlan: 'Condividi il piano',
      shareImage: 'Condividi come immagine',
      unit: 'Unità',
      wucd: 'risc. e defat. inclusi',
      recovery: 'recupero',
    },
    'pt-BR': {
      empty: 'Você ainda não tem um plano',
      create: 'Criar meu plano',
      paces: 'Ritmos',
      marathon: 'Maratona',
      share: 'Compartilhar',
      copied: 'Copiado',
      image: 'Imagem',
      sharePlan: 'Compartilhar plano',
      shareImage: 'Compartilhar como imagem',
      unit: 'Unidade',
      wucd: 'aquec. e desaquec. incluídos',
      recovery: 'recuperação',
    },
    es: {
      empty: 'Aún no tienes un plan',
      create: 'Crear mi plan',
      paces: 'Ritmos',
      marathon: 'Maratón',
      share: 'Compartir',
      copied: 'Copiado',
      image: 'Imagen',
      sharePlan: 'Compartir plan',
      shareImage: 'Compartir como imagen',
      unit: 'Unidad',
      wucd: 'cal.+vuelta a calma incl.',
      recovery: 'recup.',
    },
    ko: {
      empty: '아직 플랜이 없습니다',
      create: '플랜 만들기',
      paces: '페이스',
      marathon: '마라톤',
      share: '공유',
      copied: '복사됨',
      image: '이미지',
      sharePlan: '플랜 공유',
      shareImage: '이미지로 공유',
      unit: '단위',
      wucd: '워밍업+쿨다운 포함',
      recovery: '회복',
    },
    de: {
      empty: 'Du hast noch keinen Plan',
      create: 'Plan erstellen',
      paces: 'Paces',
      marathon: 'Marathon',
      share: 'Teilen',
      copied: 'Kopiert',
      image: 'Bild',
      sharePlan: 'Plan teilen',
      shareImage: 'Als Bild teilen',
      unit: 'Einheit',
      wucd: 'inkl. Ein-/Auslaufen',
      recovery: 'Pause',
    },
    fr: {
      empty: "Tu n'as pas encore de plan",
      create: 'Créer mon plan',
      paces: 'Allures',
      marathon: 'Marathon',
      share: 'Partager',
      copied: 'Copié',
      image: 'Image',
      sharePlan: 'Partager le plan',
      shareImage: 'Partager en image',
      unit: 'Unité',
      wucd: 'éch.+retour au calme incl.',
      recovery: 'récup.',
    },
  }[locale];

  const recoveryCopy = RECOVERY_COPY[locale] ?? RECOVERY_COPY.en;

  if (!plan) {
    const noticeTitle =
      recoveryReason === 'invalid-link'
        ? recoveryCopy.invalidLinkTitle
        : recoveryReason === 'corrupt-storage'
          ? recoveryCopy.corruptStorageTitle
          : null;
    const noticeBody =
      recoveryReason === 'invalid-link'
        ? recoveryCopy.invalidLinkBody
        : recoveryReason === 'corrupt-storage'
          ? recoveryCopy.corruptStorageBody
          : null;

    return (
      <div className="pv-empty">
        {noticeTitle && noticeBody ? (
          <div className="pv-recovery-banner" role="alert">
            <div className="pv-recovery-banner-title">{noticeTitle}</div>
            <p className="pv-recovery-banner-body">{noticeBody}</p>
          </div>
        ) : (
          <>
            <div className="pv-empty-icon">📋</div>
            <h3>{text.empty}</h3>
          </>
        )}
        <a href={`/${locale}`} className="btn btn-primary">
          {noticeTitle ? recoveryCopy.createNew : text.create}
        </a>
        <style>{`.pv-empty{text-align:center;padding:var(--space-12) var(--space-4);max-width:580px;margin:0 auto}.pv-empty-icon{font-size:4rem;margin-bottom:var(--space-4)}.pv-empty h3{color:var(--color-text-secondary);margin-bottom:var(--space-6)}.pv-recovery-banner{text-align:left;padding:var(--space-4) var(--space-5);margin-bottom:var(--space-8);background:rgba(200,16,46,0.06);border:1px solid rgba(200,16,46,0.3);border-radius:var(--radius-lg)}.pv-recovery-banner-title{font-weight:var(--font-semibold);color:var(--color-text-primary);margin-bottom:var(--space-1)}.pv-recovery-banner-body{margin:0;font-size:var(--text-sm);color:var(--color-text-secondary);line-height:1.5}`}</style>
      </div>
    );
  }

  const { paces, input } = plan;
  const unitLabel = unit === 'km' ? 'min/km' : 'min/mi';
  const weekly = getPlanByHours(input.weeklyHours);
  const { nextPlan, nextPlanUrl } = (() => {
    const tier = PLAN_HOURS.reduce((p, c) =>
      Math.abs(c - input.weeklyHours) < Math.abs(p - input.weeklyHours) ? c : p,
    );
    const idx = PLAN_HOURS.indexOf(tier as PlanHours);
    const nextHours =
      idx >= 0 && idx < PLAN_HOURS.length - 1 ? PLAN_HOURS[idx + 1] : null;
    return {
      nextPlan: getNextPlan(tier as PlanHours),
      nextPlanUrl: nextHours
        ? `?${encodePlanInput({ ...input, weeklyHours: nextHours })}`
        : null,
    };
  })();

  const dayLabel = (day: string) => DAY_LABELS[day]?.[locale] ?? day;

  const paceForSession = (session: DaySession): string | null => {
    if (session.kind !== 'subT') return null;
    const s = session as SubTSession;
    const raw = paces[s.paceColumn];
    return formatPace(raw, unit);
  };

  const sessionColor = (session: DaySession) => {
    if (session.kind === 'rest') return 'var(--color-text-muted)';
    if (session.kind === 'easy' || session.kind === 'double')
      return 'var(--color-easy)';
    return 'var(--color-threshold)';
  };

  const sessionTitle = (session: DaySession): string => {
    if (session.kind === 'rest') return t('session.rest');
    if (session.kind === 'easy') return t('plan.easyRun');
    if (session.kind === 'double') return t('plan.doubleEasy');
    const s = session as SubTSession;
    return `${s.reps} × ${s.repDurationMin} min`;
  };

  const sessionDesc = (session: DaySession): string => {
    if (session.kind === 'rest') return '';
    if (session.kind === 'easy') return `${session.durationMin} min`;
    if (session.kind === 'double') {
      const d = session as DoubleDaySession;
      return `${t('plan.morning')} ${d.morning.durationMin} min · ${t('plan.afternoon')} ${d.afternoon.durationMin} min`;
    }
    const s = session as SubTSession;
    const fmtSec = (sec: number) => {
      const m = Math.floor(sec / 60);
      const r = sec % 60;
      if (r === 0) return `${m}:00`;
      return `${m}:${r.toString().padStart(2, '0')}`;
    };
    const rec = s.recoverySecondsMax
      ? `${fmtSec(s.recoverySeconds)}–${fmtSec(s.recoverySecondsMax)}`
      : fmtSec(s.recoverySeconds);
    const note = s.intensityNote
      ? `: ${s.intensityNote === '~95% of marathon pace (gateway intensity)' ? t('plan.gatewayIntensity') : s.intensityNote}`
      : '';
    const wucd = text.wucd;
    const recLabel = text.recovery;
    const duration = t('plan.totalMinutes').replace(
      '{minutes}',
      String(s.totalDurationMin),
    );
    return `${duration} (${wucd}) · ${rec} ${recLabel}${note}`;
  };

  const hasMarathon = Boolean(
    input.marathonDate && parseIsoDate(input.marathonDate),
  );
  const currentIsoWeek = getIsoWeekKey();
  const currentWeekCompleted = plan.workoutLog?.weeks?.[currentIsoWeek] ?? [];
  const currentWeekStats = getWeekAdherence(weekly, currentWeekCompleted);
  const currentWeekSummaryText = t('progress.weekSummary')
    .replace('{completed}', String(currentWeekStats.completedCount))
    .replace('{total}', String(currentWeekStats.totalWorkouts))
    .replace('{minutes}', String(currentWeekStats.completedMinutes));

  const tabs = [
    { id: 'week' as const, label: t('plan.week') },
    { id: 'paces' as const, label: text.paces },
    { id: 'taper' as const, label: t('taper.tab') },
    { id: 'progress' as const, label: t('progress.tab') },
    ...(hasMarathon
      ? [
          {
            id: 'marathon' as const,
            label: text.marathon,
          },
        ]
      : []),
  ];

  return (
    <div className="pv">
      {recoveryReason === 'invalid-link-fallback' && (
        <div className="pv-recovery-banner" role="alert">
          <div className="pv-recovery-banner-content">
            <div className="pv-recovery-banner-title">
              {recoveryCopy.invalidLinkFallbackTitle}
            </div>
            <p className="pv-recovery-banner-body">
              {recoveryCopy.invalidLinkFallbackBody}
            </p>
          </div>
          <a href={`/${locale}`} className="btn btn-primary pv-recovery-cta">
            {recoveryCopy.createNew}
          </a>
        </div>
      )}

      {/* Header */}
      <div className="pv-header">
        <div>
          <h2 className="pv-plan-name">{planLabel(weekly.label)}</h2>
          <p className="pv-5k">
            5K:{' '}
            <span className="pv-5k-val">{formatTime(paces.fiveKSeconds)}</span>
          </p>
        </div>
        <div className="pv-header-actions">
          <button
            type="button"
            className={`pv-share-btn ${copied ? 'is-copied' : ''}`}
            onClick={handleShare}
            aria-label={text.sharePlan}
          >
            {copied ? (
              <svg
                className="pv-share-icon"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg
                className="pv-share-icon"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
            )}
            <span className="pv-share-label">
              {copied ? text.copied : text.share}
            </span>
          </button>
          <button
            type="button"
            className="pv-share-btn"
            onClick={handleShareImage}
            disabled={imgBusy}
            aria-label={text.shareImage}
          >
            <svg
              className="pv-share-icon"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            <span className="pv-share-label">{imgBusy ? '…' : text.image}</span>
          </button>
          <div className="pv-unit-toggle" role="group" aria-label={text.unit}>
            {(['km', 'mile'] as const).map((u) => (
              <button
                key={u}
                aria-pressed={unit === u}
                className={`pv-unit-btn ${unit === u ? 'is-active' : ''}`}
                onClick={() => setUnit(u)}
              >
                {u === 'km' ? 'KM' : 'MI'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <TrueLabsCard
        locale={locale}
        placement="plan"
        preview={isTrueLabsPreview()}
      />

      {/* Tabs */}
      <div className="pv-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`pv-tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: Week */}
      {tab === 'week' && (
        <div className="pv-week">
          {/* Compact current-week adherence summary strip */}
          <div className="pv-week-summary">
            <div className="pv-week-summary-top">
              <span className="pv-week-summary-label">
                {t('progress.thisWeek')}
              </span>
              <span className="pv-week-summary-stats">
                {currentWeekSummaryText}
              </span>
            </div>
            <div
              className="pv-week-bar-track"
              role="progressbar"
              aria-label={t('progress.adherenceBarAria')
                .replace('{week}', t('progress.thisWeek'))
                .replace('{completed}', String(currentWeekStats.completedCount))
                .replace('{total}', String(currentWeekStats.totalWorkouts))}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={currentWeekStats.percent}
            >
              <div
                className="pv-week-bar-fill"
                style={{ width: `${currentWeekStats.percent}%` }}
              />
            </div>
          </div>

          {DAYS_OF_WEEK.map((day, i) => {
            const session = weekly.days[i];
            const pace = paceForSession(session);
            const isRest = session.kind === 'rest';
            const isCompleted = !isRest && currentWeekCompleted.includes(i);
            const label = dayLabel(day);
            return (
              <div
                key={day}
                className={`pv-day pv-day--${session.kind} ${isCompleted ? 'pv-day--done' : ''}`}
              >
                <div className="pv-day-name">{label}</div>
                <div className="pv-day-content">
                  <span
                    className="pv-day-title"
                    style={{ color: sessionColor(session) }}
                  >
                    {sessionTitle(session)}
                  </span>
                  {sessionDesc(session) && (
                    <span className="pv-day-desc">{sessionDesc(session)}</span>
                  )}
                  {pace && (
                    <span className="pv-day-pace">
                      {pace}{' '}
                      <span className="pv-day-pace-unit">{unitLabel}</span>
                    </span>
                  )}
                </div>
                {!isRest && (
                  <label className="pv-day-check-wrap">
                    <input
                      type="checkbox"
                      className="pv-day-check"
                      checked={isCompleted}
                      onChange={() =>
                        handleToggleWeekWorkout(currentIsoWeek, i)
                      }
                      aria-label={t('progress.markComplete').replace(
                        '{day}',
                        label,
                      )}
                    />
                  </label>
                )}
              </div>
            );
          })}
          {nextPlan && nextPlanUrl && (
            <a href={nextPlanUrl} className="pv-next">
              <div className="pv-next-content">
                <span className="pv-next-label">{t('plan.nextLevel')}</span>
                <span className="pv-next-val">{planLabel(nextPlan.label)}</span>
              </div>
              <svg
                className="pv-next-icon"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>
            </a>
          )}
        </div>
      )}

      {/* Tab: Paces */}
      {tab === 'paces' && (
        <div className="pv-paces">
          <PaceCard
            label={t('plan.reps3Title')}
            pace={formatPace(paces.rep3min, unit)}
            unit={unitLabel}
            color="var(--color-threshold)"
            note={t('plan.reps3Note')}
          />
          <PaceCard
            label={t('plan.reps6Title')}
            pace={formatPace(paces.rep6min, unit)}
            unit={unitLabel}
            color="var(--color-threshold)"
            note={t('plan.reps6Note')}
          />
          <PaceCard
            label={t('plan.reps10Title')}
            pace={formatPace(paces.rep10min, unit)}
            unit={unitLabel}
            color="var(--color-threshold)"
            note={t('plan.reps10Note')}
          />
          <PaceCard
            label={t('plan.mpTitle')}
            pace={formatPace(paces.marathonPace, unit)}
            unit={unitLabel}
            color="var(--color-threshold)"
            note={t('plan.mpNote')}
          />
          <PaceCard
            label={t('plan.easyRun')}
            pace={formatPace(paces.easy, unit)}
            unit={unitLabel}
            color="var(--color-easy)"
            note={t('plan.easyNote')}
          />
          <div className="pv-recovery-note">
            <span className="pv-recovery-icon">⏱</span>
            {t('plan.recoveryNote')}
          </div>
        </div>
      )}

      {/* Tab: Taper */}
      {tab === 'taper' && (
        <div className="pv-taper">
          <TaperTable
            plan={TAPER_10K}
            weekly={weekly}
            paces={paces}
            unit={unit}
            unitLabel={unitLabel}
            locale={locale}
            title={t('taper.title.10k')}
            t={t}
          />
          <TaperTable
            plan={REVERSE_TAPER_10K}
            weekly={weekly}
            paces={paces}
            unit={unit}
            unitLabel={unitLabel}
            locale={locale}
            title={t('taper.title.recovery10k')}
            t={t}
          />
          <TaperTable
            plan={TAPER_HALF}
            weekly={weekly}
            paces={paces}
            unit={unit}
            unitLabel={unitLabel}
            locale={locale}
            title={t('taper.title.half')}
            t={t}
          />
          <TaperTable
            plan={REVERSE_TAPER_HALF}
            weekly={weekly}
            paces={paces}
            unit={unit}
            unitLabel={unitLabel}
            locale={locale}
            title={t('taper.title.recoveryHalf')}
            t={t}
          />
        </div>
      )}

      {/* Tab: Progress */}
      {tab === 'progress' && (
        <ProgressTab
          plan={plan}
          weekly={weekly}
          unit={unit}
          unitLabel={unitLabel}
          locale={locale}
          storageWarning={storageWarning}
          onPlanUpdated={handlePlanUpdated}
        />
      )}

      {/* Tab: Marathon Build */}
      {tab === 'marathon' && hasMarathon && input.marathonDate && (
        <MarathonBuildTab
          marathonDate={input.marathonDate}
          paces={paces}
          unit={unit}
          unitLabel={unitLabel}
          locale={locale}
          workoutLog={plan.workoutLog}
          onToggleWorkout={handleToggleMarathonWorkout}
        />
      )}

      <style>{`
        .pv { max-width: 780px; margin: 0 auto; }
        .pv-recovery-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-4);
          padding: var(--space-4) var(--space-5);
          margin-bottom: var(--space-6);
          background: rgba(200, 16, 46, 0.06);
          border: 1px solid rgba(200, 16, 46, 0.3);
          border-radius: var(--radius-lg);
        }
        .pv-recovery-banner-content { display: flex; flex-direction: column; gap: var(--space-1); }
        .pv-recovery-banner-title { font-weight: var(--font-semibold); color: var(--color-text-primary); }
        .pv-recovery-banner-body { margin: 0; font-size: var(--text-sm); color: var(--color-text-secondary); line-height: 1.5; }
        .pv-recovery-cta { flex-shrink: 0; white-space: nowrap; }
        @media (max-width: 520px) {
          .pv-recovery-banner { flex-direction: column; align-items: flex-start; }
        }
        .pv-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: var(--space-6);
        }
        .pv-plan-name { font-size: var(--text-2xl); margin-bottom: var(--space-1); }
        .pv-5k { font-size: var(--text-sm); color: var(--color-text-muted); margin: 0; }
        .pv-5k-val { font-family: var(--font-mono); font-weight: var(--font-bold); color: var(--color-text-secondary); }
        .pv-header-actions { display: flex; align-items: center; gap: var(--space-2); }
        .pv-share-btn {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
          padding: var(--space-1) var(--space-3);
          font-size: var(--text-xs);
          font-weight: var(--font-bold);
          color: var(--color-text-secondary);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          cursor: pointer;
          white-space: nowrap;
          transition: all var(--transition-fast);
        }
        .pv-share-btn:hover {
          color: var(--color-accent-primary);
          border-color: var(--color-accent-primary);
        }
        .pv-share-btn.is-copied {
          color: var(--color-easy);
          border-color: var(--color-easy);
        }
        .pv-share-btn:disabled { opacity: 0.6; cursor: default; }
        .pv-share-icon { flex-shrink: 0; }
        @media (max-width: 420px) {
          .pv-share-label { display: none; }
        }
        .pv-unit-toggle {
          display: flex;
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          overflow: hidden;
        }
        .pv-unit-btn {
          padding: var(--space-1) var(--space-3);
          font-size: var(--text-xs);
          font-weight: var(--font-bold);
          color: var(--color-text-muted);
          background: transparent;
          border: none;
          cursor: pointer;
          transition: all var(--transition-fast);
        }
        .pv-unit-btn.is-active { background: var(--ink); color: var(--color-on-accent); }
        .pv-tabs {
          display: flex;
          overflow-x: auto;
          overflow-y: hidden;
          gap: var(--space-1);
          border-bottom: 1px solid var(--color-border);
          margin-bottom: var(--space-6);
        }
        .pv-tab {
          flex-shrink: 0;
          white-space: nowrap;
          padding: var(--space-2) var(--space-5);
          font-size: var(--text-sm);
          font-weight: var(--font-semibold);
          color: var(--color-text-muted);
          background: none;
          border: none;
          border-bottom: 2px solid transparent;
          cursor: pointer;
          transition: all var(--transition-fast);
          margin-bottom: -1px;
        }
        .pv-tab:hover { color: var(--color-text-primary); }
        .pv-tab.is-active { color: var(--color-text-primary); border-bottom-color: var(--color-accent-primary); }
        .pv-week { display: grid; gap: var(--space-3); }
        .pv-week-summary {
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: var(--space-3) var(--space-4);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
        }
        .pv-week-summary-top {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          justify-content: space-between;
          gap: var(--space-2);
          font-size: var(--text-xs);
        }
        .pv-week-summary-label {
          font-weight: var(--font-semibold);
          color: var(--color-text-primary);
        }
        .pv-week-summary-stats {
          font-family: var(--font-mono);
          font-variant-numeric: tabular-nums;
          color: var(--color-text-secondary);
        }
        .pv-week-bar-track {
          width: 100%;
          height: 6px;
          background: var(--mist);
          border-radius: var(--radius-full);
          overflow: hidden;
        }
        .pv-week-bar-fill {
          height: 100%;
          background: var(--spruce);
          border-radius: var(--radius-full);
          transition: width var(--transition-base);
        }
        .pv-day {
          display: grid;
          grid-template-columns: 110px 1fr auto;
          gap: var(--space-4);
          padding: var(--space-4);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          align-items: start;
          transition: border-color var(--transition-fast), background var(--transition-fast);
        }
        .pv-day--rest { opacity: 0.5; grid-template-columns: 110px 1fr; }
        .pv-day--done {
          border-color: rgba(46, 107, 90, 0.35);
          background: rgba(46, 107, 90, 0.04);
        }
        .pv-day-check-wrap {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding-top: 2px;
          cursor: pointer;
        }
        .pv-day-check {
          width: 18px;
          height: 18px;
          accent-color: var(--spruce);
          cursor: pointer;
        }
        .pv-day-name {
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-muted);
          padding-top: 2px;
        }
        .pv-day-content { display: flex; flex-direction: column; gap: var(--space-1); }
        .pv-day-title { font-weight: var(--font-semibold); font-size: var(--text-base); }
        .pv-day-desc { font-size: var(--text-sm); color: var(--color-text-secondary); }
        .pv-day-pace { font-family: var(--font-mono); font-size: var(--text-sm); font-weight: var(--font-bold); color: var(--color-text-primary); }
        .pv-day-pace-unit { font-weight: var(--font-normal); color: var(--color-text-muted); font-size: var(--text-xs); }
        .pv-next {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: var(--space-2);
          padding: var(--space-3) var(--space-4);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          text-decoration: none;
          transition: border-color var(--transition-fast), background var(--transition-fast);
        }
        .pv-next:hover {
          border-color: var(--color-accent-primary);
          background: rgba(200, 16, 46, 0.04);
        }
        .pv-next:hover .pv-next-icon { color: var(--color-accent-primary); }
        .pv-next-content { display: flex; flex-direction: column; gap: 2px; }
        .pv-next-label {
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-muted);
        }
        .pv-next-val { font-size: var(--text-sm); font-weight: var(--font-semibold); color: var(--color-accent-primary); }
        .pv-next-icon { color: var(--color-text-muted); flex-shrink: 0; transition: color var(--transition-fast); }
        .pv-paces { display: grid; gap: var(--space-4); }
        .pv-pace-card {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: var(--space-4) var(--space-5);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
        }
        .pv-pace-info { display: flex; flex-direction: column; gap: var(--space-1); }
        .pv-pace-name { font-weight: var(--font-semibold); color: var(--color-text-primary); }
        .pv-pace-note { font-size: var(--text-xs); color: var(--color-text-muted); }
        .pv-pace-right { text-align: right; }
        .pv-pace-val { font-family: var(--font-mono); font-size: var(--text-3xl); font-weight: var(--font-bold); }
        .pv-pace-unit-label { font-size: var(--text-xs); color: var(--color-text-muted); }
        .pv-recovery-note {
          display: flex;
          align-items: flex-start;
          gap: var(--space-3);
          padding: var(--space-4);
          background: var(--color-bg-glass);
          border-left: 3px solid var(--color-accent-primary);
          border-radius: 0 var(--radius-md) var(--radius-md) 0;
          font-size: var(--text-sm);
          color: var(--color-text-secondary);
          margin-top: var(--space-2);
        }
        .pv-recovery-icon { font-size: var(--text-base); flex-shrink: 0; }
        .pv-taper { display: grid; gap: var(--space-8); }
        .pv-taper-section {}
        .pv-taper-title { font-size: var(--text-lg); font-weight: var(--font-semibold); margin-bottom: var(--space-3); }
        .pv-taper-table { width: 100%; border-collapse: collapse; font-size: var(--text-sm); }
        .pv-taper-table td { padding: var(--space-2) var(--space-3); border-bottom: 1px solid var(--color-border); vertical-align: top; }
        .pv-taper-table td:first-child { font-weight: var(--font-semibold); color: var(--color-text-secondary); white-space: nowrap; width: 110px; }
        .pv-taper-table td:last-child { color: var(--color-text-primary); }
        .pv-taper-table tr:last-child td { border-bottom: none; }
        @media (max-width: 520px) {
          .pv-tab {
            padding: var(--space-2) var(--space-3);
            font-size: var(--text-xs);
          }
          .pv-day { grid-template-columns: 1fr auto; gap: var(--space-2); }
          .pv-day--rest { grid-template-columns: 1fr; }
          .pv-day-name { font-size: var(--text-xs); grid-column: 1 / -1; }
        }
      `}</style>
    </div>
  );
}

function formatTime(seconds: number): string {
  const rounded = Math.round(seconds);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function PaceCard({
  label,
  pace,
  unit,
  color,
  note,
}: {
  label: string;
  pace: string;
  unit: string;
  color: string;
  note: string;
}) {
  return (
    <div className="pv-pace-card">
      <div className="pv-pace-info">
        <span className="pv-pace-name">{label}</span>
        <span className="pv-pace-note">{note}</span>
      </div>
      <div className="pv-pace-right">
        <div className="pv-pace-val" style={{ color }}>
          {pace}
        </div>
        <div className="pv-pace-unit-label">{unit}</div>
      </div>
    </div>
  );
}

function getEasyMinutes(session: DaySession): number {
  if (session.kind === 'easy') return session.durationMin;
  if (session.kind === 'double')
    return session.morning.durationMin + session.afternoon.durationMin;
  if (session.kind === 'subT') return session.totalDurationMin;
  return 30; // rest day fallback
}

function TaperTable({
  plan,
  weekly,
  paces,
  unit,
  unitLabel,
  locale,
  title,
  t,
}: {
  plan: import('../../lib/tapering').TaperPlan;
  weekly: import('../../lib/training-plans').WeeklyPlan;
  paces: import('../../types').TrainingPaces;
  unit: 'km' | 'mile';
  unitLabel: string;
  locale: Locale;
  title: string;
  t: (key: TranslationKey) => string;
}) {
  const mpLabel = `${formatPace(paces.marathonPace, unit)} ${unitLabel}`;
  const taperDayLabel = (day: string) =>
    DAY_LABELS[day.toLowerCase()]?.[locale] ?? day;

  const descFor = (d: import('../../lib/tapering').TaperDay): string => {
    const normalSession = weekly.days[d.dayIndex];
    const normalMin = getEasyMinutes(normalSession);

    switch (d.kind) {
      case 'easy_normal':
        return `${t('plan.easyRun')} ${normalMin} min`;
      case 'easy_shorter': {
        const computed = Math.round(normalMin * (d.factor ?? 1));
        return `${t('plan.easyRun')} ${computed} min`;
      }
      case 'subt_normal': {
        if (normalSession.kind === 'subT') {
          const s = normalSession as SubTSession;
          return `${s.reps} × ${s.repDurationMin} min (${t('plan.normalWorkout')})`;
        }
        return t(d.description as TranslationKey);
      }
      case 'subt_modified':
        // Inject the actual MP pace into the description where it says "@ MP"
        return t(d.description as TranslationKey).replace(
          /@ (?:MP|AM)/,
          `@ ${locale === 'fr' ? 'AM' : 'MP'} (${mpLabel})`,
        );
      case 'race':
        return t('session.race');
      default:
        return t(d.description as TranslationKey);
    }
  };

  return (
    <div className="pv-taper-section">
      <h3 className="pv-taper-title">{title}</h3>
      <table className="pv-taper-table">
        <tbody>
          {plan.days.map((d) => (
            <tr key={d.day}>
              <td>{taperDayLabel(d.day)}</td>
              <td>{descFor(d)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MarathonBuildTab
// ---------------------------------------------------------------------------

function mbSessionColor(day: MarathonBuildDay): string {
  if (day.kind === 'rest') return 'var(--color-text-muted)';
  if (day.kind === 'easy') return 'var(--color-easy)';
  if (day.kind === 'race') return 'var(--color-accent-primary)';
  return 'var(--color-threshold)';
}

function mbSessionLabel(day: MarathonBuildDay, locale: Locale): string {
  if (day.kind === 'rest') return useTranslations(locale)('session.rest');
  if (day.kind === 'easy') return `${day.durationMin}E`;
  if (day.kind === 'race')
    return localizeMarathonBuildText(day.raceName, locale);
  if (day.kind === 'subT') {
    if (day.reps === 1) return `${day.distanceM / 1000}K S`;
    return `${day.reps}×${day.distanceM >= 1000 ? `${day.distanceM / 1000}K` : `${day.distanceM}m`}`;
  }
  if (day.kind === 'marathon_specific') {
    if (day.reps === 1) return `${day.distanceM / 1000}K*`;
    return `${day.reps}×${day.distanceM >= 1000 ? `${day.distanceM / 1000}K*` : `${day.distanceM}m*`}`;
  }
  return '-';
}

function mbSessionDetail(
  day: MarathonBuildDay,
  paces: TrainingPaces,
  unit: 'km' | 'mile',
  unitLabel: string,
  locale: Locale,
): React.ReactNode {
  const t = useTranslations(locale);
  if (day.kind === 'rest')
    return <span style={{ color: 'var(--color-text-muted)' }}>-</span>;

  if (day.kind === 'easy') {
    return (
      <>
        <div className="mb-day-main" style={{ color: 'var(--color-easy)' }}>
          {day.durationMin} min · {t('session.easy')}
        </div>
        <div className="mb-day-pace">
          {formatPace(paces.easy, unit)}{' '}
          <span className="mb-day-unit">{unitLabel}</span>
        </div>
      </>
    );
  }

  if (day.kind === 'race') {
    return (
      <div className="mb-day-main mb-day-race">
        {localizeMarathonBuildText(day.raceName, locale)}
      </div>
    );
  }

  if (day.kind === 'subT') {
    const pace = formatPace(paces[day.paceColumn], unit);
    const repLabel =
      day.reps === 1
        ? `${day.distanceM >= 1000 ? `${day.distanceM / 1000} km` : `${day.distanceM} m`}`
        : `${day.reps} × ${day.distanceM >= 1000 ? `${day.distanceM / 1000} km` : `${day.distanceM} m`}`;
    return (
      <>
        <div
          className="mb-day-main"
          style={{ color: 'var(--color-threshold)' }}
        >
          {repLabel}
        </div>
        <div className="mb-day-pace">
          {pace} <span className="mb-day-unit">{unitLabel}</span>
        </div>
        <div className="mb-day-meta">
          {t('plan.totalMinutes').replace(
            '{minutes}',
            String(day.totalDurationMin),
          )}
        </div>
      </>
    );
  }

  if (day.kind === 'marathon_specific') {
    const pace = formatPace(paces.marathonPace, unit);
    const totalDurationMin = getMarathonSpecificDurationMin(
      day,
      paces.marathonPace,
    );
    const repLabel =
      day.reps === 1
        ? `${day.distanceM >= 1000 ? `${day.distanceM / 1000} km` : `${day.distanceM} m`} @ MP`
        : `${day.reps} × ${day.distanceM >= 1000 ? `${day.distanceM / 1000} km` : `${day.distanceM} m`} @ MP`;
    return (
      <>
        <div className="mb-day-main mb-day-mp">{repLabel}</div>
        <div className="mb-day-pace">
          {pace} <span className="mb-day-unit">{unitLabel}</span>
        </div>
        {day.paceNote && (
          <div className="mb-day-meta">
            {localizeMarathonBuildText(day.paceNote, locale)}
          </div>
        )}
        <div className="mb-day-meta">
          {day.warmupCooldownMin !== undefined ? '~' : ''}
          {t('plan.totalMinutes').replace(
            '{minutes}',
            String(totalDurationMin),
          )}
        </div>
      </>
    );
  }

  return null;
}

function MarathonBuildTab({
  marathonDate,
  paces,
  unit,
  unitLabel,
  locale,
  workoutLog,
  onToggleWorkout,
}: {
  marathonDate: string;
  paces: TrainingPaces;
  unit: 'km' | 'mile';
  unitLabel: string;
  locale: Locale;
  workoutLog?: WorkoutLog;
  onToggleWorkout: (weekNumber: number, dayIndex: number) => void;
}) {
  const t = useTranslations(locale);
  const dayNames = DAYS_OF_WEEK.map((day) => DAY_LABELS[day][locale]);
  const shortDayNames = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(
    (day) => t(`day.${day}` as TranslationKey),
  );
  const currentWeek = getCurrentBuildWeek(marathonDate);
  const weeksLeft = getWeeksToMarathon(marathonDate);
  const startDate = getBuildStartDate(marathonDate);
  const marathonDateObj = parseIsoDate(marathonDate);

  const [expandedWeek, setExpandedWeek] = useState<number | null>(currentWeek);
  if (!marathonDateObj || !startDate) return null;

  const localeCode = locale === 'en' ? 'en-GB' : locale;
  const text = {
    en: {
      title: 'Marathon Build',
      weeks: 'wks',
      starts: (date: string) => `Build starts ${date}.`,
    },
    it: {
      title: 'Preparazione alla maratona',
      weeks: 'sett.',
      starts: (date: string) => `La preparazione inizia il ${date}.`,
    },
    'pt-BR': {
      title: 'Preparação para maratona',
      weeks: 'sem.',
      starts: (date: string) => `A preparação começa em ${date}`,
    },
    es: {
      title: 'Preparación Maratón',
      weeks: 'sem.',
      starts: (date: string) => `La preparación empieza el ${date}.`,
    },
    ko: {
      title: '마라톤 빌드업',
      weeks: '주',
      starts: (date: string) => `빌드업은 ${date}에 시작합니다.`,
    },
    de: {
      title: 'Marathon-Aufbau',
      weeks: 'Wo.',
      starts: (date: string) => `Aufbau startet am ${date}`,
    },
    fr: {
      title: 'Plan marathon',
      weeks: 'sem.',
      starts: (date: string) => `Le plan commence le ${date}.`,
    },
  }[locale];

  const fmt = (d: Date) =>
    d.toLocaleDateString(localeCode, {
      day: 'numeric',
      month: 'short',
    });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const notStarted = currentWeek === null && today < startDate;
  const isFinished = currentWeek === null && today >= startDate;

  return (
    <div className="mb-root">
      {/* Header */}
      <div className="mb-header">
        <div>
          <div className="mb-header-title">{text.title}</div>
          <div className="mb-header-date">
            {marathonDateObj.toLocaleDateString(localeCode, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
        </div>
        <div className="mb-header-badge">
          {notStarted ? (
            <>
              <span className="mb-badge-num">{weeksLeft}</span>
              <span className="mb-badge-label">{text.weeks}</span>
            </>
          ) : isFinished ? (
            <span className="mb-badge-done">✓</span>
          ) : (
            <>
              <span className="mb-badge-num">{currentWeek}</span>
              <span className="mb-badge-label">/ 15</span>
            </>
          )}
        </div>
      </div>

      {notStarted && (
        <div className="mb-notice">{text.starts(fmt(startDate))}</div>
      )}

      {/* Week list */}
      <div className="mb-weeks">
        {MARATHON_BUILD.map((week) => {
          const weekStart = getWeekStartDate(marathonDate, week.weekNumber);
          if (!weekStart) return null;
          const weekEnd = new Date(weekStart);
          weekEnd.setDate(weekEnd.getDate() + 6);
          const isCurrent = week.weekNumber === currentWeek;
          const isPast =
            currentWeek !== null ? week.weekNumber < currentWeek : !notStarted;
          const isOpen = expandedWeek === week.weekNumber;
          const completedDays =
            workoutLog?.marathonWeeks?.[String(week.weekNumber)] ?? [];
          const weekStats = getMarathonWeekAdherence(week, completedDays);

          return (
            <div
              key={week.weekNumber}
              className={`mb-week ${isCurrent ? 'mb-week--current' : ''} ${isPast ? 'mb-week--past' : ''}`}
            >
              {/* Week header (always visible, clickable) */}
              <button
                className="mb-week-header"
                onClick={() => setExpandedWeek(isOpen ? null : week.weekNumber)}
                aria-expanded={isOpen}
              >
                <div className="mb-week-meta">
                  <span className="mb-week-num">
                    {t('plan.week')} {week.weekNumber}
                  </span>
                  <span className="mb-week-label">
                    {localizeMarathonBuildText(week.label, locale)}
                  </span>
                </div>
                <div className="mb-week-right">
                  {weekStats.completedCount > 0 && (
                    <span className="mb-week-progress">
                      {weekStats.completedCount}/{weekStats.totalWorkouts}
                    </span>
                  )}
                  <span className="mb-week-dates">
                    {fmt(weekStart)} – {fmt(weekEnd)}
                  </span>
                  <span className="mb-week-chevron">{isOpen ? '▲' : '▼'}</span>
                </div>
              </button>

              {/* Compact day strip (always visible) */}
              <div className="mb-day-strip">
                {week.days.map((day, i) => {
                  const isDone =
                    day.kind !== 'rest' && completedDays.includes(i);
                  return (
                    <div
                      key={i}
                      className={`mb-strip-cell ${isDone ? 'mb-strip-cell--done' : ''}`}
                      title={dayNames[i]}
                    >
                      <span className="mb-strip-abbr">{shortDayNames[i]}</span>
                      <span
                        className="mb-strip-dot"
                        style={{
                          background: isDone
                            ? 'var(--spruce)'
                            : mbSessionColor(day),
                        }}
                      />
                      <span className="mb-strip-label">
                        {mbSessionLabel(day, locale)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Expanded day details */}
              {isOpen && (
                <div className="mb-day-grid">
                  {week.days.map((day, i) => {
                    const isRest = day.kind === 'rest';
                    const isDone = !isRest && completedDays.includes(i);
                    return (
                      <div
                        key={i}
                        className={`mb-day-card mb-day-card--${day.kind} ${isDone ? 'mb-day-card--done' : ''}`}
                      >
                        <div className="mb-day-card-header">
                          <span className="mb-day-card-name">
                            {shortDayNames[i]}
                          </span>
                          <span
                            className="mb-day-card-dot"
                            style={{ background: mbSessionColor(day) }}
                          />
                          {!isRest && (
                            <input
                              type="checkbox"
                              className="mb-day-check"
                              checked={isDone}
                              onChange={() =>
                                onToggleWorkout(week.weekNumber, i)
                              }
                              aria-label={t('progress.markMarathonComplete')
                                .replace('{week}', String(week.weekNumber))
                                .replace('{day}', dayNames[i])}
                            />
                          )}
                        </div>
                        <div className="mb-day-card-body">
                          {mbSessionDetail(day, paces, unit, unitLabel, locale)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <style>{`
        .mb-root { }
        .mb-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          padding: var(--space-4) var(--space-5);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          margin-bottom: var(--space-4);
        }
        .mb-header-title {
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-muted);
          margin-bottom: var(--space-1);
        }
        .mb-header-date {
          font-size: var(--text-base);
          font-weight: var(--font-semibold);
          color: var(--color-text-primary);
        }
        .mb-header-badge {
          display: flex;
          flex-direction: column;
          align-items: center;
          background: rgba(200, 16, 46, 0.1);
          border: 1px solid rgba(200, 16, 46, 0.3);
          border-radius: var(--radius-md);
          padding: var(--space-2) var(--space-4);
          min-width: 60px;
        }
        .mb-badge-num {
          font-family: var(--font-mono);
          font-size: var(--text-2xl);
          font-weight: var(--font-bold);
          color: var(--color-accent-primary);
          line-height: 1;
        }
        .mb-badge-label {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
        }
        .mb-badge-done {
          font-size: var(--text-2xl);
          color: var(--color-easy);
        }
        .mb-notice {
          padding: var(--space-3) var(--space-4);
          background: rgba(200, 16, 46, 0.06);
          border: 1px dashed rgba(200, 16, 46, 0.3);
          border-radius: var(--radius-md);
          font-size: var(--text-sm);
          color: var(--color-text-secondary);
          margin-bottom: var(--space-4);
        }
        .mb-weeks { display: grid; gap: var(--space-2); }
        .mb-week {
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          background: var(--color-surface);
          overflow: hidden;
          transition: border-color var(--transition-fast);
        }
        .mb-week--current {
          border-color: var(--color-accent-primary);
          box-shadow: 0 0 0 1px rgba(200, 16, 46, 0.2);
        }
        .mb-week--past { opacity: 0.55; }
        .mb-week-header {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: var(--space-3) var(--space-4);
          background: none;
          border: none;
          cursor: pointer;
          text-align: left;
          gap: var(--space-4);
        }
        .mb-week-header:hover { background: var(--color-bg-glass); }
        .mb-week-meta { display: flex; flex-direction: column; gap: 2px; }
        .mb-week-num {
          font-size: var(--text-xs);
          font-weight: var(--font-bold);
          color: var(--color-accent-primary);
        }
        .mb-week-label {
          font-size: var(--text-sm);
          font-weight: var(--font-semibold);
          color: var(--color-text-primary);
        }
        .mb-week-right {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          flex-shrink: 0;
        }
        .mb-week-progress {
          font-family: var(--font-mono);
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--spruce);
          background: rgba(46, 107, 90, 0.1);
          padding: 2px 6px;
          border-radius: var(--radius-full);
        }
        .mb-week-dates {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
          font-family: var(--font-mono);
        }
        .mb-week-chevron {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
        }
        .mb-day-strip {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          border-top: 1px solid var(--color-border);
          padding: var(--space-2) var(--space-3);
          gap: var(--space-1);
        }
        .mb-strip-cell {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
        }
        .mb-strip-abbr {
          font-size: 10px;
          color: var(--color-text-muted);
          font-weight: var(--font-semibold);
        }
        .mb-strip-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .mb-strip-label {
          font-size: 9px;
          color: var(--color-text-secondary);
          text-align: center;
          line-height: 1.2;
          max-width: 36px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .mb-day-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          border-top: 1px solid var(--color-border);
          gap: 0;
        }
        .mb-day-card {
          padding: var(--space-3) var(--space-2);
          border-right: 1px solid var(--color-border);
        }
        .mb-day-card:last-child { border-right: none; }
        .mb-day-card--rest { opacity: 0.4; }
        .mb-day-card--done {
          background: rgba(46, 107, 90, 0.05);
        }
        .mb-day-card-header {
          display: flex;
          align-items: center;
          gap: var(--space-1);
          margin-bottom: var(--space-2);
        }
        .mb-day-check {
          margin-left: auto;
          width: 14px;
          height: 14px;
          accent-color: var(--spruce);
          cursor: pointer;
        }
        .mb-day-card-name {
          font-size: 10px;
          font-weight: var(--font-bold);
          color: var(--color-text-muted);
        }
        .mb-day-card-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .mb-day-card-body { display: flex; flex-direction: column; gap: 2px; }
        .mb-day-main {
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          line-height: 1.3;
        }
        .mb-day-race {
          color: var(--color-accent-primary) !important;
          font-weight: var(--font-bold) !important;
        }
        .mb-day-mp { color: var(--color-threshold) !important; }
        .mb-day-pace {
          font-family: var(--font-mono);
          font-size: 10px;
          font-weight: var(--font-bold);
          color: var(--color-text-primary);
        }
        .mb-day-unit {
          font-weight: var(--font-normal);
          color: var(--color-text-muted);
          font-size: 9px;
        }
        .mb-day-meta {
          font-size: 9px;
          color: var(--color-text-muted);
          line-height: 1.3;
        }
        @media (max-width: 600px) {
          .mb-day-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .mb-day-card {
            padding: var(--space-3);
            border-top: 1px solid var(--color-border);
          }
          .mb-day-card:nth-child(even) { border-right: none; }
          .mb-day-card:nth-child(-n+2) { border-top: none; }
          .mb-day-main { font-size: var(--text-sm); }
          .mb-day-pace, .mb-day-meta { font-size: var(--text-xs); }
          .mb-week-dates { display: none; }
        }
      `}</style>
    </div>
  );
}
