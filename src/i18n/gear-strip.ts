import type { Locale } from '../types';

export interface GearStripCopy {
  title: string;
  text: string;
  watch: string;
  strap: string;
  paid: string;
}

export const gearStripCopy: Record<Locale, GearStripCopy> = {
  en: {
    title: 'Run these paces with the right tools',
    text: 'Pace the reps by GPS and keep easy days easy by heart rate.',
    watch: 'GPS watch for pacing the reps',
    strap: 'Heart rate strap for easy days',
    paid: 'Paid links',
  },
  es: {
    title: 'Corre estos ritmos con las herramientas adecuadas',
    text: 'Controla las series con el GPS y mantén suaves los días fáciles con la frecuencia cardiaca.',
    watch: 'Reloj GPS para clavar las series',
    strap: 'Banda de pulso para los días fáciles',
    paid: 'Enlaces remunerados',
  },
  ko: {
    title: '알맞은 장비로 이 페이스를 달리세요',
    text: 'GPS로 반복 페이스를 맞추고, 이지 데이는 심박으로 편하게 유지하세요.',
    watch: '반복 페이스용 GPS 시계',
    strap: '이지 데이용 심박 스트랩',
    paid: '유료 링크',
  },
  de: {
    title: 'Lauf diese Paces mit der richtigen Ausrüstung',
    text: 'Steuere die Intervalle per GPS und halte lockere Tage über die Herzfrequenz locker.',
    watch: 'GPS-Uhr für das Intervall-Tempo',
    strap: 'Brustgurt für lockere Tage',
    paid: 'Bezahlte Links',
  },
  fr: {
    title: 'Cours ces allures avec le bon matériel',
    text: 'Gère les répétitions au GPS et garde les jours faciles faciles grâce à la fréquence cardiaque.',
    watch: "Montre GPS pour tenir l'allure",
    strap: 'Ceinture cardio pour les jours faciles',
    paid: 'Liens rémunérés',
  },
  it: {
    title: 'Corri questi ritmi con gli strumenti giusti',
    text: 'Gestisci le ripetute con il GPS e tieni lenti i giorni facili con la frequenza cardiaca.',
    watch: 'Orologio GPS per il ritmo delle ripetute',
    strap: 'Fascia cardio per i giorni facili',
    paid: 'Link pubblicitari',
  },
  'pt-BR': {
    title: 'Corra estes ritmos com as ferramentas certas',
    text: 'Controle os tiros pelo GPS e mantenha os dias leves realmente leves pela frequência cardíaca.',
    watch: 'Relógio GPS para acertar os tiros',
    strap: 'Cinta cardíaca para os dias leves',
    paid: 'Links de afiliado',
  },
};
