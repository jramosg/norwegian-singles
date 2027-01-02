import type { Locale } from '../types';
export const builderText = {
  en: {
    nav: 'Workouts',
    send: 'Send to Intervals.icu',
    sent: 'Workout sent',
    title: 'Workout builder',
    intro:
      'Save a run, then pick a day for Intervals.icu or download a workout for Garmin, COROS or Zwift.',
    day: 'Workout date',
    sync: 'Sending again replaces the builder workout for this date. Your plan stays separate.',
  },
  es: {
    nav: 'Entrenos',
    send: 'Enviar a Intervals.icu',
    sent: 'Entrenamiento enviado',
    title: 'Creador de entrenamientos',
    intro:
      'Guarda tu sesión y elige un día para enviarla a Intervals.icu o descárgala para Garmin, COROS o Zwift.',
    day: 'Fecha del entrenamiento',
    sync: 'Si vuelves a enviar, se sustituye la sesión creada aquí para ese día. Tu plan se mantiene aparte.',
  },
  de: {
    nav: 'Training',
    send: 'An Intervals.icu senden',
    sent: 'Training gesendet',
    title: 'Training erstellen',
    intro:
      'Speichere den Lauf und wähle einen Tag für Intervals.icu oder lade ihn für Garmin, COROS oder Zwift herunter.',
    day: 'Trainingstag',
    sync: 'Erneutes Senden ersetzt die hier erstellte Einheit für diesen Tag. Dein Plan bleibt unverändert.',
  },
  fr: {
    nav: 'Séances',
    send: 'Envoyer à Intervals.icu',
    sent: 'Séance envoyée',
    title: 'Créer une séance',
    intro:
      'Enregistrez la séance et choisissez une date pour Intervals.icu ou téléchargez-la pour Garmin, COROS ou Zwift.',
    day: 'Date de la séance',
    sync: 'Un nouvel envoi remplace la séance créée ici pour ce jour. Votre plan reste intact.',
  },
  it: {
    nav: 'Sessioni',
    send: 'Invia a Intervals.icu',
    sent: 'Allenamento inviato',
    title: 'Crea un allenamento',
    intro:
      'Salva la sessione e scegli una data per Intervals.icu o scaricala per Garmin, COROS o Zwift.',
    day: 'Data della sessione',
    sync: 'Un nuovo invio sostituisce la sessione creata qui per quel giorno. Il piano resta invariato.',
  },
  'pt-BR': {
    nav: 'Treinos',
    send: 'Enviar ao Intervals.icu',
    sent: 'Treino enviado',
    title: 'Criar treino',
    intro:
      'Salve a sessão e escolha um dia para o Intervals.icu ou baixe o treino para Garmin, COROS ou Zwift.',
    day: 'Data do treino',
    sync: 'Um novo envio substitui o treino criado aqui para esse dia. Seu plano fica intacto.',
  },
  ko: {
    nav: '운동',
    send: 'Intervals.icu로 보내기',
    sent: '운동 전송 완료',
    title: '러닝 운동 만들기',
    intro:
      '운동을 저장하고 Intervals.icu로 보낼 날짜를 선택하거나 Garmin, COROS, Zwift용으로 다운로드하세요.',
    day: '운동 날짜',
    sync: '다시 보내면 해당 날짜에 여기서 만든 운동만 교체됩니다. 기존 계획은 유지됩니다.',
  },
} satisfies Record<Locale, Record<string, string>>;
