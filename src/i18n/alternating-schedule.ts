import type { Locale, WeekLetter } from '../types';

const copy = {
  en: {
    repeat: 'Repeat',
    twoWeeks: '2 weeks',
    startDate: 'Start date',
    firstWeek: 'Start with',
    week: 'Week {week}',
    longRunInWeek: 'Week {week} long run',
    mondayDate: 'Choose a Monday.',
    sundayDate: 'Choose a Sunday.',
    longRunSpacing:
      'Leave at least two days between long runs in both directions. Try another day.',
    swapSpacing:
      'Keep an easy or rest day between long runs and Sub-T sessions. To move a long run, use its day selector.',
    easyReplacements:
      'Some Sub-T sessions become easy runs to leave a recovery day between harder sessions.',
    raceSchedule:
      'The two-week schedule applies to regular training. Race plans keep their own schedules.',
    exportStart:
      'Starts on {date} with {week}. Change the date in the Week tab.',
  },
  es: {
    repeat: 'Repetir',
    twoWeeks: '2 semanas',
    startDate: 'Fecha de inicio',
    firstWeek: 'Empezar por',
    week: 'Semana {week}',
    longRunInWeek: 'Tirada larga de la semana {week}',
    mondayDate: 'Elige un lunes.',
    sundayDate: 'Elige un domingo.',
    longRunSpacing:
      'Deja al menos dos días entre tiradas largas en ambos sentidos. Prueba otro día.',
    swapSpacing:
      'Deja un día suave o de descanso entre tiradas largas y sesiones Sub-T. Para mover una tirada larga, usa su selector de día.',
    easyReplacements:
      'Algunas sesiones Sub-T pasan a ser rodajes suaves para dejar un día de recuperación entre las sesiones más exigentes.',
    raceSchedule:
      'El ciclo de dos semanas se aplica al entrenamiento habitual. Los planes de carrera tienen su propio calendario.',
    exportStart:
      'Empieza el {date} con la {week}. Cambia la fecha en la pestaña Semana.',
  },
  de: {
    repeat: 'Wiederholen',
    twoWeeks: '2 Wochen',
    startDate: 'Startdatum',
    firstWeek: 'Beginnen mit',
    week: 'Woche {week}',
    longRunInWeek: 'Langer Lauf in Woche {week}',
    mondayDate: 'Wähle einen Montag.',
    sundayDate: 'Wähle einen Sonntag.',
    longRunSpacing:
      'Lass in beiden Richtungen mindestens zwei Tage zwischen langen Läufen. Wähle einen anderen Tag.',
    swapSpacing:
      'Lass einen lockeren Tag oder Ruhetag zwischen langen Läufen und Sub-T-Einheiten. Verschiebe lange Läufe über die Tagesauswahl.',
    easyReplacements:
      'Einige Sub-T-Einheiten werden zu lockeren Läufen, damit zwischen anstrengenden Einheiten ein Erholungstag liegt.',
    raceSchedule:
      'Der Zweiwochenrhythmus gilt für das reguläre Training. Wettkampfpläne haben ihren eigenen Zeitplan.',
    exportStart: 'Beginnt am {date} mit {week}. Ändere das Datum im Tab Woche.',
  },
  fr: {
    repeat: 'Répéter',
    twoWeeks: '2 semaines',
    startDate: 'Date de début',
    firstWeek: 'Commencer par',
    week: 'Semaine {week}',
    longRunInWeek: 'Sortie longue de la semaine {week}',
    mondayDate: 'Choisis un lundi.',
    sundayDate: 'Choisis un dimanche.',
    longRunSpacing:
      'Laisse au moins deux jours entre les sorties longues dans les deux sens. Essaie un autre jour.',
    swapSpacing:
      'Garde une journée facile ou de repos entre les sorties longues et les séances Sub-T. Pour déplacer une sortie longue, utilise son sélecteur de jour.',
    easyReplacements:
      'Certaines séances Sub-T deviennent des sorties faciles pour laisser une journée de récupération entre les séances exigeantes.',
    raceSchedule:
      "Le cycle de deux semaines s'applique à l'entraînement régulier. Les plans de course suivent leur propre calendrier.",
    exportStart:
      "Début le {date} avec la {week}. Modifie la date dans l'onglet Semaine.",
  },
  it: {
    repeat: 'Ripeti',
    twoWeeks: '2 settimane',
    startDate: 'Data di inizio',
    firstWeek: 'Inizia con',
    week: 'Settimana {week}',
    longRunInWeek: 'Lungo della settimana {week}',
    mondayDate: 'Scegli un lunedì.',
    sundayDate: 'Scegli una domenica.',
    longRunSpacing:
      'Lascia almeno due giorni tra i lunghi in entrambe le direzioni. Prova un altro giorno.',
    swapSpacing:
      'Lascia un giorno di corsa facile o riposo tra lunghi e sedute Sub-T. Per spostare un lungo, usa il selettore del giorno.',
    easyReplacements:
      'Alcune sedute Sub-T diventano corse facili per lasciare un giorno di recupero tra le sedute più impegnative.',
    raceSchedule:
      "Il ciclo di due settimane vale per l'allenamento regolare. I piani gara seguono il proprio calendario.",
    exportStart:
      'Inizia il {date} con la {week}. Cambia la data nella scheda Settimana.',
  },
  'pt-BR': {
    repeat: 'Repetir',
    twoWeeks: '2 semanas',
    startDate: 'Data de início',
    firstWeek: 'Começar pela',
    week: 'Semana {week}',
    longRunInWeek: 'Longão da semana {week}',
    mondayDate: 'Escolha uma segunda-feira.',
    sundayDate: 'Escolha um domingo.',
    longRunSpacing:
      'Deixe pelo menos dois dias entre longões nos dois sentidos. Tente outro dia.',
    swapSpacing:
      'Deixe um dia leve ou de descanso entre longões e treinos Sub-T. Para mudar o dia do longão, use o seletor.',
    easyReplacements:
      'Alguns treinos Sub-T viram corridas leves para deixar um dia de recuperação entre os treinos mais intensos.',
    raceSchedule:
      'O ciclo de duas semanas vale para o treino regular. Os planos de prova seguem seus próprios calendários.',
    exportStart: 'Começa em {date} com a {week}. Altere a data na aba Semana.',
  },
  ko: {
    repeat: '반복',
    twoWeeks: '2주',
    startDate: '시작 날짜',
    firstWeek: '첫 주',
    week: '{week}주',
    longRunInWeek: '{week}주 롱런',
    mondayDate: '월요일을 선택하세요.',
    sundayDate: '일요일을 선택하세요.',
    longRunSpacing:
      '어느 주부터 시작하든 롱런 사이에 이틀 이상을 두세요. 다른 요일을 선택하세요.',
    swapSpacing:
      '롱런과 Sub-T 세션 사이에 가볍게 달리거나 쉬는 날을 두세요. 롱런을 옮기려면 요일 선택 메뉴를 사용하세요.',
    easyReplacements:
      '강도가 높은 세션 사이에 회복일을 두기 위해 일부 Sub-T 세션을 가벼운 달리기로 바꿉니다.',
    raceSchedule:
      '2주 주기는 일반 훈련에 적용됩니다. 대회 계획은 별도의 일정을 따릅니다.',
    exportStart:
      '{date}에 {week}부터 시작합니다. 주간 탭에서 날짜를 변경할 수 있습니다.',
  },
} satisfies Record<Locale, Record<string, string>>;

export function alternatingCopy(locale: Locale) {
  return copy[locale];
}

export function weekLetterLabel(locale: Locale, letter: WeekLetter) {
  return copy[locale].week.replace('{week}', letter);
}
