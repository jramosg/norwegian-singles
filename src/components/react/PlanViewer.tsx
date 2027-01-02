import WorkoutLibrary, { duration } from './WorkoutLibrary';
import {
  EasyBalance4to1Banner,
  EasyInlineStepper,
  SubTInlineEditor,
} from './SessionInlineEditor';
import { sessionOverrideText } from '../../i18n/session-overrides';
import { workoutText } from '../../i18n/workouts';
import {
  applyDatedOverridesForWeek,
  applySessionOverrides,
  combineDoubleEasyMinutes,
  computeEasyBalance4to1,
  countDatedOverridesForWeek,
  countSessionOverrides,
  getEarliestDatedOverrideDate,
  makeDatedSlotKey,
  makeSlotKey,
  pruneDatedSessionOverrides,
  pruneSessionOverrides,
  sessionToBuilderWorkout,
  swapSessionOverrides,
  type EasyBalance4to1Plan,
  type EasySlotAllocation,
} from '../../lib/weekly-overrides';
import {
  addDays,
  formatIsoDate,
  buildCustomWorkout,
} from '../../lib/workout-export';
import {
  loadLibrary,
  saveLibrary,
  planKey,
  makeXSession,
  workoutVolume,
  type Library,
  type Workout,
} from '../../lib/custom-workouts';
/**
 * PlanViewer: React island
 * Displays the weekly training plan, paces, and taper reference.
 */

import WorkoutControls from './WorkoutControls';
import CalendarExport from './CalendarExport';
import React, { useState, useEffect, useId, useRef } from 'react';
import { panelProps, tabProps, tabIndexForKey } from './tabs';
import type {
  SavedPlan,
  Locale,
  TrainingPaces,
  TaperTargetRace,
  RunDays,
  LongRunDay,
  SubTMode,
  WorkoutSettings,
  WeekStart,
  DisplayMode,
  PaceRange,
  DatedSessionOverrides,
  SessionOverrides,
  SessionPart,
  SessionSlotKey,
  SubTSessionOverride,
  Unit,
} from '../../types';
import {
  formatWeeklyPlanLabel,
  useTranslations,
  type TranslationKey,
} from '../../i18n/ui';
import {
  formatMarathonPaceNote,
  getMarathonBuildCopy,
  localizeMarathonBuildText,
  timedMarathonCopy,
} from '../../i18n/marathon-build';
import TrueLabsCard from './TrueLabsCard';
import { loadPlanWithStatus, savePlan } from '../../lib/storage';
import {
  isTrueLabsPreview,
  commitPlanEdit,
  resetPlan,
  syncPlanLinks,
} from '../../lib/plan-session';
import PlanErrorBoundary from './PlanErrorBoundary';
import { createPlan } from '../../lib/plan-generator';
import {
  encodePlanInput,
  decodePlanInput,
  decodePlanTab,
  type PlanTab,
  type PlanViewState,
} from '../../lib/plan-url';
import { applyUnitToPlan } from '../../lib/form-defaults';
import TrainingForm from './TrainingForm';
import {
  sharePlanLink,
  sharePlanCard,
  type PlanCardData,
  type PlanCardScheduleDay,
} from '../../lib/share-card';
import { trackEvent } from '../../lib/analytics';
import { triggerSupportPrompt } from '../../lib/support-prompt';
import {
  formatPaceRange,
  formatSpeedRange,
  getTrainingPaceRanges,
  paceUnitLabel,
} from '../../lib/paces';
import {
  computeSessionVolume,
  computeWeeklyVolume,
  estimateMarathonSessionDistanceKm,
  formatEstimatedDistance,
  formatVolumePercent,
  formatWeeklyDuration,
} from '../../lib/weekly-volume';
import {
  DAYS_OF_WEEK,
  DEFAULT_DAY_ORDER,
  VALID_RUN_DAYS,
  applySubTModeToWeeklyPlan,
  buildAdaptedWeeklyPlan,
  findAdjacentSubTDays,
  getDefaultRunDays,
  getDisplayDayIndices,
  getPlanByHours,
  getSubTWorkMinutes,
  isDefaultDayOrder,
  isValidDayOrder,
  PLAN_HOURS,
} from '../../lib/training-plans';
import {
  formatDistanceForUnit,
  formatMarathonRepTime,
} from '../../lib/workout-export';
import type {
  DaySession,
  SubTSession,
  PlanHours,
  ScheduleOptions,
} from '../../lib/training-plans';
import {
  getTaperPlan,
  getReverseTaperPlan,
  anchorTaperPlan,
  parseLocalISODate,
  getTodayLocalISO,
  adaptTaperPlan,
  adaptAnchoredTaperPlan,
  type AdaptedTaperDay,
  type AnchoredTaperPlan,
} from '../../lib/tapering';
import {
  BOOK_PEAK_LONG_RUN_MIN,
  buildMarathonPlan,
  findAdjacentMarathonQualityDays,
  formatBuildDistance,
  parseIsoDate,
  getBuildStartDate,
  getTargetPeakLongRunMin,
  getWeekStartDate,
  getCurrentBuildWeek,
  getWeeksToMarathon,
  getWeekDurationMin,
  getTimedMarathonWorkOptions,
} from '../../lib/marathon-build';
import {
  getSessionStepBreakdown,
  type SessionStepBreakdown,
} from '../../lib/workout-export';
import type { MarathonBuildDay } from '../../lib/marathon-build';

interface Props {
  locale: Locale;
  initialPlan?: SavedPlan;
}

