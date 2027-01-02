import type { Locale } from '../types';

export interface SessionOverrideCopy {
  scopeLabel: string;
  scopeWeekly: string;
  scopeDated: string;
  modifiedOne: string;
  modifiedMany: string;
  resetAll: string;
  resetSession: string;
  joinEasySessions: string;
  splitEasySessions: string;
  editSession: string;
  doneEditing: string;
  moveDay: string;
  editedBadge: string;
  wasMinutes: string;
  baseSummary: string;
  repsLabel: string;
  repDurationLabel: string;
  repDistanceLabel: string;
  recoveryLabel: string;
  paceFamilyLabel: string;
  familyShort: string;
  familyMedium: string;
  familyLong: string;
  templatesBtn: string;
  fullBuilderBtn: string;
  balanceTitle: string;
  balanceIncrease: string;
  balanceDecrease: string;
  balanceEvenAdd: string;
  balanceEvenReduce: string;
  balancePickDay: string;
  balanceKeepEasy: string;
  balanceApply: string;
  balanceCapped: string;
  qualityHighHint: string;
  qualityLowHint: string;
  easyDurationAria: string;
  subTEditorAria: string;
  durationMinShort: string;
  recoverySecShort: string;
}

export const sessionOverrideText: Record<Locale, SessionOverrideCopy> = {
  en: {
    scopeLabel: 'Edit scope',
    scopeWeekly: 'Every week',
    scopeDated: 'Only week of {date}',
    modifiedOne: '1 session adjusted',
    modifiedMany: '{count} sessions adjusted',
    resetAll: 'Reset adjustments',
    resetSession: 'Reset',
    joinEasySessions: 'Join into 1 run',
    splitEasySessions: 'Split AM/PM',
    editSession: 'Edit session',
    doneEditing: 'Done',
    moveDay: 'Move day',
    editedBadge: 'Adjusted',
    wasMinutes: 'base {minutes} min',
    baseSummary: 'Base {value}',
    repsLabel: 'Reps',
    repDurationLabel: 'Rep length (min)',
    repDistanceLabel: 'Rep distance (m)',
    recoveryLabel: 'Recovery (s)',
    paceFamilyLabel: 'Sub-T pace',
    familyShort: 'Short (3 min)',
    familyMedium: 'Medium (6 min)',
    familyLong: 'Long (10 min)',
    templatesBtn: 'Sub-T templates',
    fullBuilderBtn: 'Full builder',
    balanceTitle: 'Optional 4:1 easy balance',
    balanceIncrease:
      'You added +{subT} min Sub-T. Adding +{easy} min easy gives +{total} min total ({pct}% Sub-T).',
    balanceDecrease:
      'You reduced {subT} min Sub-T. Reducing {easy} min easy removes {total} min total ({pct}% Sub-T).',
    balanceEvenAdd: 'Add +{easy} min across {days}',
    balanceEvenReduce: 'Reduce {easy} min across {days}',
    balancePickDay: 'Choose day',
    balanceKeepEasy: 'Keep easy runs',
    balanceApply: 'Apply',
    balanceCapped:
      'Easy runs stay at 15 min minimum; {actual} min of {requested} min can be adjusted.',
    qualityHighHint: 'Sub-T is above 25% of weekly time.',
    qualityLowHint: 'Sub-T is below 20% of weekly time.',
    easyDurationAria: 'Easy run duration in minutes',
    subTEditorAria: 'Edit Sub-T session',
    durationMinShort: 'min',
    recoverySecShort: 's',
  },
  es: {
    scopeLabel: 'Ámbito',
    scopeWeekly: 'Todas las semanas',
    scopeDated: 'Solo semana del {date}',
    modifiedOne: '1 sesión ajustada',
    modifiedMany: '{count} sesiones ajustadas',
    resetAll: 'Restablecer ajustes',
    resetSession: 'Restablecer',
    joinEasySessions: 'Unir en 1 rodaje',
    splitEasySessions: 'Dividir AM/PM',
    editSession: 'Editar sesión',
    doneEditing: 'Listo',
    moveDay: 'Mover día',
    editedBadge: 'Ajustado',
    wasMinutes: 'base {minutes} min',
    baseSummary: 'Base {value}',
    repsLabel: 'Series',
    repDurationLabel: 'Duración (min)',
    repDistanceLabel: 'Distancia (m)',
    recoveryLabel: 'Recup. (s)',
    paceFamilyLabel: 'Ritmo Sub-T',
    familyShort: 'Corto (3 min)',
    familyMedium: 'Medio (6 min)',
    familyLong: 'Largo (10 min)',
    templatesBtn: 'Plantillas Sub-T',
    fullBuilderBtn: 'Constructor completo',
    balanceTitle: 'Equilibrio opcional 4:1',
    balanceIncrease:
      'Añadiste +{subT} min Sub-T. Añadir +{easy} min suaves suma +{total} min totales ({pct}% Sub-T).',
    balanceDecrease:
      'Redujiste {subT} min Sub-T. Reducir {easy} min suaves resta {total} min totales ({pct}% Sub-T).',
    balanceEvenAdd: 'Repartir +{easy} min en {days}',
    balanceEvenReduce: 'Restar {easy} min en {days}',
    balancePickDay: 'Elegir día',
    balanceKeepEasy: 'Mantener suaves igual',
    balanceApply: 'Aplicar',
    balanceCapped:
      'Cada rodaje suave mantiene al menos 15 min; se pueden ajustar {actual} de {requested} min.',
    qualityHighHint: 'El trabajo Sub-T supera el 25% del tiempo semanal.',
    qualityLowHint: 'El trabajo Sub-T baja del 20% del tiempo semanal.',
    easyDurationAria: 'Duración del rodaje fácil en minutos',
    subTEditorAria: 'Editar sesión Sub-T',
    durationMinShort: 'min',
    recoverySecShort: 's',
  },
  de: {
    scopeLabel: 'Bereich',
    scopeWeekly: 'Jede Woche',
    scopeDated: 'Nur Woche ab {date}',
    modifiedOne: '1 Einheit angepasst',
    modifiedMany: '{count} Einheiten angepasst',
    resetAll: 'Anpassungen zurücksetzen',
    resetSession: 'Zurücksetzen',
    joinEasySessions: 'Zu 1 Lauf verbinden',
    splitEasySessions: 'AM/PM teilen',
    editSession: 'Einheit bearbeiten',
    doneEditing: 'Fertig',
    moveDay: 'Tag tauschen',
    editedBadge: 'Angepasst',
    wasMinutes: 'Basis {minutes} Min',
    baseSummary: 'Basis {value}',
    repsLabel: 'Wdh.',
    repDurationLabel: 'Dauer (Min)',
    repDistanceLabel: 'Distanz (m)',
    recoveryLabel: 'Pause (s)',
    paceFamilyLabel: 'Sub-T-Tempo',
    familyShort: 'Kurz (3 Min)',
    familyMedium: 'Mittel (6 Min)',
    familyLong: 'Lang (10 Min)',
    templatesBtn: 'Sub-T-Vorlagen',
    fullBuilderBtn: 'Vollständiger Editor',
    balanceTitle: 'Optionaler 4:1-Ausgleich',
    balanceIncrease:
      '+{subT} Min Sub-T hinzugefügt. +{easy} Min locker ergeben +{total} Min gesamt ({pct}% Sub-T).',
    balanceDecrease:
      '{subT} Min Sub-T reduziert. {easy} Min locker weniger ergeben {total} Min weniger ({pct}% Sub-T).',
    balanceEvenAdd: '+{easy} Min auf {days} verteilen',
    balanceEvenReduce: '{easy} Min auf {days} kürzen',
    balancePickDay: 'Tag wählen',
    balanceKeepEasy: 'Lockere Läufe behalten',
    balanceApply: 'Anwenden',
    balanceCapped:
      'Lockere Läufe bleiben bei mindestens 15 Min; {actual} von {requested} Min anpassbar.',
    qualityHighHint: 'Sub-T liegt über 25% der Wochenzeit.',
    qualityLowHint: 'Sub-T liegt unter 20% der Wochenzeit.',
    easyDurationAria: 'Dauer des lockeren Laufs in Minuten',
    subTEditorAria: 'Sub-T-Einheit bearbeiten',
    durationMinShort: 'Min',
    recoverySecShort: 's',
  },
  fr: {
    scopeLabel: 'Portée',
    scopeWeekly: 'Chaque semaine',
    scopeDated: 'Semaine du {date}',
    modifiedOne: '1 séance ajustée',
    modifiedMany: '{count} séances ajustées',
    resetAll: 'Réinitialiser les ajustements',
    resetSession: 'Réinitialiser',
    joinEasySessions: 'Réunir en 1 footing',
    splitEasySessions: 'Séparer AM/PM',
    editSession: 'Modifier la séance',
    doneEditing: 'Terminé',
    moveDay: 'Déplacer',
    editedBadge: 'Ajusté',
    wasMinutes: 'base {minutes} min',
    baseSummary: 'Base {value}',
    repsLabel: 'Rép.',
    repDurationLabel: 'Durée (min)',
    repDistanceLabel: 'Distance (m)',
    recoveryLabel: 'Récup. (s)',
    paceFamilyLabel: 'Allure Sub-T',
    familyShort: 'Court (3 min)',
    familyMedium: 'Moyen (6 min)',
    familyLong: 'Long (10 min)',
    templatesBtn: 'Modèles Sub-T',
    fullBuilderBtn: 'Éditeur complet',
    balanceTitle: 'Équilibre optionnel 4:1',
    balanceIncrease:
      '+{subT} min Sub-T ajoutées. Ajouter +{easy} min faciles donne +{total} min au total ({pct}% Sub-T).',
    balanceDecrease:
      '{subT} min Sub-T retirées. Retirer {easy} min faciles enlève {total} min au total ({pct}% Sub-T).',
    balanceEvenAdd: 'Répartir +{easy} min sur {days}',
    balanceEvenReduce: 'Retirer {easy} min sur {days}',
    balancePickDay: 'Choisir un jour',
    balanceKeepEasy: 'Garder les footings',
    balanceApply: 'Appliquer',
    balanceCapped:
      'Chaque footing reste à 15 min minimum ; {actual} min sur {requested} min ajustables.',
    qualityHighHint: 'Le volume Sub-T dépasse 25% du temps hebdomadaire.',
    qualityLowHint: 'Le volume Sub-T est sous 20% du temps hebdomadaire.',
    easyDurationAria: 'Durée du footing en minutes',
    subTEditorAria: 'Modifier la séance Sub-T',
    durationMinShort: 'min',
    recoverySecShort: 's',
  },
  it: {
    scopeLabel: 'Ambito',
    scopeWeekly: 'Ogni settimana',
    scopeDated: 'Solo settimana del {date}',
    modifiedOne: '1 sessione modificata',
    modifiedMany: '{count} sessioni modificate',
    resetAll: 'Ripristina modifiche',
    resetSession: 'Ripristina',
    joinEasySessions: 'Unisci in 1 corsa',
    splitEasySessions: 'Dividi AM/PM',
    editSession: 'Modifica sessione',
    doneEditing: 'Fatto',
    moveDay: 'Sposta giorno',
    editedBadge: 'Modificato',
    wasMinutes: 'base {minutes} min',
    baseSummary: 'Base {value}',
    repsLabel: 'Rip.',
    repDurationLabel: 'Durata (min)',
    repDistanceLabel: 'Distanza (m)',
    recoveryLabel: 'Rec. (s)',
    paceFamilyLabel: 'Ritmo Sub-T',
    familyShort: 'Breve (3 min)',
    familyMedium: 'Medio (6 min)',
    familyLong: 'Lungo (10 min)',
    templatesBtn: 'Modelli Sub-T',
    fullBuilderBtn: 'Editor completo',
    balanceTitle: 'Bilanciamento opzionale 4:1',
    balanceIncrease:
      'Hai aggiunto +{subT} min Sub-T. Aggiungere +{easy} min facili porta +{total} min totali ({pct}% Sub-T).',
    balanceDecrease:
      'Hai ridotto {subT} min Sub-T. Ridurre {easy} min facili toglie {total} min totali ({pct}% Sub-T).',
    balanceEvenAdd: 'Distribuisci +{easy} min su {days}',
    balanceEvenReduce: 'Riduci {easy} min su {days}',
    balancePickDay: 'Scegli giorno',
    balanceKeepEasy: 'Lascia i facili invariati',
    balanceApply: 'Applica',
    balanceCapped:
      'Ogni corsa facile resta ad almeno 15 min; regolabili {actual} min su {requested} min.',
    qualityHighHint: 'Il lavoro Sub-T supera il 25% del tempo settimanale.',
    qualityLowHint: 'Il lavoro Sub-T è sotto il 20% del tempo settimanale.',
    easyDurationAria: 'Durata della corsa facile in minuti',
    subTEditorAria: 'Modifica sessione Sub-T',
    durationMinShort: 'min',
    recoverySecShort: 's',
  },
  'pt-BR': {
    scopeLabel: 'Escopo',
    scopeWeekly: 'Todas as semanas',
    scopeDated: 'Só semana de {date}',
    modifiedOne: '1 sessão ajustada',
    modifiedMany: '{count} sessões ajustadas',
    resetAll: 'Redefinir ajustes',
    resetSession: 'Redefinir',
    joinEasySessions: 'Unir em 1 corrida',
    splitEasySessions: 'Dividir AM/PM',
    editSession: 'Editar sessão',
    doneEditing: 'Concluir',
    moveDay: 'Mover dia',
    editedBadge: 'Ajustado',
    wasMinutes: 'base {minutes} min',
    baseSummary: 'Base {value}',
    repsLabel: 'Séries',
    repDurationLabel: 'Duração (min)',
    repDistanceLabel: 'Distância (m)',
    recoveryLabel: 'Recup. (s)',
    paceFamilyLabel: 'Ritmo Sub-T',
    familyShort: 'Curto (3 min)',
    familyMedium: 'Médio (6 min)',
    familyLong: 'Longo (10 min)',
    templatesBtn: 'Modelos Sub-T',
    fullBuilderBtn: 'Editor completo',
    balanceTitle: 'Equilíbrio opcional 4:1',
    balanceIncrease:
      'Você adicionou +{subT} min Sub-T. Somar +{easy} min leves dá +{total} min no total ({pct}% Sub-T).',
    balanceDecrease:
      'Você reduziu {subT} min Sub-T. Reduzir {easy} min leves tira {total} min no total ({pct}% Sub-T).',
    balanceEvenAdd: 'Distribuir +{easy} min em {days}',
    balanceEvenReduce: 'Reduzir {easy} min em {days}',
    balancePickDay: 'Escolher dia',
    balanceKeepEasy: 'Manter leves iguais',
    balanceApply: 'Aplicar',
    balanceCapped:
      'Cada treino leve mantém ao menos 15 min; dá para ajustar {actual} de {requested} min.',
    qualityHighHint: 'O volume Sub-T passou de 25% do tempo semanal.',
    qualityLowHint: 'O volume Sub-T ficou abaixo de 20% do tempo semanal.',
    easyDurationAria: 'Duração da corrida leve em minutos',
    subTEditorAria: 'Editar sessão Sub-T',
    durationMinShort: 'min',
    recoverySecShort: 's',
  },
  ko: {
    scopeLabel: '적용 범위',
    scopeWeekly: '매주 반복',
    scopeDated: '{date} 주만',
    modifiedOne: '1개 세션 조정됨',
    modifiedMany: '{count}개 세션 조정됨',
    resetAll: '조정 초기화',
    resetSession: '초기화',
    joinEasySessions: '1회로 합치기',
    splitEasySessions: 'AM/PM 나누기',
    editSession: '세션 수정',
    doneEditing: '완료',
    moveDay: '요일 이동',
    editedBadge: '조정됨',
    wasMinutes: '기본 {minutes}분',
    baseSummary: '기본 {value}',
    repsLabel: '반복',
    repDurationLabel: '반복 시간 (분)',
    repDistanceLabel: '반복 거리 (m)',
    recoveryLabel: '회복 (초)',
    paceFamilyLabel: '서브-T 페이스',
    familyShort: '짧음 (3분)',
    familyMedium: '중간 (6분)',
    familyLong: '김 (10분)',
    templatesBtn: '서브-T 템플릿',
    fullBuilderBtn: '전체 빌더',
    balanceTitle: '선택형 4:1 이지 균형',
    balanceIncrease:
      '서브-T를 +{subT}분 늘렸습니다. 이지 +{easy}분을 더하면 총 +{total}분(서브-T {pct}%)입니다.',
    balanceDecrease:
      '서브-T를 {subT}분 줄였습니다. 이지 {easy}분을 줄이면 총 {total}분 감소(서브-T {pct}%)합니다.',
    balanceEvenAdd: '{days}에 +{easy}분 나누기',
    balanceEvenReduce: '{days}에서 {easy}분 줄이기',
    balancePickDay: '요일 선택',
    balanceKeepEasy: '이지 유지',
    balanceApply: '적용',
    balanceCapped:
      '이지 러닝은 최소 15분을 유지하며 {requested}분 중 {actual}분만 조정할 수 있습니다.',
    qualityHighHint: '서브-T 비중이 주간 시간의 25%를 넘습니다.',
    qualityLowHint: '서브-T 비중이 주간 시간의 20% 미만입니다.',
    easyDurationAria: '이지 러닝 시간(분)',
    subTEditorAria: '서브-T 세션 수정',
    durationMinShort: '분',
    recoverySecShort: '초',
  },
};