function SessionDistance({
  distanceKm,
  unit,
  locale,
}: {
  distanceKm: number;
  unit: Unit;
  locale: Locale;
}) {
  const t = useTranslations(locale);
  return (
    <span className="pv-session-distance">
      <span>{t('plan.summaryEstDistance')}</span>{' '}
      <strong>{formatEstimatedDistance(distanceKm, unit, locale)}</strong>
    </span>
  );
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

/**
 * Preserve an explicit run-day preference whenever it can differ from the
 * 7-day marathon build default (e.g. choosing 6 days on a 4.5 h/week plan),
 * while keeping unset preferences unset.
 */
export function normalizeRunDaysPreference(
  runDays: RunDays | undefined,
  defaultRunDays: RunDays,
): RunDays | undefined {
  if (!runDays) return undefined;
  if (runDays === defaultRunDays && defaultRunDays === 7) return undefined;
  return runDays;
}

interface ScheduleSnapshot {
  runDays?: RunDays;
  longRunDay?: LongRunDay;
  weekStart?: WeekStart;
  dayOrder?: number[];
  subTMode?: SubTMode;
  sessionOverrides?: SessionOverrides;
  datedOverrides?: DatedSessionOverrides;
}

const SHORT_DAY_KEYS: TranslationKey[] = [
  'day.mon',
  'day.tue',
  'day.wed',
  'day.thu',
  'day.fri',
  'day.sat',
  'day.sun',
];
interface ShareStatus {
  message: string;
  tone: 'success' | 'error';
}

const PLAN_VIEWER_TEXT: Record<
  Locale,
  {
    empty: string;
    create: string;
    paces: string;
    marathon: string;
    share: string;
    copied: string;
    image: string;
    editInputs: string;
    reset: string;
    confirmReset: string;
    sharePlan: string;
    shareImage: string;
    linkCopied: string;
    shareFailed: string;
    imageShared: string;
    imageDownloaded: string;
    imageFailed: string;
    unit: string;
    wucd: string;
    recovery: string;
    targetRacePrefix: string;
    editDate: string;
    saveDate: string;
    clearDate: string;
    cancel: string;
    selectDistance: string;
  }
> = {
  en: {
    empty: "You don't have a plan yet",
    create: 'Create my plan',
    paces: 'Paces',
    marathon: 'Marathon',
    share: 'Share',
    copied: 'Copied',
    image: 'Image',
    editInputs: 'Edit inputs',
    reset: 'Reset plan',
    confirmReset: 'Delete your saved plan and start over?',
    sharePlan: 'Share plan',
    shareImage: 'Share as image',
    linkCopied: 'Plan link copied',
    shareFailed: 'Could not share plan link',
    imageShared: 'Pace card shared',
    imageDownloaded: 'Pace card downloaded',
    imageFailed: 'Could not create pace card image',
    unit: 'Unit',
    wucd: 'WU+CD incl.',
    recovery: 'recovery',
    targetRacePrefix: 'Target Race:',
    editDate: 'Edit date',
    saveDate: 'Save',
    clearDate: 'Clear',
    cancel: 'Cancel',
    selectDistance: 'Select race distance',
  },
  it: {
    empty: 'Non hai ancora un piano',
    create: 'Crea il mio piano',
    paces: 'Ritmi',
    marathon: 'Maratona',
    share: 'Condividi',
    copied: 'Copiato',
    image: 'Immagine',
    editInputs: 'Modifica dati',
    reset: 'Azzera piano',
    confirmReset: 'Eliminare il piano salvato e ricominciare?',
    sharePlan: 'Condividi il piano',
    shareImage: 'Condividi come immagine',
    linkCopied: 'Link del piano copiato',
    shareFailed: 'Impossibile condividere il link del piano',
    imageShared: 'Scheda ritmi condivisa',
    imageDownloaded: 'Scheda ritmi scaricata',
    imageFailed: "Impossibile creare l'immagine dei ritmi",
    unit: 'Unità',
    wucd: 'risc. e defat. inclusi',
    recovery: 'recupero',
    targetRacePrefix: 'Gara obiettivo:',
    editDate: 'Modifica data',
    saveDate: 'Salva',
    clearDate: 'Rimuovi',
    cancel: 'Annulla',
    selectDistance: 'Seleziona distanza di gara',
  },
  'pt-BR': {
    empty: 'Você ainda não tem um plano',
    create: 'Criar meu plano',
    paces: 'Ritmos',
    marathon: 'Maratona',
    share: 'Compartilhar',
    copied: 'Copiado',
    image: 'Imagem',
    editInputs: 'Editar dados',
    reset: 'Redefinir plano',
    confirmReset: 'Excluir o plano salvo e recomeçar?',
    sharePlan: 'Compartilhar plano',
    shareImage: 'Compartilhar como imagem',
    linkCopied: 'Link do plano copiado',
    shareFailed: 'Não foi possível compartilhar o link do plano',
    imageShared: 'Imagem dos ritmos compartilhada',
    imageDownloaded: 'Imagem dos ritmos baixada',
    imageFailed: 'Não foi possível gerar a imagem dos ritmos',
    unit: 'Unidade',
    wucd: 'aquec. e desaquec. incluídos',
    recovery: 'recuperação',
    targetRacePrefix: 'Prova alvo:',
    editDate: 'Editar data',
    saveDate: 'Salvar',
    clearDate: 'Limpar',
    cancel: 'Cancelar',
    selectDistance: 'Selecionar distância da prova',
  },
  es: {
    empty: 'Aún no tienes un plan',
    create: 'Crear mi plan',
    paces: 'Ritmos',
    marathon: 'Maratón',
    share: 'Compartir',
    copied: 'Copiado',
    image: 'Imagen',
    editInputs: 'Editar datos',
    reset: 'Restablecer plan',
    confirmReset: '¿Borrar el plan guardado y empezar de nuevo?',
    sharePlan: 'Compartir plan',
    shareImage: 'Compartir como imagen',
    linkCopied: 'Enlace del plan copiado',
    shareFailed: 'No se pudo compartir el enlace del plan',
    imageShared: 'Tarjeta de ritmos compartida',
    imageDownloaded: 'Tarjeta de ritmos descargada',
    imageFailed: 'No se pudo crear la imagen de ritmos',
    unit: 'Unidad',
    wucd: 'cal.+vuelta a calma incl.',
    recovery: 'recup.',
    targetRacePrefix: 'Carrera objetivo:',
    editDate: 'Editar fecha',
    saveDate: 'Guardar',
    clearDate: 'Quitar',
    cancel: 'Cancelar',
    selectDistance: 'Seleccionar distancia de carrera',
  },
  ko: {
    empty: '아직 플랜이 없습니다',
    create: '플랜 만들기',
    paces: '페이스',
    marathon: '마라톤',
    share: '공유',
    copied: '복사됨',
    image: '이미지',
    editInputs: '입력 수정',
    reset: '계획 초기화',
    confirmReset: '저장된 계획을 삭제하고 처음부터 시작할까요?',
    sharePlan: '플랜 공유',
    shareImage: '이미지로 공유',
    linkCopied: '플랜 링크가 복사되었습니다',
    shareFailed: '플랜 링크를 공유할 수 없습니다',
    imageShared: '페이스 카드가 공유되었습니다',
    imageDownloaded: '페이스 카드가 저장되었습니다',
    imageFailed: '페이스 카드 이미지를 만들 수 없습니다',
    unit: '단위',
    wucd: '워밍업+쿨다운 포함',
    recovery: '회복',
    targetRacePrefix: '목표 레이스:',
    editDate: '날짜 수정',
    saveDate: '저장',
    clearDate: '삭제',
    cancel: '취소',
    selectDistance: '레이스 거리 선택',
  },
  de: {
    empty: 'Du hast noch keinen Plan',
    create: 'Plan erstellen',
    paces: 'Paces',
    marathon: 'Marathon',
    share: 'Teilen',
    copied: 'Kopiert',
    image: 'Bild',
    editInputs: 'Eingaben ändern',
    reset: 'Plan zurücksetzen',
    confirmReset: 'Gespeicherten Plan löschen und neu beginnen?',
    sharePlan: 'Plan teilen',
    shareImage: 'Als Bild teilen',
    linkCopied: 'Planlink kopiert',
    shareFailed: 'Planlink konnte nicht geteilt werden',
    imageShared: 'Pace-Karte geteilt',
    imageDownloaded: 'Pace-Karte heruntergeladen',
    imageFailed: 'Pace-Karte konnte nicht erstellt werden',
    unit: 'Einheit',
    wucd: 'inkl. Ein-/Auslaufen',
    recovery: 'Pause',
    targetRacePrefix: 'Zielrennen:',
    editDate: 'Datum ändern',
    saveDate: 'Speichern',
    clearDate: 'Entfernen',
    cancel: 'Abbrechen',
    selectDistance: 'Renndistanz wählen',
  },
  fr: {
    empty: "Tu n'as pas encore de plan",
    create: 'Créer mon plan',
    paces: 'Allures',
    marathon: 'Marathon',
    share: 'Partager',
    copied: 'Copié',
    image: 'Image',
    editInputs: 'Modifier les données',
    reset: 'Réinitialiser le plan',
    confirmReset: 'Supprimer le plan enregistré et recommencer ?',
    sharePlan: 'Partager le plan',
    shareImage: 'Partager en image',
    linkCopied: 'Lien du plan copié',
    shareFailed: 'Impossible de partager le lien du plan',
    imageShared: "Carte d'allures partagée",
    imageDownloaded: "Carte d'allures téléchargée",
    imageFailed: "Impossible de créer l'image des allures",
    unit: 'Unité',
    wucd: 'éch.+retour au calme incl.',
    recovery: 'récup.',
    targetRacePrefix: 'Course objectif :',
    editDate: 'Modifier la date',
    saveDate: 'Enregistrer',
    clearDate: 'Effacer',
    cancel: 'Annuler',
    selectDistance: 'Choisir la distance de course',
  },
};

type RecoveryReason =
  'invalid-link' | 'invalid-link-fallback' | 'corrupt-storage';

const PLAN_QUERY_KEYS = [
  'd',
  'rt',
  'cd',
  'cu',
  't5',
  't10',
  'tp',
  'tpu',
  'h',
  'u',
  'tr',
  'td',
  'm',
  'mw',
  'mwork',
  'rd',
  'lr',
  'ws',
  'o',
  'st',
  'pm',
  'ov',
  'dov',
];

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

type TaperFilterRace = '5k' | '10k' | 'half';

const TARGET_RACE_LABELS: Record<TaperTargetRace, Record<Locale, string>> = {
  '5k': {
    en: '5K',
    it: '5K',
    'pt-BR': '5K',
    es: '5K',
    ko: '5K',
    de: '5K',
    fr: '5K',
  },
  '10k': {
    en: '10K',
    it: '10K',
    'pt-BR': '10K',
    es: '10K',
    ko: '10K',
    de: '10K',
    fr: '10K',
  },
  half: {
    en: 'Half Marathon',
    it: 'Mezza maratona',
    'pt-BR': 'Meia maratona',
    es: 'Media Maratón',
    ko: '하프 마라톤',
    de: 'Halbmarathon',
    fr: 'Semi-marathon',
  },
  marathon: {
    en: 'Marathon',
    it: 'Maratona',
    'pt-BR': 'Maratona',
    es: 'Maratón',
    ko: '마라톤',
    de: 'Marathon',
    fr: 'Marathon',
  },
};

export function initialTaperRace(
  targetRace?: TaperTargetRace,
): TaperFilterRace {
  if (targetRace === '5k' || targetRace === '10k' || targetRace === 'half') {
    return targetRace;
  }
  if (targetRace === 'marathon') {
    return 'half';
  }
  return '10k';
}

function formatCountdown(days: number, locale: Locale): string {
  const weeks = Math.floor(Math.max(0, days) / 7);
  const remDays = Math.max(0, days) % 7;

  const copy = {
    en: {
      today: 'Race day!',
      past: 'Race completed',
      w: (n: number) => `${n} ${n === 1 ? 'week' : 'weeks'}`,
      d: (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`,
      toRace: (parts: string) => `${parts} to race`,
    },
    it: {
      today: 'Giorno di gara!',
      past: 'Gara completata',
      w: (n: number) => `${n} ${n === 1 ? 'settimana' : 'settimane'}`,
      d: (n: number) => `${n} ${n === 1 ? 'giorno' : 'giorni'}`,
      toRace: (parts: string) => `${parts} alla gara`,
    },
    'pt-BR': {
      today: 'Dia da prova!',
      past: 'Prova concluída',
      w: (n: number) => `${n} ${n === 1 ? 'semana' : 'semanas'}`,
      d: (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`,
      toRace: (parts: string) => `${parts} para a prova`,
    },
    es: {
      today: '¡Día de carrera!',
      past: 'Carrera completada',
      w: (n: number) => `${n} ${n === 1 ? 'semana' : 'semanas'}`,
      d: (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`,
      toRace: (parts: string) => `${parts} para la carrera`,
    },
    ko: {
      today: '레이스 당일!',
      past: '레이스 완료',
      w: (n: number) => `${n}주`,
      d: (n: number) => `${n}일`,
      toRace: (parts: string) => `레이스까지 ${parts}`,
    },
    de: {
      today: 'Renntag!',
      past: 'Rennen abgeschlossen',
      w: (n: number) => `${n} ${n === 1 ? 'Woche' : 'Wochen'}`,
      d: (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`,
      toRace: (parts: string) => `${parts} bis zum Rennen`,
    },
    fr: {
      today: 'Jour de course !',
      past: 'Course terminée',
      w: (n: number) => `${n} ${n === 1 ? 'semaine' : 'semaines'}`,
      d: (n: number) => `${n} ${n === 1 ? 'jour' : 'jours'}`,
      toRace: (parts: string) => `${parts} avant la course`,
    },
  }[locale];

  if (days < 0) return copy.past;
  if (days === 0) return copy.today;
  if (weeks > 0 && remDays > 0) {
    return copy.toRace(`${copy.w(weeks)}, ${copy.d(remDays)}`);
  }
  if (weeks > 0) return copy.toRace(copy.w(weeks));
  return copy.toRace(copy.d(remDays));
}

export interface WeeklySummaryBarProps {
  locale: Locale;
  includesX?: boolean;
  subTPct: number;
  easyPct: number;
}

export function WeeklySummaryBar({
  locale,
  subTPct,
  includesX,
  easyPct,
}: WeeklySummaryBarProps) {
  const t = useTranslations(locale);
  const subTPctLabel = formatVolumePercent(subTPct, locale);
  const easyPctLabel = formatVolumePercent(easyPct, locale);
  const subTShareText = includesX
    ? `Sub-T + X ${subTPctLabel}%`
    : t('plan.summarySubTShare').replace('{percent}', subTPctLabel);
  const easyShareText = t('plan.summaryEasyShare').replace(
    '{percent}',
    easyPctLabel,
  );
  const summaryBarAriaLabel = `${includesX ? t('plan.quality') : t('plan.summaryBarAria')}: ${subTShareText}, ${easyShareText}`;

  return (
    <div className="pv-summary-bar-wrap">
      <div
        className="pv-summary-bar"
        role="img"
        aria-label={summaryBarAriaLabel}
      >
        {subTPct > 0 && (
          <div
            className="pv-summary-bar-subt"
            aria-hidden="true"
            style={{ flex: `${subTPct} 1 0%` }}
          />
        )}
        {easyPct > 0 && (
          <div
            className="pv-summary-bar-easy"
            aria-hidden="true"
            style={{ flex: `${easyPct} 1 0%` }}
          />
        )}
      </div>
      <div className="pv-summary-bar-labels">
        <span>{subTShareText}</span>
        <span>{easyShareText}</span>
      </div>
    </div>
  );
}

export default function PlanViewer({ locale, initialPlan }: Props) {
  return (
    <PlanErrorBoundary locale={locale}>
      <PlanViewerContent locale={locale} initialPlan={initialPlan} />
    </PlanErrorBoundary>
  );
}

function PlanViewerContent({ locale, initialPlan }: Props) {
  const t = useTranslations(locale);
  const text = PLAN_VIEWER_TEXT[locale];
  const planLabel = (label: string) => formatWeeklyPlanLabel(label, locale);
  const [plan, setPlan] = useState<SavedPlan | null>(initialPlan ?? null);
  const [unit, setUnit] = useState<'km' | 'mile'>(
    initialPlan?.input.unit ?? 'km',
  );
  const [tab, setTab] = useState<PlanTab>('week');
  const [taperRace, setTaperRace] = useState<TaperFilterRace>(() =>
    initialTaperRace(
      initialPlan?.input.targetRace ??
        (initialPlan?.input.marathonDate ? 'marathon' : undefined),
    ),
  );
  const [editingDate, setEditingDate] = useState(false);
  const [draftRaceDate, setDraftRaceDate] = useState('');
  const [loading, setLoading] = useState(!initialPlan);
  const [copied, setCopied] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [library, setLibrary] = useState<Library>({ workouts: [], plans: {} });
  const easyPace = plan?.paces.easy;
  useEffect(() => {
    if (easyPace) setLibrary(loadLibrary(easyPace));
  }, [easyPace]);
  const [anchor, setAnchor] = useState('');
  const [picker, setPicker] = useState<number | null>(null);
  const [pickerDraft, setPickerDraft] = useState<Workout | undefined>(
    undefined,
  );
  const [editScope, setEditScope] = useState<'weekly' | 'dated'>('weekly');
  const [editingSlot, setEditingSlot] = useState<SessionSlotKey | null>(null);
  const [balanceSuggestion, setBalanceSuggestion] = useState<{
    dayIdx: number;
    scope: 'weekly' | 'dated';
    balance: EasyBalance4to1Plan;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const copy = workoutText[locale];
  const sc = sessionOverrideText[locale];
  const [history, setHistory] = useState<ScheduleSnapshot[]>([]);
  const [swapSourceDay, setSwapSourceDay] = useState<number | null>(null);
  const [dragSourceDay, setDragSourceDay] = useState<number | null>(null);
  const [dragOverDay, setDragOverDay] = useState<number | null>(null);
  const [draftUnit, setDraftUnit] = useState<'km' | 'mile' | null>(null);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('road');
  const editing = draftUnit !== null;
  const selectedUnit = draftUnit ?? unit;
  const editorId = useId();
  const tabIdPrefix = useId();
  const tabRefs = useRef<Partial<Record<PlanTab, HTMLButtonElement | null>>>(
    {},
  );
  const [shareStatus, setShareStatus] = useState<ShareStatus | null>(null);
  const [recoveryReason, setRecoveryReason] = useState<RecoveryReason | null>(
    null,
  );
  const copiedTimerRef = useRef<number | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const afterPrintRef = useRef<(() => void) | null>(null);

  const showShareStatus = (
    message: string,
    tone: ShareStatus['tone'],
  ): void => {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    setShareStatus({ message, tone });
    statusTimerRef.current = window.setTimeout(() => {
      setShareStatus(null);
      statusTimerRef.current = null;
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
      if (afterPrintRef.current) {
        window.removeEventListener('afterprint', afterPrintRef.current);
        afterPrintRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (swapSourceDay === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSwapSourceDay(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [swapSourceDay]);

  useEffect(() => {
    // Prefer a plan encoded in the URL (shared / bookmarked link), then fall
    // back to the locally cached plan.
    const params = new URLSearchParams(window.location.search);
    const hasPlanParams = PLAN_QUERY_KEYS.some((key) => params.has(key));
    const fromUrl = decodePlanInput(params);

    let saved: SavedPlan | null = null;
    let urlSucceeded = false;
    let urlFailed = hasPlanParams && !fromUrl;
    let droppedInvalidMarathonParam = false;

    if (fromUrl) {
      try {
        saved = createPlan(fromUrl);
        // Opening a shared link must not replace the runner's saved plan.
        if (!isTrueLabsPreview() && !loadPlanWithStatus().plan) savePlan(saved);
        urlSucceeded = true;
        droppedInvalidMarathonParam =
          (params.has('m') && !fromUrl.marathonDate) ||
          (params.has('td') && !fromUrl.targetRaceDate) ||
          (params.has('tr') && !fromUrl.targetRace);
      } catch {
        saved = null;
        urlFailed = true;
      }
    }

    let storageReason: 'corrupt-storage' | null = null;
    if (!saved) {
      const loaded = loadPlanWithStatus();
      saved = loaded.plan;
      storageReason = loaded.reason;
    }

    if (saved) {
      const savedMarathonDate =
        saved.input.targetRace === 'marathon' && saved.input.targetRaceDate
          ? saved.input.targetRaceDate
          : saved.input.marathonDate;
      const hasValidMarathon = Boolean(
        savedMarathonDate && parseIsoDate(savedMarathonDate),
      );
      const initialTabFromUrl = decodePlanTab(params, hasValidMarathon);
      const initialView: PlanViewState = { tab: initialTabFromUrl };
      const droppedTab =
        params.has('tab') &&
        (initialTabFromUrl === 'week' ||
          params.get('tab') !== initialTabFromUrl);
      const droppedMo = params.has('mo');

      setPlan(saved);
      setUnit(saved.input.unit);
      setTaperRace(
        initialTaperRace(
          saved.input.targetRace ??
            (saved.input.marathonDate ? 'marathon' : undefined),
        ),
      );
      setTab(initialTabFromUrl);
      if (saved.input.datedOverrides) {
        const earliest = getEarliestDatedOverrideDate(
          saved.input.datedOverrides,
        );
        if (earliest) {
          const todayIso = formatIsoDate(new Date());
          const wsZero = saved.input.weekStart === 'sunday' ? 6 : 0;
          const todayStart = addDays(
            todayIso,
            -((new Date(todayIso + 'T12:00:00').getDay() + 6 - wsZero) % 7),
          );
          const todayWeekDates = Array.from({ length: 7 }, (_, i) =>
            addDays(todayStart, (i + 7 - wsZero) % 7),
          );
          if (
            countDatedOverridesForWeek(
              saved.input.datedOverrides,
              todayWeekDates,
            ) === 0
          ) {
            setAnchor(earliest);
          }
        }
      }
      document.documentElement.dataset.planReady = 'true';
      window.dispatchEvent(new CustomEvent('nsm:plan-ready'));
      // Make sure the URL carries the valid plan and active view (cleaning broken or dropped params).
      syncPlanLinks(
        saved,
        !urlSucceeded || droppedInvalidMarathonParam || droppedTab || droppedMo,
        initialView,
      );
      if (urlFailed) {
        setRecoveryReason('invalid-link-fallback');
      }
    } else {
      if (urlFailed) {
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.hash,
        );
        setRecoveryReason('invalid-link');
      } else if (storageReason === 'corrupt-storage') {
        setRecoveryReason('corrupt-storage');
      }
    }
    setLoading(false);
  }, []);

  const selectTab = (nextTab: PlanTab) => {
    setTab(nextTab);
    if (plan) {
      syncPlanLinks(plan, true, { tab: nextTab });
    }
  };

  const syncPlanInput = (nextInput: SavedPlan['input']) => {
    if (!plan) return;
    const updated: SavedPlan = {
      ...plan,
      input: nextInput,
      updatedAt: new Date().toISOString(),
    };
    setPlan(updated);
    commitPlanEdit(updated, { tab });
  };

  const applyScheduleChange = (next: ScheduleSnapshot, pushHistory = true) => {
    if (!plan) return;
    const basePlan = getPlanByHours(plan.input.weeklyHours);
    const defaultRunDays = getDefaultRunDays(basePlan);

    if (pushHistory) {
      setHistory((prev) => [
        ...prev.slice(-29),
        {
          runDays: plan.input.runDays,
          longRunDay: plan.input.longRunDay,
          weekStart: plan.input.weekStart,
          dayOrder: plan.input.dayOrder ? [...plan.input.dayOrder] : undefined,
          subTMode: plan.input.subTMode,
          sessionOverrides: plan.input.sessionOverrides
            ? { ...plan.input.sessionOverrides }
            : undefined,
          datedOverrides: plan.input.datedOverrides
            ? { ...plan.input.datedOverrides }
            : undefined,
        },
      ]);
    }

    const normalizedRunDays = normalizeRunDaysPreference(
      next.runDays,
      defaultRunDays,
    );
    const normalizedLongRun =
      next.longRunDay === 'saturday' ? 'saturday' : undefined;
    const normalizedWeekStart =
      next.weekStart === 'sunday' ? 'sunday' : undefined;
    const normalizedDayOrder =
      next.dayOrder &&
      isValidDayOrder(next.dayOrder) &&
      !isDefaultDayOrder(next.dayOrder)
        ? [...next.dayOrder]
        : undefined;
    const normalizedSubTMode: SubTMode | undefined =
      next.subTMode === 'distance' ? 'distance' : undefined;
    const nextOverrides =
      'sessionOverrides' in next
        ? next.sessionOverrides
        : plan.input.sessionOverrides;
    const nextDatedOverrides =
      'datedOverrides' in next
        ? next.datedOverrides
        : plan.input.datedOverrides;

    const previewBase = applySubTModeToWeeklyPlan(
      buildAdaptedWeeklyPlan(plan.input.weeklyHours, {
        doubleThreshold: plan.input.doubleThreshold,
        xSession: plan.input.xSession,
        runDays: normalizedRunDays ?? defaultRunDays,
        longRunDay: normalizedLongRun ?? 'sunday',
        dayOrder: normalizedDayOrder ?? [...DEFAULT_DAY_ORDER],
      }),
      plan.paces,
      normalizedSubTMode ?? 'time',
    );
    const prunedOverrides = pruneSessionOverrides(previewBase, nextOverrides);
    const previewRecurring = applySessionOverrides(
      previewBase,
      prunedOverrides,
      plan.paces,
    );
    const prunedDatedOverrides = pruneDatedSessionOverrides(
      previewRecurring,
      nextDatedOverrides,
    );

    syncPlanInput({
      ...plan.input,
      runDays: normalizedRunDays,
      longRunDay: normalizedLongRun,
      weekStart: normalizedWeekStart,
      dayOrder: normalizedDayOrder,
      subTMode: normalizedSubTMode,
      sessionOverrides: prunedOverrides,
      datedOverrides: prunedDatedOverrides,
    });
    setSwapSourceDay(null);
  };

  const handleUnitChange = (nextUnit: 'km' | 'mile') => {
    if (editing) {
      setDraftUnit(nextUnit);
      return;
    }
    setUnit(nextUnit);
    if (!plan) return;
    const updatedPlan = applyUnitToPlan(plan, nextUnit);
    setPlan(updatedPlan);
    commitPlanEdit(updatedPlan, { tab });
  };

  const handlePlanUpdate = (edited: SavedPlan) => {
    if (!plan) return;
    const {
      runDays,
      longRunDay,
      weekStart,
      dayOrder,
      subTMode,
      sessionOverrides,
      datedOverrides,
    } = plan.input;
    const nextBase = applySubTModeToWeeklyPlan(
      buildAdaptedWeeklyPlan(edited.input.weeklyHours, {
        doubleThreshold: edited.input.doubleThreshold,
        xSession: edited.input.xSession,
        runDays,
        longRunDay,
        dayOrder,
      }),
      edited.paces,
      subTMode,
    );
    const prunedOverrides = pruneSessionOverrides(nextBase, sessionOverrides);
    const nextRecurring = applySessionOverrides(
      nextBase,
      prunedOverrides,
      edited.paces,
    );
    const prunedDatedOverrides = pruneDatedSessionOverrides(
      nextRecurring,
      datedOverrides,
    );
    const updatedPlan = {
      ...edited,
      input: {
        ...edited.input,
        workoutSettings: plan.input.workoutSettings,
        runDays,
        longRunDay,
        weekStart,
        dayOrder,
        subTMode,
        sessionOverrides: prunedOverrides,
        datedOverrides: prunedDatedOverrides,
        marathonWorkoutMode: edited.input.marathonDate
          ? plan.input.marathonWorkoutMode
          : undefined,
      },
    };
    const prevMarathonDate =
      plan.input.targetRace === 'marathon' && plan.input.targetRaceDate
        ? plan.input.targetRaceDate
        : plan.input.marathonDate;
    const nextMarathonDate =
      updatedPlan.input.targetRace === 'marathon' &&
      updatedPlan.input.targetRaceDate
        ? updatedPlan.input.targetRaceDate
        : updatedPlan.input.marathonDate;
    const hadMarathon = Boolean(
      prevMarathonDate && parseIsoDate(prevMarathonDate),
    );
    const nextHasMarathon = Boolean(
      nextMarathonDate && parseIsoDate(nextMarathonDate),
    );
    const nextTab: PlanTab =
      !nextHasMarathon && tab === 'marathon'
        ? 'week'
        : !hadMarathon && nextHasMarathon
          ? 'marathon'
          : tab;
    setHistory([]);
    setSwapSourceDay(null);
    setPlan(updatedPlan);
    setUnit(updatedPlan.input.unit);
    setTaperRace(
      initialTaperRace(
        updatedPlan.input.targetRace ??
          (updatedPlan.input.marathonDate ? 'marathon' : undefined),
      ),
    );
    setTab(nextTab);
    commitPlanEdit(updatedPlan, { tab: nextTab });
    setRecoveryReason(null);
    setDraftUnit(null);
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      const method = await sharePlanLink(url);
      if (method === 'cancelled') return;
      trackEvent('plan_share', { locale, method, tab });
      if (method === 'native') return;
      setCopied(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copiedTimerRef.current = null;
      }, 2000);
      showShareStatus(text.linkCopied, 'success');
      triggerSupportPrompt('plan_share');
    } catch {
      showShareStatus(text.shareFailed, 'error');
    }
  };

  const handleShareImage = async () => {
    if (!plan || imgBusy) return;
    setImgBusy(true);
    try {
      const { paces, input: planInput } = plan;
      const activeWeekStart: WeekStart = planInput.weekStart ?? 'monday';
      const cardDayZero = activeWeekStart === 'sunday' ? 6 : 0;
      const cardFocus = anchor || formatIsoDate(new Date());
      const cardStart = addDays(
        cardFocus,
        -((new Date(cardFocus + 'T12:00:00').getDay() + 6 - cardDayZero) % 7),
      );
      const cardWeekDates = Array.from({ length: 7 }, (_, i) =>
        addDays(cardStart, (i + 7 - cardDayZero) % 7),
      );
      const recurringAdapted = applySessionOverrides(
        applySubTModeToWeeklyPlan(
          buildAdaptedWeeklyPlan(planInput.weeklyHours, {
            doubleThreshold: planInput.doubleThreshold,
            xSession: planInput.xSession,
            runDays: planInput.runDays,
            longRunDay: planInput.longRunDay,
            dayOrder: planInput.dayOrder,
          }),
          paces,
          planInput.subTMode,
        ),
        planInput.sessionOverrides,
        paces,
      );
      const adapted = applyDatedOverridesForWeek(
        recurringAdapted,
        planInput.datedOverrides,
        cardWeekDates,
        paces,
      );
      const displayIndices = getDisplayDayIndices(activeWeekStart);
      const scheduleStrip: PlanCardScheduleDay[] = displayIndices.map((idx) => {
        const s = adapted.days[idx];
        let label = t('session.rest');
        if (s.kind === 'doubleSubT') label = '2× Sub-T';
        else if (s.kind === 'easy' && s.xSession)
          label = `X · ${s.xSessionReps ?? 18}×45/15`;
        else if (s.kind === 'easy') label = `${s.durationMin}m`;
        else if (s.kind === 'double')
          label = `${s.morning.durationMin}+${s.afternoon.durationMin}m`;
        else if (s.kind === 'subT')
          label = s.repDistanceM
            ? `${s.reps}×${formatDistanceForUnit(s.repDistanceM, unit, true)}`
            : `${s.reps}×${s.repDurationMin}'`;
        return {
          dayShort: t(SHORT_DAY_KEYS[idx]),
          label: chosen[idx]
            ? duration(workoutVolume(chosen[idx], paces).totalMinutes)
            : label,
          kind:
            s.kind === 'doubleSubT' || (s.kind === 'easy' && s.xSession)
              ? 'subT'
              : s.kind,
        };
      });
      const activeDays =
        planInput.runDays ??
        getDefaultRunDays(getPlanByHours(planInput.weeklyHours));
      const basePlanLabel = planLabel(adapted.label);
      const cardPlanLabel = planInput.runDays
        ? `${basePlanLabel} · ${t('schedule.daysShort').replace('{days}', String(activeDays))}`
        : basePlanLabel;

      const shareRanges = getTrainingPaceRanges(paces);
      const shareUnitLabel =
        displayMode === 'treadmill'
          ? unit === 'km'
            ? t('plan.unitKmh')
            : t('plan.unitMph')
          : paceUnitLabel(unit);
      const formatShareRange = (range: PaceRange) =>
        displayMode === 'treadmill'
          ? formatSpeedRange(range, unit)
          : formatPaceRange(range, unit);

      const card: PlanCardData = {
        planLabel: cardPlanLabel,
        fiveKLabel: formatTime(paces.fiveKSeconds),
        unitLabel: shareUnitLabel,
        schedule: scheduleStrip,
        scheduleTitle: t('schedule.cardTitle'),
        rows: [
          {
            label: locale === 'ko' ? '3분 반복' : t('plan.reps3'),
            value: formatShareRange(shareRanges.rep3min),
            color: '#9c5308',
          },
          {
            label: locale === 'ko' ? '6분 반복' : t('plan.reps6'),
            value: formatShareRange(shareRanges.rep6min),
            color: '#9c5308',
          },
          {
            label: locale === 'ko' ? '10분 반복' : t('plan.reps10'),
            value: formatShareRange(shareRanges.rep10min),
            color: '#9c5308',
          },
          {
            label: locale === 'ko' ? '마라톤 페이스' : t('plan.marathonPace'),
            value: formatShareRange(shareRanges.marathonPace),
            color: '#c8102e',
          },
          {
            label: locale === 'ko' ? '이지 페이스' : t('plan.easyPace'),
            value: formatShareRange(shareRanges.easy),
            color: '#2e6b5a',
          },
        ],
      };
      const outcome = await sharePlanCard(card, locale, window.location.href);
      if (outcome === 'cancelled') return;
      if (outcome === 'shared' || outcome === 'downloaded') {
        trackEvent('plan_share_image', {
          locale,
          weeklyHours: plan.input.weeklyHours,
        });
        showShareStatus(
          outcome === 'shared' ? text.imageShared : text.imageDownloaded,
          'success',
        );
        if (outcome === 'downloaded') {
          triggerSupportPrompt('plan_image');
        }
      } else {
        showShareStatus(text.imageFailed, 'error');
      }
    } finally {
      setImgBusy(false);
    }
  };

  const handlePrint = () => {
    trackEvent('plan_print', {
      locale,
      tab,
      weeklyHours: plan?.input.weeklyHours,
    });
    if (afterPrintRef.current) {
      window.removeEventListener('afterprint', afterPrintRef.current);
    }
    const onAfterPrint = () => {
      afterPrintRef.current = null;
      triggerSupportPrompt('plan_print');
    };
    afterPrintRef.current = onAfterPrint;
    window.addEventListener('afterprint', onAfterPrint, { once: true });
    window.print();
  };

  if (loading) return <div className="skeleton" style={{ height: 300 }} />;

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
            <div className="pv-empty-icon" aria-hidden="true">
              <svg
                width="48"
                height="48"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                <line x1="8" y1="11" x2="16" y2="11" />
                <line x1="8" y1="15" x2="13" y2="15" />
              </svg>
            </div>
            <h3>{text.empty}</h3>
          </>
        )}
        <a href={`/${locale}`} className="btn btn-primary">
          {noticeTitle ? recoveryCopy.createNew : text.create}
        </a>
        <style>{`.pv-empty{text-align:center;padding:var(--space-12) var(--space-4);max-width:580px;margin:0 auto}.pv-empty-icon{display:inline-flex;align-items:center;justify-content:center;color:var(--color-text-muted);margin-bottom:var(--space-4)}.pv-empty h3{color:var(--color-text-secondary);margin-bottom:var(--space-6)}.pv-recovery-banner{text-align:left;padding:var(--space-4) var(--space-5);margin-bottom:var(--space-8);background:rgba(200,16,46,0.06);border:1px solid rgba(200,16,46,0.3);border-radius:var(--radius-lg)}.pv-recovery-banner-title{font-weight:var(--font-semibold);color:var(--color-text-primary);margin-bottom:var(--space-1)}.pv-recovery-banner-body{margin:0;font-size:var(--text-sm);color:var(--color-text-secondary);line-height:1.5}`}</style>
      </div>
    );
  }

  const { paces, input } = plan;
  const settings = input.workoutSettings;
  const ranges = getTrainingPaceRanges(paces);
  const roadUnitLabel = paceUnitLabel(unit);
  const treadmillUnitLabel =
    unit === 'km' ? t('plan.unitKmh') : t('plan.unitMph');
  const unitLabel =
    displayMode === 'treadmill' ? treadmillUnitLabel : roadUnitLabel;
  const formatDisplayRange = (range: PaceRange): string =>
    displayMode === 'treadmill'
      ? formatSpeedRange(range, unit)
      : formatPaceRange(range, unit);
  const formatSecondaryEquivalent = (range: PaceRange): string =>
    displayMode === 'treadmill'
      ? `${t('plan.roadLabel')}: ${formatPaceRange(range, unit)} ${roadUnitLabel}`
      : `${t('plan.treadmillLabel')}: ${formatSpeedRange(range, unit)} ${treadmillUnitLabel}`;
  const baseWeekly = getPlanByHours(input.weeklyHours);
  const defaultRunDays = getDefaultRunDays(baseWeekly);
  const activeRunDays: RunDays = input.runDays ?? defaultRunDays;
  const activeLongRunDay: LongRunDay = input.longRunDay ?? 'sunday';
  const activeWeekStart: WeekStart = input.weekStart ?? 'monday';
  const activeSubTMode: SubTMode =
    input.subTMode === 'distance' ? 'distance' : 'time';
  const activeDayOrder: number[] =
    input.dayOrder && isValidDayOrder(input.dayOrder)
      ? input.dayOrder
      : [...DEFAULT_DAY_ORDER];

  const scheduleOptions: ScheduleOptions = {
    doubleThreshold: input.doubleThreshold,
    xSession: input.xSession,
    runDays: activeRunDays,
    longRunDay: activeLongRunDay,
    dayOrder: activeDayOrder,
  };
  const baseWeeklyPlan = applySubTModeToWeeklyPlan(
    buildAdaptedWeeklyPlan(input.weeklyHours, scheduleOptions),
    paces,
    activeSubTMode,
  );
  const activeOverrides = pruneSessionOverrides(
    baseWeeklyPlan,
    input.sessionOverrides,
  );
  const recurringWeekly = applySessionOverrides(
    baseWeeklyPlan,
    activeOverrides,
    paces,
  );
  const activeDatedOverrides = pruneDatedSessionOverrides(
    recurringWeekly,
    input.datedOverrides,
  );
  const dayZero = activeWeekStart === 'sunday' ? 6 : 0;
  const focus = anchor || formatIsoDate(new Date());
  const start = addDays(
    focus,
    -((new Date(focus + 'T12:00:00').getDay() + 6 - dayZero) % 7),
  );
  const dateFor = (i: number) => addDays(start, (i + 7 - dayZero) % 7);
  const weekDates = Array.from({ length: 7 }, (_, i) => dateFor(i));
  const weekly = applyDatedOverridesForWeek(
    recurringWeekly,
    activeDatedOverrides,
    weekDates,
    paces,
  );
  const shortStartLabel = new Date(start + 'T12:00:00').toLocaleDateString(
    locale,
    { month: 'short', day: 'numeric' },
  );
  const id = planKey(input);
  const replacements = library.plans[id];
  const chosen = weekly.days.map((session, i) =>
    session.kind === 'subT' ? replacements?.[dateFor(i)] : undefined,
  );
  const hasChanges = chosen.some(Boolean);
  const overrideCount = countSessionOverrides(activeOverrides);
  const weekDatedOverrideCount = countDatedOverridesForWeek(
    activeDatedOverrides,
    weekDates,
  );
  const totalDatedOverrideCount = activeDatedOverrides
    ? Object.keys(activeDatedOverrides).length
    : 0;
  const datedCount = chosen.filter(Boolean).length + weekDatedOverrideCount;
  const totalCustomized = overrideCount + datedCount;
  const selectedWeek =
    anchor || hasChanges || weekDatedOverrideCount > 0 ? start : undefined;
  function persist(next: Library) {
    const ok = saveLibrary(next);
    setFailed(!ok);
    if (ok) setLibrary(next);
    return ok;
  }
  function replace(i: number, w?: Workout) {
    const dates = { ...replacements };
    if (w) dates[dateFor(i)] = w;
    else delete dates[dateFor(i)];
    const ok = persist({
      ...library,
      plans: { ...library.plans, [id]: dates },
    });
    if (ok) {
      setAnchor(start);
      setPicker(null);
      setPickerDraft(undefined);
    }
    return ok;
  }
  const dateLabel = (i: number) =>
    new Date(dateFor(i) + 'T12:00:00').toLocaleDateString(locale, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  const baseSummary = computeWeeklyVolume(baseWeeklyPlan, paces, settings);
  const weeklySummary = computeWeeklyVolume(weekly, paces, settings, chosen);
  const subTPct = Number(weeklySummary.subTPercent.toFixed(1));
  const easyPct = Number(weeklySummary.easyPercent.toFixed(1));
  const qualityPct = weeklySummary.qualityPercent;
  const subTPctDisplay = new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(subTPct / 100);
  const displayDayIndices = getDisplayDayIndices(activeWeekStart);
  const adjacentSubTPairs = findAdjacentSubTDays(weekly.days);
  const isDefaultSchedule =
    normalizeRunDaysPreference(input.runDays, defaultRunDays) === undefined &&
    activeLongRunDay === 'sunday' &&
    activeWeekStart === 'monday' &&
    activeSubTMode === 'time' &&
    isDefaultDayOrder(activeDayOrder) &&
    overrideCount === 0 &&
    totalDatedOverrideCount === 0;

  const handleRunDaysChange = (days: RunDays) => {
    const nextRunDays = normalizeRunDaysPreference(days, defaultRunDays);
    if (days === activeRunDays && nextRunDays === input.runDays) return;
    applyScheduleChange({
      runDays: days,
      longRunDay: activeLongRunDay,
      weekStart: activeWeekStart,
      dayOrder: days === activeRunDays ? input.dayOrder : undefined,
      subTMode: activeSubTMode,
    });
  };

  const longRunIndex = activeDayOrder.indexOf(
    activeLongRunDay === 'saturday' ? 5 : 6,
  );
  const handleLongRunChange = (day: LongRunDay) => {
    const target = day === 'saturday' ? 5 : 6;
    if (target === longRunIndex) return;
    const order = [...activeDayOrder];
    [order[target], order[longRunIndex]] = [order[longRunIndex], order[target]];
    if (day !== activeLongRunDay) {
      for (let i = 0; i < order.length; i++)
        if (order[i] >= 5) order[i] = 11 - order[i];
    }
    applyScheduleChange({
      runDays: input.runDays,
      longRunDay: day,
      weekStart: activeWeekStart,
      dayOrder: order,
      subTMode: activeSubTMode,
    });
  };

  const handleWeekStartChange = (ws: WeekStart) => {
    if (ws === activeWeekStart) return;
    applyScheduleChange({
      runDays: input.runDays,
      longRunDay: activeLongRunDay,
      weekStart: ws,
      dayOrder: activeDayOrder,
      subTMode: activeSubTMode,
    });
  };

  const handleSubTModeChange = (mode: SubTMode) => {
    if (mode === activeSubTMode) return;
    applyScheduleChange({
      runDays: input.runDays,
      longRunDay: activeLongRunDay,
      weekStart: activeWeekStart,
      dayOrder: activeDayOrder,
      subTMode: mode,
    });
  };

  const handleSwapDays = (dayA: number, dayB: number) => {
    if (dayA === dayB) {
      setSwapSourceDay(null);
      return;
    }
    const nextOrder = [...activeDayOrder];
    const tmp = nextOrder[dayA];
    nextOrder[dayA] = nextOrder[dayB];
    nextOrder[dayB] = tmp;
    setBalanceSuggestion(null);
    setEditingSlot(null);
    applyScheduleChange({
      runDays: input.runDays,
      longRunDay: activeLongRunDay,
      weekStart: activeWeekStart,
      dayOrder: nextOrder,
      subTMode: activeSubTMode,
      sessionOverrides: swapSessionOverrides(activeOverrides, dayA, dayB),
    });
  };

  const commitOverrides = (
    next: SessionOverrides | undefined,
    nextDated?: DatedSessionOverrides | undefined,
  ) => {
    applyScheduleChange({
      runDays: input.runDays,
      longRunDay: activeLongRunDay,
      weekStart: activeWeekStart,
      dayOrder: activeDayOrder,
      subTMode: activeSubTMode,
      sessionOverrides: next,
      ...(arguments.length > 1 ? { datedOverrides: nextDated } : {}),
    });
  };

  const commitDatedOverrides = (
    nextDated: DatedSessionOverrides | undefined,
  ) => {
    applyScheduleChange({
      runDays: input.runDays,
      longRunDay: activeLongRunDay,
      weekStart: activeWeekStart,
      dayOrder: activeDayOrder,
      subTMode: activeSubTMode,
      datedOverrides: nextDated,
    });
  };

  const withoutDatedSlot = (
    dayIdx: number,
    part?: SessionPart,
  ): DatedSessionOverrides | undefined => {
    const datedKey = makeDatedSlotKey(dateFor(dayIdx), part);
    if (!activeDatedOverrides || !(datedKey in activeDatedOverrides)) {
      return activeDatedOverrides;
    }
    const next = { ...activeDatedOverrides };
    delete next[datedKey];
    return Object.keys(next).length > 0 ? next : undefined;
  };

  const handleEasyDurationChange = (
    dayIdx: number,
    part: SessionPart | undefined,
    durationMin: number,
  ) => {
    setBalanceSuggestion(null);
    if (editScope === 'dated') {
      const datedKey = makeDatedSlotKey(dateFor(dayIdx), part);
      setAnchor(start);
      commitDatedOverrides({
        ...activeDatedOverrides,
        [datedKey]: { kind: 'easy', durationMin },
      });
      return;
    }
    const slot = makeSlotKey(dayIdx, part);
    const nextDated = withoutDatedSlot(dayIdx, part);
    commitOverrides(
      {
        ...activeOverrides,
        [slot]: { kind: 'easy', durationMin },
      },
      nextDated,
    );
  };

  const handleSubTOverrideChange = (
    dayIdx: number,
    part: SessionPart | undefined,
    override: SubTSessionOverride,
  ) => {
    const currentDay = weekly.days[dayIdx];
    const currentSession =
      currentDay.kind === 'doubleSubT' && part
        ? currentDay[part]
        : currentDay.kind === 'subT'
          ? currentDay
          : null;
    if (!currentSession) return;

    const prevSubTMin = getSubTWorkMinutes(currentSession, paces);

    if (editScope === 'dated') {
      const datedKey = makeDatedSlotKey(dateFor(dayIdx), part);
      const nextDated = pruneDatedSessionOverrides(recurringWeekly, {
        ...activeDatedOverrides,
        [datedKey]: override,
      });
      const nextWeekly = applyDatedOverridesForWeek(
        recurringWeekly,
        nextDated,
        weekDates,
        paces,
      );
      const nextDay = nextWeekly.days[dayIdx];
      const nextSession =
        nextDay.kind === 'doubleSubT' && part
          ? nextDay[part]
          : nextDay.kind === 'subT'
            ? nextDay
            : null;
      setAnchor(start);
      commitDatedOverrides(nextDated);
      if (nextSession) {
        const deltaSubT = getSubTWorkMinutes(nextSession, paces) - prevSubTMin;
        const balance = computeEasyBalance4to1(
          nextWeekly,
          deltaSubT,
          longRunIndex,
        );
        setBalanceSuggestion(
          balance ? { dayIdx, scope: 'dated', balance } : null,
        );
      }
      return;
    }

    const slot = makeSlotKey(dayIdx, part);
    const nextOverrides: SessionOverrides = {
      ...activeOverrides,
      [slot]: override,
    };
    const nextPruned = pruneSessionOverrides(baseWeeklyPlan, nextOverrides);
    const nextDated = withoutDatedSlot(dayIdx, part);
    const nextRecurring = applySessionOverrides(
      baseWeeklyPlan,
      nextPruned,
      paces,
    );
    const nextWeekly = applyDatedOverridesForWeek(
      nextRecurring,
      nextDated,
      weekDates,
      paces,
    );
    const nextDay = nextWeekly.days[dayIdx];
    const nextSession =
      nextDay.kind === 'doubleSubT' && part
        ? nextDay[part]
        : nextDay.kind === 'subT'
          ? nextDay
          : null;
    commitOverrides(nextPruned, nextDated);
    if (nextSession) {
      const deltaSubT = getSubTWorkMinutes(nextSession, paces) - prevSubTMin;
      const balance = computeEasyBalance4to1(
        nextWeekly,
        deltaSubT,
        longRunIndex,
      );
      setBalanceSuggestion(
        balance ? { dayIdx, scope: 'weekly', balance } : null,
      );
    }
  };

  const handleResetSlot = (dayIdx: number, part?: SessionPart) => {
    setBalanceSuggestion(null);
    const datedKey = makeDatedSlotKey(dateFor(dayIdx), part);
    if (activeDatedOverrides && datedKey in activeDatedOverrides) {
      const nextDated = { ...activeDatedOverrides };
      delete nextDated[datedKey];
      commitDatedOverrides(
        Object.keys(nextDated).length > 0 ? nextDated : undefined,
      );
      return;
    }
    const slot = makeSlotKey(dayIdx, part);
    if (!activeOverrides || !(slot in activeOverrides)) return;
    const next = { ...activeOverrides };
    delete next[slot];
    commitOverrides(Object.keys(next).length > 0 ? next : undefined);
  };

  const handleJoinEasyDouble = (dayIdx: number) => {
    const day = weekly.days[dayIdx];
    if (day.kind !== 'double') return;
    setBalanceSuggestion(null);
    const combined = combineDoubleEasyMinutes(day);
    const date = dateFor(dayIdx);
    if (editScope === 'dated') {
      const next: DatedSessionOverrides = {
        ...activeDatedOverrides,
        [makeDatedSlotKey(date)]: { kind: 'easy', durationMin: combined },
      };
      delete next[makeDatedSlotKey(date, 'morning')];
      delete next[makeDatedSlotKey(date, 'afternoon')];
      setAnchor(start);
      commitDatedOverrides(next);
      return;
    }
    const nextOverrides: SessionOverrides = {
      ...activeOverrides,
      [makeSlotKey(dayIdx)]: { kind: 'easy', durationMin: combined },
    };
    delete nextOverrides[makeSlotKey(dayIdx, 'morning')];
    delete nextOverrides[makeSlotKey(dayIdx, 'afternoon')];
    const nextDated = activeDatedOverrides
      ? { ...activeDatedOverrides }
      : undefined;
    if (nextDated) {
      delete nextDated[makeDatedSlotKey(date)];
      delete nextDated[makeDatedSlotKey(date, 'morning')];
      delete nextDated[makeDatedSlotKey(date, 'afternoon')];
    }
    commitOverrides(
      nextOverrides,
      nextDated && Object.keys(nextDated).length > 0 ? nextDated : undefined,
    );
  };

  const handleApplyEasyBalance = (allocations: EasySlotAllocation[]) => {
    const scope = balanceSuggestion?.scope ?? editScope;
    setBalanceSuggestion(null);
    if (scope === 'dated') {
      const nextDated: DatedSessionOverrides = { ...activeDatedOverrides };
      for (const alloc of allocations) {
        nextDated[makeDatedSlotKey(dateFor(alloc.dayIdx), alloc.part)] = {
          kind: 'easy',
          durationMin: alloc.toMin,
        };
      }
      setAnchor(start);
      commitDatedOverrides(nextDated);
      return;
    }
    const next: SessionOverrides = { ...activeOverrides };
    let nextDated = activeDatedOverrides
      ? { ...activeDatedOverrides }
      : undefined;
    for (const alloc of allocations) {
      next[alloc.slot] = { kind: 'easy', durationMin: alloc.toMin };
      if (nextDated) {
        delete nextDated[makeDatedSlotKey(dateFor(alloc.dayIdx), alloc.part)];
      }
    }
    commitOverrides(
      next,
      nextDated && Object.keys(nextDated).length > 0 ? nextDated : undefined,
    );
  };

  const handleResetAllOverrides = () => {
    setBalanceSuggestion(null);
    setEditingSlot(null);
    if (overrideCount > 0 || totalDatedOverrideCount > 0) {
      commitOverrides(undefined, undefined);
    }
    if (chosen.some(Boolean)) {
      const dates = { ...replacements };
      for (let i = 0; i < 7; i++) {
        delete dates[dateFor(i)];
      }
      persist({ ...library, plans: { ...library.plans, [id]: dates } });
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setBalanceSuggestion(null);
    applyScheduleChange(previous, false);
  };

  const handleReset = () => {
    if (isDefaultSchedule) return;
    setBalanceSuggestion(null);
    setEditingSlot(null);
    applyScheduleChange({
      runDays: undefined,
      longRunDay: undefined,
      weekStart: undefined,
      dayOrder: undefined,
      subTMode: undefined,
      sessionOverrides: undefined,
      datedOverrides: undefined,
    });
  };
  const { nextPlan, nextPlanUrl } = (() => {
    const tier = PLAN_HOURS.reduce((p, c) =>
      Math.abs(c - input.weeklyHours) < Math.abs(p - input.weeklyHours) ? c : p,
    );
    const idx = PLAN_HOURS.indexOf(tier as PlanHours);
    const nextHours =
      idx >= 0 && idx < PLAN_HOURS.length - 1 ? PLAN_HOURS[idx + 1] : null;
    return {
      nextPlan: nextHours ? buildAdaptedWeeklyPlan(nextHours, input) : null,
      nextPlanUrl: nextHours
        ? `?${encodePlanInput({ ...input, unit, weeklyHours: nextHours })}${isTrueLabsPreview() ? window.location.hash : ''}`
        : null,
    };
  })();

  const dayLabel = (day: string) => DAY_LABELS[day]?.[locale] ?? day;

  const paceForSession = (session: DaySession): string | null => {
    if (session.kind === 'rest') return null;
    if (session.kind === 'easy' || session.kind === 'double') {
      return formatDisplayRange(ranges.easy);
    }
    const s = session as SubTSession;
    return formatDisplayRange(ranges[s.paceColumn]);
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
    if (s.repDistanceM !== undefined && s.repDistanceM > 0) {
      return `${s.reps} × ${formatDistanceForUnit(s.repDistanceM, unit)}`;
    }
    return `${s.reps} × ${s.repDurationMin} min`;
  };

  const sessionDesc = (session: DaySession, minutes?: number): string => {
    if (session.kind === 'rest') return '';
    if (session.kind === 'easy') return `${session.durationMin} min`;
    if (session.kind === 'double') return '';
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
    const note =
      s.intensityNote && paces.model !== 'bakken'
        ? `: ${s.intensityNote === '~95% of marathon pace (gateway intensity)' ? t('plan.gatewayIntensity') : s.intensityNote}`
        : '';
    const wucd = text.wucd;
    const recLabel = text.recovery;
    const duration = t('plan.totalMinutes').replace(
      '{minutes}',
      String(minutes ?? s.totalDurationMin),
    );
    return `${duration} (${wucd}) · ${rec} ${recLabel}${note}`;
  };

  const effectiveTargetRace: TaperTargetRace | undefined =
    input.targetRace ?? (input.marathonDate ? 'marathon' : undefined);
  const rawEffectiveTargetRaceDate = input.targetRaceDate ?? input.marathonDate;
  const effectiveTargetRaceDate =
    rawEffectiveTargetRaceDate && parseIsoDate(rawEffectiveTargetRaceDate)
      ? rawEffectiveTargetRaceDate
      : undefined;
  const rawEffectiveMarathonDate =
    input.targetRace === 'marathon' && input.targetRaceDate
      ? input.targetRaceDate
      : input.marathonDate;
  const effectiveMarathonDate =
    rawEffectiveMarathonDate && parseIsoDate(rawEffectiveMarathonDate)
      ? rawEffectiveMarathonDate
      : undefined;
  const hasMarathon = Boolean(effectiveMarathonDate);

  const todayISO = getTodayLocalISO();
  const activeTaperPlan = getTaperPlan(taperRace);
  const activeRecoveryPlan = getReverseTaperPlan(taperRace);
  const anchoredTaper = effectiveTargetRaceDate
    ? anchorTaperPlan(activeTaperPlan, effectiveTargetRaceDate, 'taper')
    : null;
  const anchoredRecovery = effectiveTargetRaceDate
    ? anchorTaperPlan(activeRecoveryPlan, effectiveTargetRaceDate, 'recovery')
    : null;

  const dateLocaleCode = locale === 'en' ? 'en-US' : locale;
  const parsedRaceDate = effectiveTargetRaceDate
    ? parseLocalISODate(effectiveTargetRaceDate)
    : null;
  const formattedRaceDate = parsedRaceDate
    ? parsedRaceDate.toLocaleDateString(dateLocaleCode, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  const handleUpdateRaceDate = (nextDate: string) => {
    const cleanDate = nextDate.trim() || undefined;
    const nextTargetRace: TaperTargetRace | undefined = cleanDate
      ? (effectiveTargetRace ?? taperRace)
      : input.targetRace;
    const nextMarathonDate =
      nextTargetRace === 'marathon' ? cleanDate : undefined;
    const updatedInput = {
      ...input,
      targetRace: nextTargetRace,
      targetRaceDate: cleanDate,
      marathonDate: nextMarathonDate,
      marathonWeeks: nextMarathonDate ? input.marathonWeeks : undefined,
      marathonWorkoutMode: nextMarathonDate
        ? input.marathonWorkoutMode
        : undefined,
    };
    const updatedPlan: SavedPlan = {
      ...plan,
      input: updatedInput,
      updatedAt: new Date().toISOString(),
    };
    const nextTab: PlanTab =
      tab === 'marathon' && !(nextTargetRace === 'marathon' && cleanDate)
        ? 'taper'
        : tab;
    setPlan(updatedPlan);
    if (nextTab !== tab) setTab(nextTab);
    commitPlanEdit(updatedPlan, { tab: nextTab });
    setEditingDate(false);
  };

  const taperTitleKey: Record<TaperFilterRace, TranslationKey> = {
    '5k': anchoredTaper ? 'taper.title.5kShort' : 'taper.title.5k',
    '10k': anchoredTaper ? 'taper.title.10kShort' : 'taper.title.10k',
    half: anchoredTaper ? 'taper.title.halfShort' : 'taper.title.half',
  };
  const recoveryTitleKey: Record<TaperFilterRace, TranslationKey> = {
    '5k': 'taper.title.recovery5k',
    '10k': 'taper.title.recovery10k',
    half: 'taper.title.recoveryHalf',
  };

  const tabs = [
    { id: 'week' as const, label: t('plan.week') },
    { id: 'paces' as const, label: text.paces },
    { id: 'taper' as const, label: t('taper.tab') },
    ...(hasMarathon
      ? [
          {
            id: 'marathon' as const,
            label: text.marathon,
          },
        ]
      : []),
  ];

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const nextIndex = tabIndexForKey(e.key, index, tabs.length);
    if (nextIndex === null) return;
    e.preventDefault();
    const nextTab = tabs[nextIndex].id;
    selectTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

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
          <h2 className="pv-plan-name" aria-live="polite">
            {planLabel(weekly.label)}
          </h2>
          <p className="pv-5k">
            5K:{' '}
            <span className="pv-5k-val">{formatTime(paces.fiveKSeconds)}</span>
          </p>
        </div>
        <div className="pv-header-actions">
          <button
            type="button"
            className={`pv-share-btn pv-edit-btn ${editing ? 'is-active' : ''}`}
            onClick={() => setDraftUnit(editing ? null : unit)}
            aria-expanded={editing}
            aria-controls={editing ? editorId : undefined}
            aria-label={text.editInputs}
          >
            <svg
              className="pv-share-icon"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
              <path d="m15 5 4 4" />
            </svg>
            <span className="pv-share-label">{text.editInputs}</span>
          </button>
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
          <button
            type="button"
            className="pv-share-btn"
            onClick={handlePrint}
            aria-label={t('marathon.print')}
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
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            <span className="pv-share-label">{t('marathon.print')}</span>
          </button>
          <div
            className="unit-toggle"
            role="group"
            aria-label={t('plan.displayModeAria')}
          >
            {(['road', 'treadmill'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={displayMode === mode}
                className={`unit-toggle-btn ${displayMode === mode ? 'is-active' : ''}`}
                onClick={() => setDisplayMode(mode)}
              >
                {mode === 'road' ? t('plan.modeRoad') : t('plan.modeTreadmill')}
              </button>
            ))}
          </div>
          <div className="unit-toggle" role="group" aria-label={text.unit}>
            {(['km', 'mile'] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={selectedUnit === u}
                className={`unit-toggle-btn ${selectedUnit === u ? 'is-active' : ''}`}
                onClick={() => handleUnitChange(u)}
              >
                {u === 'km' ? 'km' : 'mi'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Share status feedback */}
      <div className="pv-share-status-wrap" role="status" aria-live="polite">
        {shareStatus && (
          <p className={`pv-share-status pv-share-status--${shareStatus.tone}`}>
            {shareStatus.message}
          </p>
        )}
      </div>
      {/* Inline Plan Editor */}
      {editing && (
        <section
          id={editorId}
          className="pv-editor"
          aria-label={text.editInputs}
        >
          <TrainingForm
            locale={locale}
            compact
            initialValues={{ ...input, unit: selectedUnit }}
            onSubmitPlan={handlePlanUpdate}
            onCancel={() => setDraftUnit(null)}
          />
          <button
            type="button"
            className="pv-reset"
            onClick={() => resetPlan(locale, text.confirmReset)}
          >
            {text.reset}
          </button>
        </section>
      )}

      <TrueLabsCard
        locale={locale}
        placement="plan"
        preview={isTrueLabsPreview()}
      />

      {/* Tabs */}
      <div className="pv-tabs" role="tablist" aria-label={t('plan.title')}>
        {tabs.map((item, index) => (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[item.id] = el;
            }}
            {...tabProps(tabIdPrefix, item.id, tab)}
            type="button"
            className={`pv-tab ${tab === item.id ? 'is-active' : ''}`}
            onClick={() => selectTab(item.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <WorkoutControls
        locale={locale}
        unit={unit}
        settings={settings}
        onChange={(workoutSettings) =>
          syncPlanInput({ ...input, workoutSettings })
        }
      />
      <CalendarExport
        key={
          tab +
          (effectiveMarathonDate ?? '') +
          (effectiveTargetRaceDate ?? '') +
          (effectiveTargetRace ?? '') +
          (selectedWeek ?? '')
        }
        selectedWeek={tab === 'week' ? selectedWeek : undefined}
        replacements={replacements}
        locale={locale}
        weekly={recurringWeekly}
        paces={paces}
        unit={unit}
        input={input}
        tab={tab}
      />
      {/* Tab: Week */}
      <div {...panelProps(tabIdPrefix, 'week', tab)} className="pv-week">
        <div className="wl-week">
          <div>
            <button
              type="button"
              aria-label={copy.prev}
              onClick={() => setAnchor(addDays(start, -7))}
            >
              <svg width="16" height="16" aria-hidden="true">
                <path
                  d="M11 2L5 8l6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </button>
            <input
              type="date"
              aria-label={t('plan.week')}
              value={start}
              onChange={(e) => {
                if (e.target.value) setAnchor(e.target.value);
              }}
            />
            <button
              type="button"
              aria-label={copy.next}
              onClick={() => setAnchor(addDays(start, 7))}
            >
              <svg width="16" height="16" aria-hidden="true">
                <path
                  d="M5 2l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </button>
          </div>
          <button type="button" onClick={() => setPicker(-1)}>
            {copy.library}
          </button>
        </div>
        {failed && picker === null && <p role="alert">{copy.error}</p>}
        {picker !== null && (
          <WorkoutLibrary
            input={input}
            locale={locale}
            unit={unit}
            paces={paces}
            workouts={library.workouts}
            initialDraft={pickerDraft}
            date={picker < 0 ? undefined : dateLabel(picker)}
            session={picker < 0 ? undefined : weekly.days[picker]}
            save={(workouts) => persist({ ...library, workouts })}
            apply={(w) => replace(picker, w)}
            close={() => {
              setPicker(null);
              setPickerDraft(undefined);
            }}
          />
        )}
        <section className="pv-summary" aria-label={t('plan.summaryRegion')}>
          <div className="pv-summary-metrics">
            <div className="pv-summary-metric">
              <span className="pv-summary-label">
                {t('plan.summaryWeeklyTime')}
              </span>
              <span className="pv-summary-val">
                {formatWeeklyDuration(weeklySummary.totalMinutes)}
              </span>
              <span className="pv-summary-sub">
                {totalCustomized > 0 &&
                Math.round(weeklySummary.totalMinutes) !==
                  Math.round(baseSummary.totalMinutes) ? (
                  <>
                    {sc.baseSummary.replace(
                      '{value}',
                      formatWeeklyDuration(baseSummary.totalMinutes),
                    )}{' '}
                    (
                    {weeklySummary.totalMinutes >= baseSummary.totalMinutes
                      ? '+'
                      : '−'}
                    {Math.abs(
                      Math.round(
                        weeklySummary.totalMinutes - baseSummary.totalMinutes,
                      ),
                    )}{' '}
                    min) ·{' '}
                  </>
                ) : input.weeklyHours >= 9 ? (
                  <>
                    {t('plan.weeklyTarget')}{' '}
                    {formatWeeklyDuration(input.weeklyHours * 60)} ·{' '}
                  </>
                ) : null}
                {t('plan.summaryMinutes').replace(
                  '{minutes}',
                  String(Math.round(weeklySummary.totalMinutes)),
                )}
              </span>
            </div>
            <div className="pv-summary-metric">
              <span className="pv-summary-label">
                {t('plan.summaryEstDistance')}
              </span>
              <span className="pv-summary-val">
                {formatEstimatedDistance(
                  weeklySummary.distanceKm,
                  unit,
                  locale,
                )}
              </span>
              <span className="pv-summary-sub">
                {totalCustomized > 0 &&
                Math.abs(weeklySummary.distanceKm - baseSummary.distanceKm) >=
                  0.1
                  ? sc.baseSummary.replace(
                      '{value}',
                      formatEstimatedDistance(
                        baseSummary.distanceKm,
                        unit,
                        locale,
                      ),
                    )
                  : t('plan.summaryAtTargetPaces')}
              </span>
            </div>
            <div className="pv-summary-metric pv-summary-metric--quality">
              <span className="pv-summary-label">
                {weeklySummary.xMinutes
                  ? t('plan.quality')
                  : t('plan.summarySubTQuality')}
              </span>
              <span className="pv-summary-val pv-summary-val--subt">
                {weeklySummary.xMinutes
                  ? formatVolumePercent(qualityPct, locale) + '%'
                  : subTPctDisplay}
              </span>
              <span className="pv-summary-sub">
                {weeklySummary.xMinutes
                  ? `Sub-T ${weeklySummary.subTMinutes} min · X ${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(weeklySummary.xMinutes)} min`
                  : totalCustomized > 0 &&
                      weeklySummary.subTMinutes !== baseSummary.subTMinutes
                    ? `${weeklySummary.subTMinutes} min · ${sc.baseSummary.replace('{value}', `${baseSummary.subTMinutes} min`)} (${weeklySummary.subTMinutes >= baseSummary.subTMinutes ? '+' : '−'}${Math.abs(weeklySummary.subTMinutes - baseSummary.subTMinutes)} min)`
                    : input.doubleThreshold || input.weeklyHours > 9
                      ? `${weeklySummary.subTMinutes} min`
                      : t('plan.summarySubTSub').replace(
                          '{minutes}',
                          String(weeklySummary.subTMinutes),
                        )}
              </span>
            </div>
          </div>
          {!hasChanges && (
            <WeeklySummaryBar
              locale={locale}
              subTPct={weeklySummary.xMinutes ? qualityPct : subTPct}
              includesX={Boolean(weeklySummary.xMinutes)}
              easyPct={easyPct}
            />
          )}
          {totalCustomized > 0 &&
            !input.doubleThreshold &&
            (subTPct > 25 || subTPct < 20) && (
              <p className="form-hint" role="status" style={{ marginTop: 8 }}>
                {subTPct > 25 ? sc.qualityHighHint : sc.qualityLowHint}
              </p>
            )}
        </section>

        {input.doubleThreshold && (
          <p className="form-hint" role="status">
            {t('plan.easyIncludes')}{' '}
            {qualityPct > 30 && <strong>{t('plan.qualityWarning')}</strong>}{' '}
            {input.xSession &&
              !weeklySummary.xMinutes &&
              t(weekly.xBlocked ? 'plan.xBlocked' : 'plan.xHint')}
          </p>
        )}
        {weekly.advancedDoubles && (
          <p className="form-hint pv-advanced" role="status">
            {Math.round(weeklySummary.totalMinutes) >
              Math.round(input.weeklyHours * 60) && (
              <strong>
                {t('plan.overBudget')} (+
                {Math.round(weeklySummary.totalMinutes) -
                  Math.round(input.weeklyHours * 60)}{' '}
                min).{' '}
              </strong>
            )}
            {t('plan.advancedWarning')} {t('plan.budgetNote')}
          </p>
        )}
        {/* Schedule Toolbar */}
        <section
          className="pv-schedule-toolbar"
          aria-label={t('schedule.controls')}
        >
          <div className="pv-toolbar-groups">
            {/* Days segmented control */}
            <div className="pv-toolbar-group">
              <span className="pv-toolbar-label">{t('schedule.days')}</span>
              <div
                className="pv-seg"
                role="group"
                aria-label={t('schedule.daysAria')}
              >
                {VALID_RUN_DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={activeRunDays === d}
                    className={`pv-seg-btn ${activeRunDays === d ? 'is-active' : ''}`}
                    onClick={() => handleRunDaysChange(d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* Long run segmented control */}
            <div className="pv-toolbar-group">
              <span className="pv-toolbar-label">{t('schedule.longRun')}</span>
              <div
                className="pv-seg"
                role="group"
                aria-label={t('schedule.longRunAria')}
              >
                {(
                  [
                    { value: 'saturday' as const, label: t('day.sat') },
                    { value: 'sunday' as const, label: t('day.sun') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={
                      longRunIndex === (opt.value === 'saturday' ? 5 : 6)
                    }
                    className={`pv-seg-btn ${longRunIndex === (opt.value === 'saturday' ? 5 : 6) ? 'is-active' : ''}`}
                    onClick={() => handleLongRunChange(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Week start segmented control */}
            <div className="pv-toolbar-group">
              <span className="pv-toolbar-label">
                {t('schedule.weekStart')}
              </span>
              <div
                className="pv-seg"
                role="group"
                aria-label={t('schedule.weekStartAria')}
              >
                {(
                  [
                    { value: 'monday' as const, label: t('day.mon') },
                    { value: 'sunday' as const, label: t('day.sun') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={activeWeekStart === opt.value}
                    className={`pv-seg-btn ${activeWeekStart === opt.value ? 'is-active' : ''}`}
                    onClick={() => handleWeekStartChange(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sub-T Time / Distance segmented control */}
            <div className="pv-toolbar-group">
              <span className="pv-toolbar-label">{t('schedule.subTMode')}</span>
              <div
                className="pv-seg"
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
                    className={`pv-seg-btn ${activeSubTMode === opt.value ? 'is-active' : ''}`}
                    onClick={() => handleSubTModeChange(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pv-toolbar-actions">
            <button
              type="button"
              className="pv-ghost-btn"
              onClick={handleUndo}
              disabled={history.length === 0}
            >
              {t('schedule.undo')}
            </button>
            <button
              type="button"
              className="pv-ghost-btn"
              onClick={handleReset}
              disabled={isDefaultSchedule}
            >
              {t('schedule.reset')}
            </button>
          </div>
        </section>

        {/* Non-blocking NSM recovery warning when Sub-T days are adjacent */}
        {adjacentSubTPairs.length > 0 && (
          <div className="pv-recovery-warning" role="status">
            <svg
              className="pv-warning-icon"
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
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <div className="pv-warning-text">
              <strong className="pv-warning-title">
                {t('schedule.adjacentWarningTitle')}
              </strong>
              <span className="pv-warning-body">
                {t('schedule.adjacentWarningBody').replace(
                  '{days}',
                  adjacentSubTPairs
                    .map(
                      ([a, b]) =>
                        `${dayLabel(DAYS_OF_WEEK[a])} & ${dayLabel(DAYS_OF_WEEK[b])}`,
                    )
                    .join(', '),
                )}
              </span>
            </div>
          </div>
        )}

        <div className="sie-scope-bar">
          <div className="sie-scope-group">
            <span className="sie-scope-label">{sc.scopeLabel}</span>
            <div className="pv-seg" role="group" aria-label={sc.scopeLabel}>
              <button
                type="button"
                aria-pressed={editScope === 'weekly'}
                className={`pv-seg-btn ${editScope === 'weekly' ? 'is-active' : ''}`}
                onClick={() => setEditScope('weekly')}
              >
                {sc.scopeWeekly}
              </button>
              <button
                type="button"
                aria-pressed={editScope === 'dated'}
                className={`pv-seg-btn ${editScope === 'dated' ? 'is-active' : ''}`}
                onClick={() => setEditScope('dated')}
              >
                {sc.scopeDated.replace('{date}', shortStartLabel)}
              </button>
            </div>
          </div>
          {totalCustomized > 0 && (
            <div className="sie-scope-group">
              <span className="sie-edited-pill">
                {totalCustomized === 1
                  ? sc.modifiedOne
                  : sc.modifiedMany.replace('{count}', String(totalCustomized))}
              </span>
              <button
                type="button"
                className="sie-inline-reset"
                onClick={handleResetAllOverrides}
              >
                {sc.resetAll}
              </button>
            </div>
          )}
        </div>

        {displayDayIndices.map((weekdayIdx) => {
          const day = DAYS_OF_WEEK[weekdayIdx];
          const scheduled = weekly.days[weekdayIdx];
          const recurringScheduled = recurringWeekly.days[weekdayIdx];
          const baseScheduled = baseWeeklyPlan.days[weekdayIdx];
          const sessions =
            scheduled.kind === 'doubleSubT'
              ? [scheduled.morning, scheduled.afternoon]
              : [scheduled];
          const recurringSessions =
            recurringScheduled.kind === 'doubleSubT'
              ? [recurringScheduled.morning, recurringScheduled.afternoon]
              : [recurringScheduled];
          const baseSessions =
            baseScheduled.kind === 'doubleSubT'
              ? [baseScheduled.morning, baseScheduled.afternoon]
              : [baseScheduled];
          const session = sessions[0];
          const custom =
            scheduled.kind === 'easy' && scheduled.xSession
              ? makeXSession(paces, scheduled.xSessionReps)
              : chosen[weekdayIdx];
          const volume = custom && workoutVolume(custom, paces);
          const isSelected = swapSourceDay === weekdayIdx;
          const isSwapTarget =
            swapSourceDay !== null && swapSourceDay !== weekdayIdx;
          const isDragging = dragSourceDay === weekdayIdx;
          const isDropTarget =
            dragOverDay === weekdayIdx &&
            dragSourceDay !== null &&
            dragSourceDay !== weekdayIdx;
          const dayBalance =
            balanceSuggestion?.dayIdx === weekdayIdx
              ? balanceSuggestion.balance
              : null;
          return (
            <div
              key={day}
              draggable
              onDragStart={(e) => {
                setDragSourceDay(weekdayIdx);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(weekdayIdx));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverDay !== weekdayIdx) setDragOverDay(weekdayIdx);
              }}
              onDragLeave={() => {
                if (dragOverDay === weekdayIdx) setDragOverDay(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const sourceIdx = dragSourceDay;
                setDragSourceDay(null);
                setDragOverDay(null);
                if (
                  sourceIdx !== null &&
                  Number.isInteger(sourceIdx) &&
                  sourceIdx >= 0 &&
                  sourceIdx <= 6
                ) {
                  handleSwapDays(sourceIdx, weekdayIdx);
                }
              }}
              onDragEnd={() => {
                setDragSourceDay(null);
                setDragOverDay(null);
              }}
              className={`pv-day pv-day--${session.kind} ${isSelected ? 'is-swap-source' : ''} ${isDragging ? 'is-dragging' : ''} ${isDropTarget ? 'is-drop-target' : ''}`}
            >
              <div className="pv-day-lead">
                <span
                  className="pv-drag-handle"
                  aria-hidden="true"
                  title={t('schedule.reorderAria').replace(
                    '{day}',
                    dayLabel(day),
                  )}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="currentColor"
                  >
                    <circle cx="5.5" cy="3.5" r="1.2" />
                    <circle cx="10.5" cy="3.5" r="1.2" />
                    <circle cx="5.5" cy="8" r="1.2" />
                    <circle cx="10.5" cy="8" r="1.2" />
                    <circle cx="5.5" cy="12.5" r="1.2" />
                    <circle cx="10.5" cy="12.5" r="1.2" />
                  </svg>
                </span>
                <div className="pv-day-name">{dayLabel(day)}</div>
              </div>
              <div className="pv-day-content">
                {custom && volume ? (
                  <>
                    <strong style={{ overflowWrap: 'anywhere' }}>
                      {custom.name}
                    </strong>
                    <span className="pv-day-desc">
                      {dateLabel(weekdayIdx)} · {duration(volume.totalMinutes)}
                    </span>
                    <SessionDistance
                      distanceKm={volume.distanceKm}
                      unit={unit}
                      locale={locale}
                    />
                    <span className="pv-day-desc">
                      {buildCustomWorkout(custom, paces, unit, locale).notes}
                    </span>
                    {scheduled.kind === 'subT' && (
                      <div className="wl-actions">
                        <button
                          type="button"
                          onClick={() => {
                            setPickerDraft(undefined);
                            setPicker(weekdayIdx);
                          }}
                        >
                          {copy.replace}
                        </button>
                        <button
                          type="button"
                          onClick={() => replace(weekdayIdx)}
                        >
                          {copy.restore}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {sessions.map((runSession, index) => {
                      const part: SessionPart | undefined =
                        scheduled.kind === 'doubleSubT'
                          ? index === 0
                            ? 'morning'
                            : 'afternoon'
                          : undefined;
                      const slot = makeSlotKey(weekdayIdx, part);
                      const datedSlot = makeDatedSlotKey(
                        dateFor(weekdayIdx),
                        part,
                      );
                      const recurringRunSession = recurringSessions[index];
                      const baseRunSession = baseSessions[index];
                      const isSlotDated = Boolean(
                        activeDatedOverrides?.[datedSlot],
                      );
                      const isSlotEdited =
                        isSlotDated || Boolean(activeOverrides?.[slot]);
                      const isSlotOpen = editingSlot === slot;
                      let easyStepper: {
                        durationMin: number;
                        baseDurationMin: number;
                        forceEdited: boolean;
                        resetLabel?: string;
                      } | null = null;
                      if (runSession.kind === 'easy' && !runSession.xSession) {
                        const doubleRef =
                          isSlotDated && recurringRunSession.kind === 'double'
                            ? recurringRunSession
                            : !isSlotDated && baseRunSession.kind === 'double'
                              ? baseRunSession
                              : null;
                        if (doubleRef) {
                          easyStepper = {
                            durationMin: runSession.durationMin,
                            baseDurationMin:
                              doubleRef.morning.durationMin +
                              doubleRef.afternoon.durationMin,
                            forceEdited: true,
                            resetLabel: sc.splitEasySessions,
                          };
                        } else if (
                          isSlotDated &&
                          recurringRunSession.kind === 'easy'
                        ) {
                          easyStepper = {
                            durationMin: runSession.durationMin,
                            baseDurationMin: recurringRunSession.durationMin,
                            forceEdited: false,
                          };
                        } else if (
                          baseRunSession.kind === 'easy' &&
                          recurringRunSession.kind === 'easy'
                        ) {
                          easyStepper = {
                            durationMin: runSession.durationMin,
                            baseDurationMin: baseRunSession.durationMin,
                            forceEdited: false,
                          };
                        }
                      }
                      const pace = paceForSession(runSession);
                      const stepBreakdown: SessionStepBreakdown | null =
                        runSession.kind === 'subT'
                          ? getSessionStepBreakdown(
                              { kind: 'weekly_subT', session: runSession },
                              paces,
                              unit,
                              locale,
                              displayMode,
                              settings,
                            )
                          : null;
                      const desc =
                        runSession.kind === 'rest'
                          ? t('schedule.restSubtitle')
                          : runSession.kind === 'easy'
                            ? ''
                            : sessionDesc(
                                runSession,
                                stepBreakdown?.totalDurationMin,
                              );

                      return (
                        <div className="pv-run" key={index}>
                          {sessions.length > 1 && (
                            <strong>
                              {index === 0
                                ? t('plan.morning')
                                : t('plan.afternoon')}{' '}
                            </strong>
                          )}
                          <div className="sie-title-row">
                            <span
                              className="pv-day-title"
                              style={{ color: sessionColor(runSession) }}
                            >
                              {sessionTitle(runSession)}
                            </span>
                            {isSlotEdited && runSession.kind === 'subT' && (
                              <span className="sie-edited-pill">
                                {sc.editedBadge}
                              </span>
                            )}
                          </div>
                          {desc && <span className="pv-day-desc">{desc}</span>}
                          {easyStepper && (
                            <EasyInlineStepper
                              locale={locale}
                              durationMin={easyStepper.durationMin}
                              baseDurationMin={easyStepper.baseDurationMin}
                              forceEdited={easyStepper.forceEdited}
                              resetLabel={easyStepper.resetLabel}
                              onChange={(mins) =>
                                handleEasyDurationChange(
                                  weekdayIdx,
                                  undefined,
                                  mins,
                                )
                              }
                              onReset={() => handleResetSlot(weekdayIdx)}
                            />
                          )}
                          {runSession.kind === 'double' &&
                          baseRunSession.kind === 'double' &&
                          recurringRunSession.kind === 'double' ? (
                            <>
                              {(['morning', 'afternoon'] as const).map(
                                (dblPart) => {
                                  const run = runSession[dblPart];
                                  const baseRun = baseRunSession[dblPart];
                                  const recurringRun =
                                    recurringRunSession[dblPart];
                                  const isDblDated = Boolean(
                                    activeDatedOverrides?.[
                                      makeDatedSlotKey(
                                        dateFor(weekdayIdx),
                                        dblPart,
                                      )
                                    ],
                                  );
                                  const prefix = t(`plan.${dblPart}`);
                                  return (
                                    <div
                                      className="pv-double-session"
                                      key={dblPart}
                                    >
                                      <EasyInlineStepper
                                        locale={locale}
                                        labelPrefix={prefix}
                                        durationMin={run.durationMin}
                                        baseDurationMin={
                                          isDblDated
                                            ? recurringRun.durationMin
                                            : baseRun.durationMin
                                        }
                                        onChange={(mins) =>
                                          handleEasyDurationChange(
                                            weekdayIdx,
                                            dblPart,
                                            mins,
                                          )
                                        }
                                        onReset={() =>
                                          handleResetSlot(weekdayIdx, dblPart)
                                        }
                                      />{' '}
                                      <SessionDistance
                                        distanceKm={
                                          computeSessionVolume(run, paces)
                                            .distanceKm
                                        }
                                        unit={unit}
                                        locale={locale}
                                      />
                                    </div>
                                  );
                                },
                              )}
                              <div className="sie-easy-join-row">
                                <button
                                  type="button"
                                  className="sie-join-btn"
                                  onClick={() =>
                                    handleJoinEasyDouble(weekdayIdx)
                                  }
                                >
                                  {sc.joinEasySessions}
                                </button>
                              </div>
                            </>
                          ) : (
                            runSession.kind !== 'rest' && (
                              <SessionDistance
                                distanceKm={
                                  computeSessionVolume(
                                    runSession,
                                    paces,
                                    settings,
                                  ).distanceKm
                                }
                                unit={unit}
                                locale={locale}
                              />
                            )
                          )}
                          {pace && (
                            <span className="pv-day-pace">
                              {pace}{' '}
                              <span className="pv-day-pace-unit">
                                {unitLabel}
                              </span>
                            </span>
                          )}
                          {stepBreakdown && (
                            <div
                              className="pv-step-chips"
                              role="list"
                              aria-label={t('plan.stepBreakdownAria')}
                            >
                              <span
                                className="pv-step-chip pv-step-chip--easy"
                                role="listitem"
                              >
                                {t('plan.stepWarmup')} {stepBreakdown.warmupMin}{' '}
                                min · {stepBreakdown.easyPace}
                              </span>
                              <span
                                className="pv-step-arrow"
                                aria-hidden="true"
                              >
                                →
                              </span>
                              <span
                                className="pv-step-chip pv-step-chip--main"
                                role="listitem"
                              >
                                {t('plan.stepMain')}{' '}
                                {stepBreakdown.mainSetSummary} ·{' '}
                                {stepBreakdown.repPace}
                                {stepBreakdown.recoveryInterval
                                  ? ` (${stepBreakdown.recoveryInterval} ${t('plan.stepRecoveryShort')})`
                                  : ''}
                              </span>
                              <span
                                className="pv-step-arrow"
                                aria-hidden="true"
                              >
                                →
                              </span>
                              <span
                                className="pv-step-chip pv-step-chip--easy"
                                role="listitem"
                              >
                                {t('plan.stepCooldown')}{' '}
                                {stepBreakdown.cooldownMin} min ·{' '}
                                {stepBreakdown.easyPace}
                              </span>
                            </div>
                          )}
                          {runSession.kind === 'subT' &&
                            baseRunSession.kind === 'subT' && (
                              <>
                                <div className="wl-actions">
                                  <button
                                    type="button"
                                    aria-expanded={isSlotOpen}
                                    onClick={() =>
                                      setEditingSlot(isSlotOpen ? null : slot)
                                    }
                                  >
                                    {isSlotOpen
                                      ? sc.doneEditing
                                      : sc.editSession}
                                  </button>
                                  {scheduled.kind === 'subT' && (
                                    <button
                                      type="button"
                                      aria-label={
                                        copy.replace +
                                        ', ' +
                                        dateLabel(weekdayIdx)
                                      }
                                      onClick={() => {
                                        setPickerDraft(
                                          sessionToBuilderWorkout(
                                            runSession,
                                            paces,
                                            unit,
                                            locale,
                                            settings,
                                          ),
                                        );
                                        setPicker(weekdayIdx);
                                      }}
                                    >
                                      {sc.fullBuilderBtn}
                                    </button>
                                  )}
                                  {isSlotEdited && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleResetSlot(weekdayIdx, part)
                                      }
                                    >
                                      {sc.resetSession}
                                    </button>
                                  )}
                                </div>
                                {isSlotOpen && (
                                  <SubTInlineEditor
                                    locale={locale}
                                    session={runSession}
                                    baseSession={baseRunSession}
                                    paces={paces}
                                    unit={unit}
                                    displayMode={displayMode}
                                    isEdited={isSlotEdited}
                                    onApply={(ov) =>
                                      handleSubTOverrideChange(
                                        weekdayIdx,
                                        part,
                                        ov,
                                      )
                                    }
                                    onReset={() =>
                                      handleResetSlot(weekdayIdx, part)
                                    }
                                    onOpenBuilder={
                                      scheduled.kind === 'subT'
                                        ? () => {
                                            setPickerDraft(
                                              sessionToBuilderWorkout(
                                                runSession,
                                                paces,
                                                unit,
                                                locale,
                                                settings,
                                              ),
                                            );
                                            setPicker(weekdayIdx);
                                          }
                                        : undefined
                                    }
                                    onClose={() => setEditingSlot(null)}
                                  />
                                )}
                              </>
                            )}
                        </div>
                      );
                    })}
                    {dayBalance && (
                      <EasyBalance4to1Banner
                        locale={locale}
                        balance={dayBalance}
                        projectedSubTPct={
                          weeklySummary.totalMinutes +
                            dayBalance.actualEasyDelta >
                          0
                            ? (weeklySummary.subTMinutes /
                                (weeklySummary.totalMinutes +
                                  dayBalance.actualEasyDelta)) *
                              100
                            : subTPct
                        }
                        formatSlotLabel={(alloc) => {
                          const shortDay = t(SHORT_DAY_KEYS[alloc.dayIdx]);
                          if (!alloc.part) return shortDay;
                          return `${shortDay} ${t(`plan.${alloc.part}`)}`;
                        }}
                        onApplyAllocations={handleApplyEasyBalance}
                        onDismiss={() => setBalanceSuggestion(null)}
                      />
                    )}
                  </>
                )}
              </div>
              <div className="pv-day-action">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={
                    isSelected
                      ? t('schedule.cancelSwap')
                      : isSwapTarget
                        ? t('schedule.swapWithAria')
                            .replace(
                              '{from}',
                              dayLabel(DAYS_OF_WEEK[swapSourceDay]),
                            )
                            .replace('{to}', dayLabel(day))
                        : t('schedule.selectSwapAria').replace(
                            '{day}',
                            dayLabel(day),
                          )
                  }
                  className={`pv-swap-btn ${isSelected ? 'is-selected' : ''} ${isSwapTarget ? 'is-target' : ''}`}
                  onClick={() => {
                    if (swapSourceDay === null) {
                      setSwapSourceDay(weekdayIdx);
                    } else if (swapSourceDay === weekdayIdx) {
                      setSwapSourceDay(null);
                    } else {
                      handleSwapDays(swapSourceDay, weekdayIdx);
                    }
                  }}
                >
                  {isSelected
                    ? t('schedule.cancelSwap')
                    : isSwapTarget
                      ? t('schedule.swapHere')
                      : sc.moveDay}
                </button>
              </div>
            </div>
          );
        })}
        {nextPlan && nextPlanUrl && nextPlan.hours > weekly.hours && (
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

      {/* Tab: Paces */}
      <div {...panelProps(tabIdPrefix, 'paces', tab)} className="pv-paces">
        <p className="pv-pace-model">
          {t('paceModel.label')} ·{' '}
          {t(
            paces.model === 'bakken'
              ? input.doubleThreshold
                ? 'paceModel.bakkenDoubles'
                : 'paceModel.bakken'
              : input.doubleThreshold
                ? 'paceModel.nsmDoubles'
                : 'paceModel.nsm',
          )}
        </p>
        <PaceCard
          label={t('plan.reps3Title')}
          pace={formatDisplayRange(ranges.rep3min)}
          unit={unitLabel}
          secondary={formatSecondaryEquivalent(ranges.rep3min)}
          color="var(--color-threshold)"
          note={paces.model === 'bakken' ? undefined : t('plan.reps3Note')}
        />
        <PaceCard
          label={t('plan.reps6Title')}
          pace={formatDisplayRange(ranges.rep6min)}
          unit={unitLabel}
          secondary={formatSecondaryEquivalent(ranges.rep6min)}
          color="var(--color-threshold)"
          note={paces.model === 'bakken' ? undefined : t('plan.reps6Note')}
        />
        <PaceCard
          label={t('plan.reps10Title')}
          pace={formatDisplayRange(ranges.rep10min)}
          unit={unitLabel}
          secondary={formatSecondaryEquivalent(ranges.rep10min)}
          color="var(--color-threshold)"
          note={paces.model === 'bakken' ? undefined : t('plan.reps10Note')}
        />
        <PaceCard
          label={t('plan.mpTitle')}
          pace={formatDisplayRange(ranges.marathonPace)}
          unit={unitLabel}
          secondary={formatSecondaryEquivalent(ranges.marathonPace)}
          color="var(--color-threshold)"
          note={t('plan.mpNote')}
        />
        <PaceCard
          label={t('plan.easyRun')}
          pace={formatDisplayRange(ranges.easy)}
          unit={unitLabel}
          secondary={formatSecondaryEquivalent(ranges.easy)}
          color="var(--color-easy)"
          note={t('plan.easyNote')}
        />
        <div className="pv-recovery-note">
          <svg
            className="pv-recovery-icon"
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
            <line x1="10" y1="2" x2="14" y2="2" />
            <line x1="12" y1="14" x2="15" y2="11" />
            <circle cx="12" cy="14" r="8" />
          </svg>
          {t('plan.recoveryNote')}
        </div>
      </div>

      {/* Tab: Taper */}
      <div {...panelProps(tabIdPrefix, 'taper', tab)} className="pv-taper">
        {anchoredTaper && formattedRaceDate && (
          <div className="pv-race-banner">
            <div className="pv-race-banner-left">
              <div className="pv-race-title">
                {text.targetRacePrefix}{' '}
                {TARGET_RACE_LABELS[effectiveTargetRace ?? taperRace][locale]}
              </div>
              <div className="pv-race-date">{formattedRaceDate}</div>
            </div>
            <div className="pv-race-banner-right">
              {editingDate ? (
                <div className="pv-race-edit-form">
                  <input
                    type="date"
                    className="form-input pv-race-date-input"
                    min={todayISO}
                    value={draftRaceDate}
                    onChange={(e) => setDraftRaceDate(e.target.value)}
                    aria-label={text.editDate}
                  />
                  <button
                    type="button"
                    className="pv-race-edit-btn pv-race-save-btn"
                    onClick={() => handleUpdateRaceDate(draftRaceDate)}
                  >
                    {text.saveDate}
                  </button>
                  <button
                    type="button"
                    className="pv-race-edit-btn"
                    onClick={() => handleUpdateRaceDate('')}
                  >
                    {text.clearDate}
                  </button>
                  <button
                    type="button"
                    className="pv-race-edit-btn"
                    onClick={() => setEditingDate(false)}
                  >
                    {text.cancel}
                  </button>
                </div>
              ) : (
                <>
                  <span className="pv-race-countdown">
                    {formatCountdown(anchoredTaper.daysUntilRace, locale)}
                  </span>
                  <button
                    type="button"
                    className="pv-race-edit-btn"
                    onClick={() => {
                      setDraftRaceDate(effectiveTargetRaceDate ?? '');
                      setEditingDate(true);
                    }}
                  >
                    {text.editDate}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        <div className="pv-taper-switcher-wrap">
          <div
            className="pv-taper-switcher"
            role="group"
            aria-label={text.selectDistance}
          >
            {(['5k', '10k', 'half'] as const).map((dist) => (
              <button
                key={dist}
                type="button"
                aria-pressed={taperRace === dist}
                className={`pv-taper-pill ${taperRace === dist ? 'is-active' : ''}`}
                onClick={() => setTaperRace(dist)}
              >
                {TARGET_RACE_LABELS[dist][locale]}
              </button>
            ))}
          </div>
        </div>

        <TaperTable
          plan={activeTaperPlan}
          anchored={anchoredTaper}
          weekly={weekly}
          scheduleOptions={scheduleOptions}
          weekStart={activeWeekStart}
          paces={paces}
          unit={unit}
          unitLabel={unitLabel}
          displayMode={displayMode}
          settings={settings}
          locale={locale}
          dateLocaleCode={dateLocaleCode}
          title={t(taperTitleKey[taperRace])}
          raceLabel={TARGET_RACE_LABELS[taperRace][locale]}
          t={t}
        />
        <TaperTable
          plan={activeRecoveryPlan}
          anchored={anchoredRecovery}
          weekly={weekly}
          scheduleOptions={scheduleOptions}
          weekStart={activeWeekStart}
          paces={paces}
          unit={unit}
          unitLabel={unitLabel}
          displayMode={displayMode}
          settings={settings}
          locale={locale}
          dateLocaleCode={dateLocaleCode}
          title={t(recoveryTitleKey[taperRace])}
          raceLabel={TARGET_RACE_LABELS[taperRace][locale]}
          t={t}
        />
      </div>

      {/* Tab: Marathon Build */}
      {hasMarathon && effectiveMarathonDate && (
        <div {...panelProps(tabIdPrefix, 'marathon', tab)}>
          {tab === 'marathon' && (
            <MarathonBuildTab
              key={effectiveMarathonDate}
              marathonDate={effectiveMarathonDate}
              weeklyHours={input.weeklyHours}
              timedWork={getTimedMarathonWorkOptions(input, paces)}
              onWorkoutModeChange={(timed) =>
                syncPlanInput({
                  ...input,
                  marathonWorkoutMode: timed ? 'time' : undefined,
                })
              }
              availableWeeks={input.marathonWeeks}
              runDays={input.runDays}
              longRunDay={activeLongRunDay}
              dayOrder={activeDayOrder}
              weekStart={activeWeekStart}
              paces={paces}
              unit={unit}
              unitLabel={unitLabel}
              displayMode={displayMode}
              settings={settings}
              locale={locale}
            />
          )}
        </div>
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
        @media screen and (max-width: 520px) {
          .pv-recovery-banner { flex-direction: column; align-items: flex-start; }
        }
        .pv-header {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: flex-start;
          gap: var(--space-3);
          margin-bottom: var(--space-6);
        }
        .pv-plan-name { font-size: var(--text-2xl); margin-bottom: var(--space-1); }
        .pv-5k { font-size: var(--text-sm); color: var(--color-text-muted); margin: 0; }
        .pv-5k-val { font-family: var(--font-mono); font-weight: var(--font-bold); color: var(--color-text-secondary); }
        .pv-header-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: flex-end;
          gap: var(--space-2);
        }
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
          border-radius: var(--radius-full);
          cursor: pointer;
          white-space: nowrap;
          transition: all var(--transition-fast);
        }
        .pv-share-btn:hover {
          color: var(--color-accent-primary);
          border-color: var(--color-accent-primary);
        }
        .pv-edit-btn.is-active,
        .pv-edit-btn.is-active:hover {
          background: var(--ink);
          color: var(--color-on-accent);
          border-color: var(--ink);
        }
        .pv-reset {
          margin-top: var(--space-3);
          color: var(--ink);
          text-decoration: underline;
          font-size: var(--text-sm);
        }
        @media print {
          .pv-editor { display: none; }
        }
        .pv-editor {
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          padding: var(--space-5);
          margin-bottom: var(--space-6);
          box-shadow: var(--shadow-sm);
        }
        .pv-share-btn.is-copied {
          color: var(--color-easy);
          border-color: var(--color-easy);
        }
        .pv-share-btn:disabled { opacity: 0.6; cursor: default; }
        .pv-share-icon { flex-shrink: 0; }
        .pv-share-status-wrap { margin-bottom: 0; }
        .pv-share-status {
          display: inline-flex;
          align-items: center;
          margin: calc(-1 * var(--space-3)) 0 var(--space-4);
          padding: var(--space-2) var(--space-3);
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-sm);
        }
        .pv-share-status--success {
          color: var(--color-easy);
          border-color: rgba(46, 107, 90, 0.35);
        }
        .pv-share-status--error {
          color: var(--color-accent-primary);
          border-color: rgba(200, 16, 46, 0.35);
        }
        @media (max-width: 420px) {
          .pv-share-label { display: none; }
        }
        .pv-header-actions .unit-toggle {
          align-self: center;
          flex-shrink: 0;
        }
        .pv-header-actions .unit-toggle-btn {
          min-width: 2.5rem;
          padding: var(--space-1) var(--space-3);
          font-size: var(--text-xs);
        }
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
        .pv-summary {
          padding: var(--space-5);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-sm);
          margin-bottom: var(--space-1);
        }
        .pv-summary-metrics {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .pv-summary-metric {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
          padding-right: var(--space-4);
        }
        .pv-summary-metric + .pv-summary-metric {
          padding-left: var(--space-5);
          border-left: 1px solid var(--color-border);
        }
        .pv-summary-metric:last-child {
          padding-right: 0;
        }
        .pv-summary-label {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
          line-height: 1.3;
        }
        .pv-summary-val {
          font-family: var(--font-mono);
          font-size: var(--text-xl);
          font-weight: var(--font-bold);
          color: var(--color-text-primary);
          line-height: 1.2;
        }
        .pv-summary-val--subt {
          color: var(--color-threshold);
        }
        .pv-summary-sub {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
          line-height: 1.35;
        }
        .pv-summary-bar-wrap {
          margin-top: var(--space-4);
        }
        .pv-summary-bar {
          display: flex;
          gap: 2px;
          width: 100%;
          height: 8px;
          border-radius: var(--radius-full);
          overflow: hidden;
          background: var(--paper);
        }
        @media (forced-colors: active) {
          .pv-summary-bar {
            border: 1px solid CanvasText;
          }
        }
        .pv-summary-bar-subt {
          height: 100%;
          background: var(--color-threshold);
        }
        .pv-summary-bar-easy {
          height: 100%;
          background: var(--color-easy);
        }
        .pv-summary-bar-labels {
          display: flex;
          justify-content: space-between;
          gap: var(--space-2);
          margin-top: var(--space-2);
          font-size: 0.6875rem;
          color: var(--color-text-muted);
        }
        .pv-schedule-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-3);
          padding: var(--space-3) var(--space-4);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          margin-bottom: var(--space-2);
        }
        .pv-toolbar-groups {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-4);
        }
        .pv-toolbar-group {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
        }
        .pv-toolbar-label {
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
          color: var(--color-text-muted);
          white-space: nowrap;
        }
        .pv-seg {
          display: inline-flex;
          align-items: center;
          background: var(--snow);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-sm);
          padding: 2px;
        }
        .pv-seg-btn {
          min-width: 32px;
          min-height: 32px;
          padding: 4px 8px;
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-secondary);
          background: transparent;
          border: none;
          border-radius: 5px;
          cursor: pointer;
          transition: all var(--transition-fast);
          white-space: nowrap;
        }
        .pv-seg-btn:hover { color: var(--color-text-primary); }
        .pv-seg-btn.is-active {
          background: var(--ink);
          color: var(--color-on-accent);
        }
        .pv-toolbar-actions {
          display: inline-flex;
          align-items: center;
          gap: var(--space-1);
        }
        .pv-ghost-btn, .pv-swap-btn { min-height: 32px; }
        .pv-ghost-btn {
          padding: var(--space-1) var(--space-3);
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
          color: var(--color-text-muted);
          background: transparent;
          border: none;
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: all var(--transition-fast);
        }
        .pv-ghost-btn:hover:not(:disabled) {
          color: var(--color-text-primary);
          background: var(--mist);
        }
        .pv-ghost-btn:disabled {
          opacity: 0.42;
          cursor: default;
        }
        .pv-recovery-warning {
          display: flex;
          align-items: flex-start;
          gap: var(--space-3);
          padding: var(--space-3) var(--space-4);
          background: rgba(181, 101, 13, 0.08);
          border: 1px solid rgba(181, 101, 13, 0.32);
          border-radius: var(--radius-md);
          color: var(--color-text-primary);
        }
        .pv-warning-icon {
          flex-shrink: 0;
          color: var(--color-threshold);
          margin-top: 2px;
        }
        .pv-warning-text {
          display: flex;
          flex-direction: column;
          gap: 2px;
          font-size: var(--text-xs);
          line-height: 1.45;
        }
        .pv-warning-title {
          font-weight: var(--font-semibold);
          color: var(--color-threshold);
        }
        .pv-warning-body {
          color: var(--color-text-secondary);
        }
        .pv-day {
          display: grid;
          grid-template-columns: 136px 1fr auto;
          gap: var(--space-4);
          padding: var(--space-4) var(--space-5);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          align-items: start;
          transition: border-color var(--transition-fast), box-shadow var(--transition-fast), opacity var(--transition-fast);
        }
        .pv-day.is-swap-source {
          border-color: var(--ink);
          box-shadow: 0 0 0 2px rgba(13, 34, 54, 0.14);
        }
        .pv-day.is-dragging {
          opacity: 0.45;
        }
        .pv-day.is-drop-target {
          border-color: var(--color-accent-primary);
          border-style: dashed;
          background: rgba(200, 16, 46, 0.03);
        }
        .pv-day-lead {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding-top: 2px;
        }
        .pv-drag-handle {
          display: inline-flex;
          align-items: center;
          color: rgba(86, 103, 122, 0.45);
          cursor: grab;
          flex-shrink: 0;
          transition: color var(--transition-fast);
        }
        .pv-day:hover .pv-drag-handle {
          color: var(--color-text-muted);
        }
        .pv-drag-handle:active { cursor: grabbing; }
        .pv-day-name {
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
          color: var(--color-text-muted);
        }
        .pv-advanced {margin:var(--space-3) 0 var(--space-5);max-width:75ch;}
        .pv-run {display:flex;flex-direction:column;gap:var(--space-1);}
        .pv-run + .pv-run {border-top:1px solid var(--color-border);padding-top:var(--space-3);margin-top:var(--space-2);}
        .pv-day-content { display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }
        .pv-day-title { font-weight: var(--font-semibold); font-size: var(--text-sm); }
        .pv-day-desc { font-size: var(--text-xs); color: var(--color-text-muted); }
        .pv-session-distance {
          color: var(--color-text-secondary);
          font-size: var(--text-xs);
          line-height: 1.4;
        }
        .pv-session-distance strong {
          color: var(--color-text-primary);
          font-weight: var(--font-semibold);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .pv-double-session {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          gap: 0 var(--space-2);
        }
        .pv-day-pace { font-family: var(--font-mono); font-size: var(--text-xs); font-weight: var(--font-bold); color: var(--color-text-primary); margin-top: 2px; }
        .pv-day-pace-unit { font-weight: var(--font-normal); color: var(--color-text-muted); font-size: var(--text-xs); }
        .pv-step-chips {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
          margin-top: var(--space-2);
        }
        .pv-step-chip {
          display: inline-flex;
          align-items: center;
          padding: 4px 10px;
          border-radius: var(--radius-full);
          font-size: 11px;
          font-weight: var(--font-medium);
          line-height: 1.3;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .pv-step-chip--easy {
          background: rgba(46, 107, 90, 0.08);
          border: 1px solid rgba(46, 107, 90, 0.24);
          color: var(--color-easy);
        }
        .pv-step-chip--main {
          background: rgba(181, 101, 13, 0.08);
          border: 1px solid rgba(181, 101, 13, 0.24);
          color: var(--color-threshold);
        }
        .pv-step-arrow {
          color: var(--color-text-muted);
          font-size: 11px;
          line-height: 1;
          user-select: none;
          opacity: 0.7;
        }
        .pv-pace-model {
          grid-column: 1 / -1;
          margin: 0;
          color: var(--color-text-secondary);
          font-size: var(--text-sm);
        }
        .pv-taper-steps {
          margin-top: 2px;
          font-size: var(--text-xs);
          color: var(--color-easy);
          font-variant-numeric: tabular-nums;
          line-height: 1.35;
        }
        .pv-day-action { display: flex; align-items: flex-start; }
        .pv-swap-btn {
          padding: var(--space-1) var(--space-3);
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
          color: var(--color-text-secondary);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-sm);
          cursor: pointer;
          white-space: nowrap;
          transition: all var(--transition-fast);
        }
        .pv-swap-btn:hover {
          color: var(--color-text-primary);
          border-color: var(--color-border-accent);
          background: var(--snow);
        }
        .pv-swap-btn.is-selected {
          background: var(--ink);
          color: var(--color-on-accent);
          border-color: var(--ink);
        }
        .pv-swap-btn.is-target {
          color: var(--color-accent-primary);
          border-color: var(--color-accent-primary);
          background: rgba(200, 16, 46, 0.04);
        }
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
        .pv-pace-val { font-family: var(--font-mono); font-size: var(--text-3xl); font-weight: var(--font-bold); font-variant-numeric: tabular-nums; line-height: 1.1; }
        .pv-pace-unit-label { font-size: var(--text-xs); color: var(--color-text-muted); margin-top: 4px; }
        .pv-pace-secondary { font-size: 0.72rem; color: var(--color-text-muted); opacity: 0.85; font-variant-numeric: tabular-nums; margin-top: 2px; }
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
        .pv-recovery-icon { flex-shrink: 0; color: var(--color-accent-primary); margin-top: 2px; }
        .pv-taper { display: grid; gap: var(--space-6); }
        .pv-race-banner {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-4);
          padding: var(--space-4) var(--space-5);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
        }
        .pv-race-title {
          font-family: var(--font-serif, Georgia, serif);
          font-size: var(--text-lg);
          font-weight: var(--font-semibold);
          color: var(--color-text-primary);
        }
        .pv-race-date {
          font-size: var(--text-sm);
          color: var(--color-text-muted);
          margin-top: 2px;
        }
        .pv-race-banner-right {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-3);
        }
        .pv-race-countdown {
          font-size: var(--text-sm);
          font-weight: var(--font-semibold);
          color: var(--color-text-primary);
          font-variant-numeric: tabular-nums;
        }
        .pv-race-edit-btn {
          padding: var(--space-1) var(--space-3);
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-primary);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-full);
          cursor: pointer;
          transition: border-color var(--transition-fast), background var(--transition-fast);
        }
        .pv-race-edit-btn:hover {
          border-color: var(--ink);
        }
        .pv-race-save-btn {
          background: var(--ink);
          color: var(--color-on-accent);
          border-color: var(--ink);
        }
        .pv-race-edit-form {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-2);
        }
        .pv-race-date-input {
          padding: var(--space-1) var(--space-2);
          font-size: var(--text-xs);
          font-family: var(--font-mono);
          width: auto;
        }
        .pv-taper-switcher-wrap {
          display: flex;
          align-items: center;
        }
        .pv-taper-switcher {
          display: inline-flex;
          align-items: center;
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-full);
          padding: 3px;
          gap: 2px;
        }
        .pv-taper-pill {
          padding: var(--space-1) var(--space-4);
          border-radius: var(--radius-full);
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-muted);
          background: transparent;
          border: none;
          cursor: pointer;
          white-space: nowrap;
          transition: background var(--transition-fast), color var(--transition-fast);
        }
        .pv-taper-pill:hover {
          color: var(--color-text-primary);
        }
        .pv-taper-pill.is-active {
          background: var(--ink);
          color: var(--color-on-accent);
        }
        .pv-taper-section {}
        .pv-taper-title {
          font-family: var(--font-serif, Georgia, serif);
          font-size: var(--text-lg);
          font-weight: var(--font-semibold);
          margin-bottom: var(--space-3);
        }
        .pv-taper-table { width: 100%; border-collapse: collapse; font-size: var(--text-sm); }
        .pv-taper-table td { padding: var(--space-3) var(--space-3); border-bottom: 1px solid var(--color-border); vertical-align: baseline; }
        .pv-taper-date-col { color: var(--color-text-muted); white-space: nowrap; width: 78px; font-variant-numeric: tabular-nums; padding-left: 0; }
        .pv-taper-day-col { font-weight: var(--font-semibold); color: var(--color-text-primary); white-space: nowrap; width: 115px; }
        .pv-taper-table td:first-child { padding-left: 0; }
        .pv-taper-table td:last-child { color: var(--color-text-primary); }
        .pv-taper-table td.pv-taper-rest { color: var(--color-text-muted); }
        .pv-taper-table td.pv-taper-race { color: var(--color-accent-primary); font-weight: var(--font-semibold); }
        .pv-taper-table tr:last-child td { border-bottom: none; }
        @media screen and (max-width: 520px) {
          .pv-tabs {
            margin-bottom: var(--space-3);
          }
          .pv-tab {
            padding: var(--space-2) var(--space-3);
            font-size: var(--text-xs);
          }
          .pv-week {
            gap: var(--space-2);
          }
          .pv-summary {
            padding: var(--space-3);
            margin-bottom: 0;
          }
          .pv-summary-metrics {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: var(--space-2);
          }
          .pv-summary-metric {
            padding-right: 0;
          }
          .pv-summary-metric + .pv-summary-metric {
            padding-left: var(--space-2);
            border-left: 1px solid var(--color-border);
          }
          .pv-summary-label,
          .pv-summary-sub {
            font-size: 0.6875rem;
            line-height: 1.25;
          }
          .pv-summary-val {
            font-size: clamp(0.875rem, 3.8vw, 1.05rem);
            white-space: nowrap;
          }
          .pv-summary-bar-wrap {
            margin-top: var(--space-2);
          }
          .pv-summary-bar {
            height: 6px;
          }
          .pv-summary-bar-labels {
            margin-top: var(--space-1);
          }
          .pv-schedule-toolbar {
            padding: var(--space-2) var(--space-3);
            gap: var(--space-2);
            margin-bottom: 0;
          }
          .pv-toolbar-groups {
            gap: var(--space-2);
          }
          .pv-seg-btn {
            min-width: 28px;
            min-height: 30px;
            padding: 3px 6px;
          }
          .pv-ghost-btn {
            min-height: 28px;
            padding: 2px var(--space-2);
          }
          .pv-day {
            grid-template-columns: 1fr auto;
            gap: var(--space-2) var(--space-3);
            padding: var(--space-4);
          }
          .pv-day-lead {
            grid-column: 1;
            grid-row: 1;
          }
          .pv-day-action {
            grid-column: 2;
            grid-row: 1;
          }
          .pv-day-content {
            grid-column: 1 / -1;
            grid-row: 2;
            padding-left: 26px;
          }
          .pv-day-name { font-size: var(--text-xs); }
          .pv-step-chips { gap: 4px; }
          .pv-step-chip {
            white-space: normal;
            padding: 3px 8px;
          }
        }
        @media print {
          .pv { max-width: none; margin: 0; }
          .pv-header { margin-bottom: var(--space-4); }
          .pv-header-actions,
          .pv-tabs,
          .pv-schedule-toolbar, .pv-drag-handle, .pv-day-action, .pv-next { display: none; }
          .pv-day {
            grid-template-columns: 110px 1fr;
            gap: var(--space-4);
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .pv-day--rest { opacity: 1; }
          .pv-step-chip {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          .pv-pace-card,
          .pv-recovery-note,
          .pv-taper-section {
            break-inside: avoid;
            page-break-inside: avoid;
          }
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
  secondary,
  color,
  note,
}: {
  label: string;
  pace: string;
  unit: string;
  secondary?: string;
  color: string;
  note?: string;
}) {
  return (
    <div className="pv-pace-card">
      <div className="pv-pace-info">
        <span className="pv-pace-name">{label}</span>
        {note && <span className="pv-pace-note">{note}</span>}
      </div>
      <div className="pv-pace-right">
        <div className="pv-pace-val" style={{ color }}>
          {pace}
        </div>
        <div className="pv-pace-unit-label">{unit}</div>
        {secondary && <div className="pv-pace-secondary">{secondary}</div>}
      </div>
    </div>
  );
}

function formatShortCalendarDate(
  isoDate: string,
  dateLocaleCode: string,
): string {
  const d = parseLocalISODate(isoDate);
  if (!d) return isoDate;
  return d.toLocaleDateString(dateLocaleCode, {
    month: 'short',
    day: 'numeric',
  });
}

function TaperTable({
  settings,
  plan,
  anchored,
  weekly,
  scheduleOptions,
  weekStart,
  paces,
  unit,
  unitLabel,
  displayMode,
  locale,
  dateLocaleCode,
  title,
  raceLabel,
  t,
}: {
  settings?: WorkoutSettings;
  plan: import('../../lib/tapering').TaperPlan;
  anchored: AnchoredTaperPlan | null;
  weekly: import('../../lib/training-plans').WeeklyPlan;
  scheduleOptions: ScheduleOptions;
  weekStart: WeekStart;
  paces: import('../../types').TrainingPaces;
  unit: 'km' | 'mile';
  unitLabel: string;
  displayMode: DisplayMode;
  locale: Locale;
  dateLocaleCode: string;
  title: string;
  raceLabel: string;
  t: (key: TranslationKey) => string;
}) {
  const ranges = getTrainingPaceRanges(paces);
  const fmtTarget = (range: PaceRange) =>
    `${displayMode === 'treadmill' ? formatSpeedRange(range, unit) : formatPaceRange(range, unit)} ${unitLabel}`;
  const mpLabel = fmtTarget(ranges.marathonPace);
  const easyLabel = fmtTarget(ranges.easy);
  const adapted = anchored
    ? adaptAnchoredTaperPlan(anchored, weekly, scheduleOptions)
    : adaptTaperPlan(plan, weekly, scheduleOptions);
  const displayIndices = getDisplayDayIndices(weekStart);
  const taperDayLabel = (dayKey: string) =>
    DAY_LABELS[dayKey.toLowerCase()]?.[locale] ?? dayKey;

  const heading = anchored
    ? `${title} (${formatShortCalendarDate(anchored.startIsoDate, dateLocaleCode)} - ${formatShortCalendarDate(anchored.endIsoDate, dateLocaleCode)})`
    : title;

  const formatRow = (
    d: AdaptedTaperDay,
  ): { text: string; tone: 'default' | 'rest' | 'race' } => {
    switch (d.resolvedKind) {
      case 'rest':
        return { text: t('session.rest'), tone: 'rest' };
      case 'easy_normal':
      case 'easy_shorter':
        if (d.doubleMin) {
          return {
            text: `${t('plan.doubleEasy')} (${t('plan.morning')} ${d.doubleMin.morningMin} min · ${t('plan.afternoon')} ${d.doubleMin.afternoonMin} min · ${easyLabel})`,
            tone: 'default',
          };
        }
        return {
          text: `${t('plan.easyRun')} ${d.durationMin ?? 0} min (${easyLabel})`,
          tone: 'default',
        };
      case 'subt_normal': {
        if (d.subTSession) {
          const s = d.subTSession;
          const label =
            s.repDistanceM !== undefined && s.repDistanceM > 0
              ? `${s.reps} × ${formatDistanceForUnit(s.repDistanceM, unit)}`
              : `${s.reps} × ${s.repDurationMin} min`;
          const subTLabel = fmtTarget(ranges[s.paceColumn]);
          return {
            text: `${label} (${t('plan.normalWorkout')} · ${subTLabel})`,
            tone: 'default',
          };
        }
        return { text: t(d.description as TranslationKey), tone: 'default' };
      }
      case 'subt_modified':
        // Inject the actual MP pace/speed range into the description where it says "@ MP"
        return {
          text: t(d.description as TranslationKey).replace(
            /@ (?:MP|AM)/,
            `@ ${locale === 'fr' ? 'AM' : 'MP'} (${mpLabel})`,
          ),
          tone: 'default',
        };
      case 'race':
        return {
          text: `${t('session.race')} (${raceLabel})`,
          tone: 'race',
        };
      default:
        return {
          text: t(d.description as TranslationKey),
          tone: 'default',
        };
    }
  };

  const stepBreakdownFor = (
    d: AdaptedTaperDay,
  ): SessionStepBreakdown | null => {
    if (d.resolvedKind === 'subt_normal' && d.subTSession) {
      return getSessionStepBreakdown(
        { kind: 'weekly_subT', session: d.subTSession },
        paces,
        unit,
        locale,
        displayMode,
        settings,
      );
    }
    if (d.resolvedKind === 'subt_modified') {
      return getSessionStepBreakdown(
        { kind: 'taper_modified', day: d },
        paces,
        unit,
        locale,
        displayMode,
        settings,
      );
    }
    return null;
  };

  const rows = anchored
    ? anchored.days.map((entry, idx) => {
        const d = adapted.days[idx];
        return {
          key: `${entry.isoDate}-${d.dayIndex}`,
          dateLabel: formatShortCalendarDate(entry.isoDate, dateLocaleCode),
          dayName: taperDayLabel(entry.weekdayKey),
          breakdown: stepBreakdownFor(d),
          ...formatRow(d),
        };
      })
    : displayIndices.map((idx) => {
        const d = adapted.days[idx];
        return {
          key: d.day,
          dateLabel: null as string | null,
          dayName: taperDayLabel(d.day),
          breakdown: stepBreakdownFor(d),
          ...formatRow(d),
        };
      });

  return (
    <div className="pv-taper-section">
      <h3 className="pv-taper-title">{heading}</h3>
      <table className="pv-taper-table">
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {row.dateLabel !== null && (
                <td className="pv-taper-date-col">{row.dateLabel}</td>
              )}
              <td className="pv-taper-day-col">{row.dayName}</td>
              <td
                className={
                  row.tone === 'rest'
                    ? 'pv-taper-rest'
                    : row.tone === 'race'
                      ? 'pv-taper-race'
                      : undefined
                }
              >
                <div>{row.text}</div>
                {row.breakdown && (
                  <div className="pv-taper-steps">
                    {t('plan.stepWarmup')} {row.breakdown.warmupLabel} ·{' '}
                    {t('plan.stepCooldown')} {row.breakdown.cooldownLabel} ·{' '}
                    {row.breakdown.easyPace}
                    {settings && (
                      <>
                        {' '}
                        · {row.breakdown.totalDurationMin} min ·{' '}
                        {formatEstimatedDistance(
                          row.breakdown.distanceKm,
                          unit,
                          locale,
                        )}
                      </>
                    )}
                  </div>
                )}
              </td>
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

function mbSessionLabel(
  day: MarathonBuildDay,
  unit: 'km' | 'mile',
  locale: Locale,
): string {
  if (day.kind === 'rest') return useTranslations(locale)('session.rest');
  if (day.kind === 'easy') return `${day.durationMin}E`;
  if (day.kind === 'race')
    return localizeMarathonBuildText(day.raceName, locale);
  if (day.timed?.repSeconds !== undefined) {
    const time = formatMarathonRepTime(day.timed.repSeconds, true);
    const reps = day.reps > 1 ? `${day.reps}×${time}` : time;
    return day.kind === 'marathon_specific' ? `${reps}*` : reps;
  }
  if (day.kind === 'subT') {
    const dist = formatBuildDistance(day.distanceM, unit, true);
    if (day.reps === 1) return `${dist} S`;
    return `${day.reps}×${dist}`;
  }
  if (day.kind === 'marathon_specific') {
    const dist = formatBuildDistance(day.distanceM, unit, true);
    if (day.reps === 1) return `${dist}*`;
    return `${day.reps}×${dist}*`;
  }
  return '-';
}

function mbSessionDetail(
  day: MarathonBuildDay,
  paces: TrainingPaces,
  unit: 'km' | 'mile',
  unitLabel: string,
  displayMode: DisplayMode,
  locale: Locale,
  settings?: WorkoutSettings,
): React.ReactNode {
  const t = useTranslations(locale);
  const ranges = getTrainingPaceRanges(paces);
  const fmtTarget = (range: PaceRange) =>
    displayMode === 'treadmill'
      ? formatSpeedRange(range, unit)
      : formatPaceRange(range, unit);
  if (day.kind === 'rest')
    return <div className="mb-day-meta">{t('session.rest')}</div>;

  if (day.kind === 'easy') {
    return (
      <>
        <div className="mb-day-main" style={{ color: 'var(--color-easy)' }}>
          {day.durationMin} min · {t('session.easy')}
        </div>
        <div className="mb-day-pace">
          {fmtTarget(ranges.easy)}{' '}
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

  if (day.timed || (day.kind === 'marathon_specific' && day.sourceSteps)) {
    const breakdown = getSessionStepBreakdown(
      day.kind === 'subT'
        ? { kind: 'marathon_subT', day }
        : { kind: 'marathon_specific', day },
      paces,
      unit,
      locale,
      displayMode,
      settings,
    );
    return (
      <>
        <div className="mb-day-main mb-day-mp">{breakdown.mainSetSummary}</div>
        {breakdown.progression ? (
          <ol className="mb-progression mb-day-pace">
            {breakdown.progression.map((target, index) => (
              <li key={index}>{target}</li>
            ))}
          </ol>
        ) : breakdown.repPace ? (
          <div className="mb-day-pace">{breakdown.repPace}</div>
        ) : null}
        <div className="mb-day-meta">
          {t('plan.totalMinutes').replace(
            '{minutes}',
            String(Math.round(breakdown.totalDurationMin)),
          )}
        </div>
        {breakdown.recoveryInterval && (
          <div className="mb-day-meta">
            {breakdown.recoveryInterval} {t('plan.stepRecoveryShort')}
          </div>
        )}
        <div className="mb-day-steps">
          {t('plan.stepWarmupShort')} {breakdown.warmupLabel} ·{' '}
          {t('plan.stepCooldownShort')} {breakdown.cooldownLabel} ·{' '}
          {breakdown.easyPace}
        </div>
      </>
    );
  }

  if (day.kind === 'subT') {
    const pace = fmtTarget(ranges[day.paceColumn]);
    const dist = formatBuildDistance(day.distanceM, unit, false);
    const repLabel = day.reps === 1 ? dist : `${day.reps} × ${dist}`;
    const breakdown = getSessionStepBreakdown(
      { kind: 'marathon_subT', day },
      paces,
      unit,
      locale,
      displayMode,
      settings,
    );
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
            String(breakdown.totalDurationMin),
          )}
        </div>
        <div className="mb-day-steps">
          {t('plan.stepWarmupShort')} {breakdown.warmupLabel} ·{' '}
          {t('plan.stepCooldownShort')} {breakdown.cooldownLabel} ·{' '}
          {breakdown.easyPace}
        </div>
      </>
    );
  }

  if (day.kind === 'marathon_specific') {
    const pace = fmtTarget(ranges.marathonPace);

    const dist = formatBuildDistance(day.distanceM, unit, false);
    const repLabel =
      day.reps === 1 ? `${dist} @ MP` : `${day.reps} × ${dist} @ MP`;
    const paceNote = formatMarathonPaceNote(day, unit, locale, !!settings);
    const breakdown = getSessionStepBreakdown(
      { kind: 'marathon_specific', day },
      paces,
      unit,
      locale,
      displayMode,
      settings,
    );
    return (
      <>
        <div className="mb-day-main mb-day-mp">{repLabel}</div>
        <div className="mb-day-pace">
          {pace} <span className="mb-day-unit">{unitLabel}</span>
        </div>
        {paceNote && <div className="mb-day-meta">{paceNote}</div>}
        <div className="mb-day-meta">
          {day.warmupCooldownMin !== undefined ? '~' : ''}
          {t('plan.totalMinutes').replace(
            '{minutes}',
            String(breakdown.totalDurationMin),
          )}
        </div>
        <div className="mb-day-steps">
          {t('plan.stepWarmupShort')} {breakdown.warmupLabel} ·{' '}
          {t('plan.stepCooldownShort')} {breakdown.cooldownLabel} ·{' '}
          {breakdown.easyPace}
        </div>
      </>
    );
  }

  return null;
}

function MarathonBuildTab({
  settings,
  marathonDate,
  availableWeeks,
  weeklyHours,
  timedWork,
  onWorkoutModeChange,
  runDays,
  longRunDay,
  dayOrder,
  weekStart,
  paces,
  unit,
  unitLabel,
  displayMode,
  locale,
}: {
  settings?: WorkoutSettings;
  marathonDate: string;
  availableWeeks?: number;
  weeklyHours: number;
  timedWork: ReturnType<typeof getTimedMarathonWorkOptions>;
  onWorkoutModeChange: (timed: boolean) => void;
  runDays?: RunDays;
  longRunDay: LongRunDay;
  dayOrder: readonly number[];
  weekStart: WeekStart;
  paces: TrainingPaces;
  unit: 'km' | 'mile';
  unitLabel: string;
  displayMode: DisplayMode;
  locale: Locale;
}) {
  const t = useTranslations(locale);
  const copy = getMarathonBuildCopy(locale);
  const timedCopy = timedMarathonCopy[locale];
  const formatHintId = useId();
  const matchedPlan = getPlanByHours(weeklyHours);
  const tierLabel = formatWeeklyPlanLabel(matchedPlan.label, locale);
  const originalTierLabel = formatWeeklyPlanLabel(
    getPlanByHours(8).label,
    locale,
  );
  const isLowerVolume = matchedPlan.hours < 8;
  const targetPeakLongRunMin = getTargetPeakLongRunMin(paces.marathonPace);
  const weeks = buildMarathonPlan(availableWeeks, {
    marathonPaceSecondsPerKm: paces.marathonPace,
    runDays,
    longRunDay,
    dayOrder,
    timedWork,
    settings,
  });
  const totalWeeks = weeks.length;
  const isShortened = totalWeeks < 15;
  const hasScaledLongRun =
    targetPeakLongRunMin > BOOK_PEAK_LONG_RUN_MIN &&
    weeks.some((w) =>
      w.days.some((d) => d.kind === 'easy' && d.durationMin > 110),
    );
  const currentWeek = getCurrentBuildWeek(marathonDate, totalWeeks);
  const weeksLeft = getWeeksToMarathon(marathonDate);
  const startDate = getBuildStartDate(marathonDate, totalWeeks);
  const marathonDateObj = parseIsoDate(marathonDate);

  const todayLocal = new Date();
  todayLocal.setHours(0, 0, 0, 0);
  const notStarted =
    startDate !== null && currentWeek === null && todayLocal < startDate;
  const isFinished =
    startDate !== null && currentWeek === null && todayLocal >= startDate;

  const [expandedWeek, setExpandedWeek] = useState<number | null>(
    currentWeek ?? (notStarted ? 1 : null),
  );
  if (!marathonDateObj || !startDate) return null;

  const localeCode = locale === 'en' ? 'en-GB' : locale;
  // Weeks end on race day, which need not be a Sunday.
  const dayDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + index);
    return date;
  });
  const dayNames = dayDates.map((date) =>
    date.toLocaleDateString(localeCode, { weekday: 'long' }),
  );
  const shortDayNames = dayDates.map((date) =>
    date.toLocaleDateString(localeCode, { weekday: 'short' }),
  );
  const targetStartDow = weekStart === 'sunday' ? 0 : 1;
  const startOffset = Math.max(
    0,
    dayDates.findIndex((d) => d.getDay() === targetStartDow),
  );
  const displayIndices = Array.from(
    { length: 7 },
    (_, idx) => (startOffset + idx) % 7,
  );

  // Collect unique adjacent quality-day pairs across the build when custom schedule is active
  const adjacentPairKeys = new Set<string>();
  const adjacentQualityPairs: Array<[number, number]> = [];
  for (const w of weeks) {
    for (const pair of findAdjacentMarathonQualityDays(w.days)) {
      const key = `${pair[0]}-${pair[1]}`;
      if (!adjacentPairKeys.has(key)) {
        adjacentPairKeys.add(key);
        adjacentQualityPairs.push(pair);
      }
    }
  }

  const fmt = (d: Date) =>
    d.toLocaleDateString(localeCode, {
      day: 'numeric',
      month: 'short',
    });

  const noticeLines: string[] = [];
  if (isShortened) {
    noticeLines.push(
      copy.shortenedBanner(
        totalWeeks,
        timedWork ? '' : originalTierLabel,
        notStarted ? fmt(startDate) : undefined,
      ),
    );
  } else if (notStarted) {
    noticeLines.push(copy.startsOn(fmt(startDate)));
  }
  if (isLowerVolume && !timedWork) {
    noticeLines.push(copy.lowVolumeNote(originalTierLabel, tierLabel));
  }
  if (hasScaledLongRun) {
    noticeLines.push(copy.longRunScalingNote(targetPeakLongRunMin));
  }

  return (
    <div className="mb-root">
      {/* Header */}
      <div className="mb-header">
        <div className="mb-header-top">
          <div>
            <div className="mb-header-title">{copy.title}</div>
            <div className="mb-header-date">
              {marathonDateObj.toLocaleDateString(localeCode, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </div>
            <div className="mb-header-subtitle">
              {timedWork
                ? new Intl.NumberFormat(locale, {
                    style: 'unit',
                    unit: 'week',
                    unitDisplay: 'long',
                  }).format(totalWeeks)
                : copy.subtitle(originalTierLabel, totalWeeks)}
            </div>
          </div>
          <div className="mb-header-badge">
            {notStarted ? (
              <>
                <span className="mb-badge-num">{weeksLeft}</span>
                <span className="mb-badge-label">{copy.weeks}</span>
              </>
            ) : isFinished ? (
              <span className="mb-badge-done">✓</span>
            ) : (
              <>
                <span className="mb-badge-num">{currentWeek}</span>
                <span className="mb-badge-label">/ {totalWeeks}</span>
              </>
            )}
          </div>
        </div>
        <div className="mb-format">
          <fieldset aria-describedby={timedWork ? formatHintId : undefined}>
            <legend>{timedCopy.format}</legend>
            <div className="mb-format-options">
              <label>
                <input
                  type="radio"
                  name={formatHintId}
                  checked={!timedWork}
                  onChange={() => onWorkoutModeChange(false)}
                />
                {timedCopy.original}
              </label>
              <label>
                <input
                  type="radio"
                  name={formatHintId}
                  checked={Boolean(timedWork)}
                  onChange={() => onWorkoutModeChange(true)}
                />
                {timedCopy.timed}
              </label>
            </div>
          </fieldset>
          {timedWork && (
            <p id={formatHintId}>
              {timedCopy.description.replace(
                '{budget}',
                new Intl.NumberFormat(locale, {
                  style: 'unit',
                  unit: 'hour',
                }).format(timedWork.budgetHours),
              )}
            </p>
          )}
        </div>
      </div>

      {noticeLines.length > 0 && (
        <div className="mb-notice" role="note">
          <div className="mb-notice-body">
            <span>{noticeLines[0]}</span>
            {noticeLines.slice(1).map((line, idx) => (
              <span key={idx} className="mb-notice-note">
                {line}
              </span>
            ))}
          </div>
        </div>
      )}

      {adjacentQualityPairs.length > 0 && (
        <div className="pv-recovery-warning mb-warning" role="status">
          <svg
            className="pv-warning-icon"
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
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <div className="pv-warning-text">
            <strong className="pv-warning-title">
              {t('schedule.adjacentWarningTitle')}
            </strong>
            <span className="pv-warning-body">
              {t('schedule.adjacentWarningBody').replace(
                '{days}',
                adjacentQualityPairs
                  .map(([a, b]) => `${dayNames[a]} & ${dayNames[b]}`)
                  .join(', '),
              )}
            </span>
          </div>
        </div>
      )}

      {/* Week list */}
      <div className="mb-weeks">
        {weeks.map((week) => {
          const weekStartDate = getWeekStartDate(
            marathonDate,
            week.weekNumber,
            totalWeeks,
          );
          if (!weekStartDate) return null;
          const weekEnd = new Date(weekStartDate);
          weekEnd.setDate(weekEnd.getDate() + 6);
          const weekMinutes = getWeekDurationMin(
            week,
            paces.marathonPace,
            paces,
            settings,
          );
          const overBudget = timedWork
            ? Math.ceil(
                Math.round((weekMinutes - timedWork.budgetHours * 60) * 60) /
                  60,
              )
            : 0;
          const weekDistance = timedWork
            ? week.days.reduce(
                (km, day) =>
                  km + estimateMarathonSessionDistanceKm(day, paces, settings),
                0,
              )
            : 0;
          const isCurrent = week.weekNumber === currentWeek;
          const isPast =
            currentWeek !== null ? week.weekNumber < currentWeek : isFinished;
          const isOpen = expandedWeek === week.weekNumber;

          return (
            <div
              key={week.weekNumber}
              className={`mb-week ${isCurrent ? 'mb-week--current' : ''} ${isPast ? 'mb-week--past' : ''} ${isOpen ? 'is-open' : ''}`}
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
                  {overBudget > 0 && (
                    <span className="mb-week-budget">
                      {timedCopy.overBudget.replace(
                        '{time}',
                        new Intl.NumberFormat(locale, {
                          style: 'unit',
                          unit: 'minute',
                        }).format(overBudget),
                      )}
                    </span>
                  )}
                </div>
                <div className="mb-week-right">
                  <span className="mb-week-volume">
                    <span className="mb-week-hours">
                      {copy.weekHoursPill(weekMinutes / 60)}
                    </span>
                    {timedWork && (
                      <span className="mb-week-distance">
                        {formatEstimatedDistance(weekDistance, unit, locale)}
                      </span>
                    )}
                  </span>
                  <span className="mb-week-dates">
                    {fmt(weekStartDate)} - {fmt(weekEnd)}
                  </span>
                  <span className="mb-week-chevron">{isOpen ? '▲' : '▼'}</span>
                </div>
              </button>

              {/* Compact day strip (always visible) */}
              <div className="mb-day-strip">
                {displayIndices.map((i) => {
                  const day = week.days[i];
                  const cellDate = new Date(weekStartDate);
                  cellDate.setDate(weekStartDate.getDate() + i);
                  return (
                    <div
                      key={i}
                      className="mb-strip-cell"
                      title={`${dayNames[i]}, ${fmt(cellDate)}`}
                    >
                      <span className="mb-strip-abbr">{shortDayNames[i]}</span>
                      <span
                        className="mb-strip-dot"
                        style={{ background: mbSessionColor(day) }}
                      />
                      <span className="mb-strip-label">
                        {mbSessionLabel(day, unit, locale)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Expanded day details (always mounted; screen accordion controlled by CSS so @media print shows all weeks) */}
              <div className="mb-day-grid">
                {displayIndices.map((i) => {
                  const day = week.days[i];
                  const cellDate = new Date(weekStartDate);
                  cellDate.setDate(weekStartDate.getDate() + i);
                  return (
                    <div
                      key={i}
                      className={`mb-day-card mb-day-card--${day.kind}`}
                    >
                      <div className="mb-day-card-header">
                        <span className="mb-day-card-name">
                          {shortDayNames[i]}
                        </span>
                        <span className="mb-day-card-date">
                          {fmt(cellDate)}
                        </span>
                        <span
                          className="mb-day-card-dot"
                          style={{ background: mbSessionColor(day) }}
                        />
                      </div>
                      <div className="mb-day-card-body">
                        {mbSessionDetail(
                          day,
                          paces,
                          unit,
                          unitLabel,
                          displayMode,
                          locale,
                          settings,
                        )}
                        {day.kind !== 'rest' && (
                          <SessionDistance
                            distanceKm={estimateMarathonSessionDistanceKm(
                              day,
                              paces,
                              settings,
                            )}
                            unit={unit}
                            locale={locale}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <style>{`
        .mb-root { }
        .mb-header {
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          margin-bottom: var(--space-4);
        }
        .mb-header-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: var(--space-3);
          padding: var(--space-4) var(--space-5);
        }
        .mb-format {
          border-top: 1px solid var(--color-border);
          padding: var(--space-3) var(--space-5) var(--space-2);
        }
        .mb-format fieldset {
          border: 0;
          margin: 0;
          padding: 0;
          min-inline-size: 0;
        }
        .mb-format legend {
          padding: 0;
          font-size: var(--text-sm);
          font-weight: var(--font-semibold);
        }
        .mb-format-options {
          display: flex;
          flex-wrap: wrap;
          column-gap: var(--space-4);
        }
        .mb-format-options label {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          min-height: 44px;
          font-size: var(--text-sm);
          color: var(--color-text-secondary);
          cursor: pointer;
        }
        .mb-format-options label:has(input:checked) {
          color: var(--color-text-primary);
          font-weight: var(--font-semibold);
        }
        .mb-format-options input {
          margin: 0;
          accent-color: var(--color-accent-primary);
        }
        .mb-format p {
          margin: 0 0 var(--space-2);
          max-width: 65ch;
          color: var(--color-text-secondary);
          font-size: var(--text-xs);
          line-height: 1.5;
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
        .mb-header-subtitle {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
          margin-top: var(--space-1);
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
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-3);
          padding: var(--space-3) var(--space-4);
          background: rgba(200, 16, 46, 0.05);
          border: 1px solid rgba(200, 16, 46, 0.22);
          border-radius: var(--radius-md);
          font-size: var(--text-sm);
          color: var(--color-text-secondary);
          line-height: 1.45;
          margin-bottom: var(--space-4);
        }
        .mb-notice-body {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
          flex: 1 1 240px;
        }
        .mb-notice-note {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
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
        .mb-week-header:focus-visible { outline-offset: -3px; }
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
        .mb-week-volume {
          display: grid;
          justify-items: end;
          gap: 2px;
        }
        .mb-week-distance, .mb-week-budget {
          font-size: var(--text-xs);
          color: var(--color-text-secondary);
        }
        .mb-week-budget {
          color: var(--color-accent-primary);
          font-weight: var(--font-semibold);
        }
        .mb-week-hours {
          display: inline-flex;
          align-items: center;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: var(--font-semibold);
          background: rgba(15, 37, 55, 0.06);
          color: var(--color-text-secondary);
          font-family: var(--font-mono);
          white-space: nowrap;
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
          grid-template-columns: repeat(7, minmax(0, 1fr));
          border-top: 1px solid var(--color-border);
          padding: var(--space-2) var(--space-3);
          gap: var(--space-1);
        }
        .mb-strip-cell {
          min-width: 0;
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
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .mb-day-grid {
          display: grid;
          grid-template-columns: repeat(7, minmax(0, 1fr));
          border-top: 1px solid var(--color-border);
          gap: 0;
        }
        .mb-week:not(.is-open) .mb-day-grid { display: none; }
        .mb-day-card {
          display: flex;
          flex-direction: column;
          padding: var(--space-3) var(--space-2);
          border-right: 1px solid var(--color-border);
        }
        .mb-day-card:last-child { border-right: none; }
        .mb-day-card-header {
          display: flex;
          align-items: center;
          gap: var(--space-1);
          margin-bottom: var(--space-2);
        }
        .mb-warning {
          margin-bottom: var(--space-4);
        }
        .mb-day-card-name {
          font-size: 10px;
          font-weight: var(--font-bold);
          color: var(--color-text-muted);
        }
        .mb-day-card-date {
          font-size: 9px;
          color: var(--color-text-muted);
          font-family: var(--font-mono);
          margin-left: auto;
        }
        .mb-day-card-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .mb-day-card-body { display: flex; flex: 1; flex-direction: column; gap: 2px; }
        .mb-day-card-body .pv-session-distance {
          display: flex;
          flex-direction: column;
          margin-top: auto;
          padding-top: var(--space-1);
        }
        @media (min-width: 601px) {
          .mb-day-card-body .pv-session-distance > span { font-size: 10px; }
        }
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
        .mb-progression {
          margin: 0;
          padding-inline-start: 1rem;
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
        .mb-day-steps {
          font-size: 9px;
          color: var(--color-easy);
          line-height: 1.3;
          font-variant-numeric: tabular-nums;
          margin-top: 2px;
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
          .mb-day-pace, .mb-day-meta, .mb-day-steps { font-size: var(--text-xs); }
          .mb-week-dates { display: none; }
        }
        @media print {
          .mb-header,
          .mb-week {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .mb-week--past { opacity: 1; }
          .mb-week-header { cursor: default; }
          .mb-week-chevron,
          .mb-day-strip { display: none; }
          .mb-week-dates { display: inline; }
          .mb-week .mb-day-grid,
          .mb-week:not(.is-open) .mb-day-grid {
            display: grid;
            grid-template-columns: repeat(7, minmax(0, 1fr));
          }
          .mb-day-card {
            padding: var(--space-2);
            border-top: none;
            border-right: 1px solid var(--color-border);
          }
          .mb-day-card:nth-child(even) { border-right: 1px solid var(--color-border); }
          .mb-day-card:last-child { border-right: none; }
          .mb-day-card-dot {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          .mb-day-main { font-size: var(--text-xs); }
          .mb-day-pace { font-size: 10px; }
          .mb-day-meta,
          .mb-day-steps {
            font-size: 9px;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>
    </div>
  );
}
