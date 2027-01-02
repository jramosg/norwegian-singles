import type { Locale } from '../types';
import { getSeoPageByEnglishSlug, type SeoLandingPage } from '../lib/seo-pages';

export const EDUCATION_LINK_TARGETS = [
  { key: 'nsm', englishSlug: 'nsm-calculator', hash: '#calculator' },
  {
    key: 'method',
    englishSlug: 'norwegian-method-calculator',
    hash: '#guide',
  },
  {
    key: 'bakken',
    englishSlug: 'marius-bakken-pace-calculator',
    hash: '#guide',
  },
  {
    key: 'marathon',
    englishSlug: 'norwegian-method-marathon-plan',
    hash: '#guide',
  },
] as const;

export type EducationLinkKey = (typeof EDUCATION_LINK_TARGETS)[number]['key'];

export const RELATED_GUIDE_GROUPS = [
  {
    key: 'calculators',
    slugs: [
      'vdot-calculator',
      'nsm-calculator',
      'norwegian-singles-app',
      'sub-threshold-pace-calculator',
      'marius-bakken-pace-calculator',
    ],
  },
  {
    key: 'plans',
    slugs: [
      'norwegian-singles-training-plan',
      'norwegian-method-marathon-plan',
    ],
  },
  {
    key: 'comparisons',
    slugs: [
      'norwegian-method-recreational-runners',
      'subthreshold-calculator-alternative',
      'norwegian-singles-calculator-comparison',
      'james-copeland-norwegian-singles',
    ],
  },
] as const;

export type RelatedGroupKey = (typeof RELATED_GUIDE_GROUPS)[number]['key'];
export type RelatedGuideEnglishSlug =
  (typeof RELATED_GUIDE_GROUPS)[number]['slugs'][number];

export const LANDING_GUIDE_SLUGS = Array.from(
  new Set([
    ...EDUCATION_LINK_TARGETS.map((target) => target.englishSlug),
    ...RELATED_GUIDE_GROUPS.flatMap((group) => group.slugs),
  ]),
);

export interface EducationCardCopy {
  title: string;
  text: string;
}

export interface EducationActionCopy {
  label: string;
  eyebrow: string;
  text: string;
}

export interface LandingPageCopy {
  landing: {
    faqTitle: string;
    faqIntro: string;
    relatedTitle: string;
    relatedIntro: string;
    paceTitle: string;
    paceIntro: string;
    shortSubT: string;
    mediumSubT: string;
    longSubT: string;
    easyPace: string;
    rep3: string;
    rep6: string;
    rep10: string;
    easyRunning: string;
    lookupTitle: string;
    lookupIntro: string;
  };
  education: {
    title: string;
    intro: string;
    cards: [
      EducationCardCopy,
      EducationCardCopy,
      EducationCardCopy,
      EducationCardCopy,
    ];
    nextTitle: string;
    actions: Record<EducationLinkKey, EducationActionCopy>;
  };
  relatedGroupTitles: Record<RelatedGroupKey, string>;
  relatedSummaries: Record<RelatedGuideEnglishSlug, string>;
}

export const landingPageCopy: Record<Locale, LandingPageCopy> = {
  en: {
    landing: {
      faqTitle: 'FAQ',
      faqIntro: 'Quick answers about NSA, NSM, and the calculator.',
      relatedTitle: 'Choose the right guide',
      relatedIntro: 'More useful pages, depending on what you want to do next.',
      paceTitle: 'Training paces',
      paceIntro:
        'NSA / NSM paces calculated from your race time. Use the calculator above to confirm or fine-tune.',
      shortSubT: 'Short sub-T',
      mediumSubT: 'Medium sub-T',
      longSubT: 'Long sub-T',
      easyPace: 'Easy pace',
      rep3: '3-min reps',
      rep6: '6-min reps',
      rep10: '10-min reps',
      easyRunning: 'easy running',
      lookupTitle: 'NSA training paces by race time',
      lookupIntro:
        'Select your race time to see the calculated sub-threshold training paces.',
    },
    education: {
      title: 'How to use these paces',
      intro:
        'The calculator gives conservative targets for weeks you can repeat.',
      cards: [
        {
          title: '3-minute reps',
          text: 'Use these for the shortest sub-threshold workout of the week. Keep them controlled and quick.',
        },
        {
          title: '6-minute reps',
          text: 'Use these as the middle session. They sit steadier than the 3-minute reps.',
        },
        {
          title: '10-minute reps',
          text: 'Use these for longer aerobic pressure. Finish the final rep with room left.',
        },
        {
          title: 'Easy pace',
          text: 'Easy runs stay easy enough that you recover for the next workout. If fatigue builds, slow them down first.',
        },
      ],
      nextTitle: 'Next step',
      actions: {
        nsm: {
          label: 'NSM calculator',
          eyebrow: 'Start here',
          text: 'Enter a race result and get 3, 6, and 10-minute paces.',
        },
        method: {
          label: 'Norwegian method calculator',
          eyebrow: 'Compare',
          text: 'See how single-session training fits Norwegian threshold ideas.',
        },
        bakken: {
          label: 'Marius Bakken pace notes',
          eyebrow: 'Background',
          text: 'Connect the pace targets with Bakken-style threshold training.',
        },
        marathon: {
          label: 'Norwegian method marathon plan',
          eyebrow: 'Marathon',
          text: 'Build a 15-week marathon block around sub-threshold days.',
        },
      },
    },
    relatedGroupTitles: {
      calculators: 'Pace calculators',
      plans: 'Plans',
      comparisons: 'Comparisons',
    },
    relatedSummaries: {
      'vdot-calculator':
        'Race result in, VDOT score and all five training zones out.',
      'nsm-calculator': 'Race result in, 3/6/10-minute paces out.',
      'norwegian-singles-app':
        'The free browser app: paces, weekly plan, and marathon build.',
      'sub-threshold-pace-calculator':
        'Use this when you care about threshold control.',
      'marius-bakken-pace-calculator':
        'Bakken-style context for the pace targets.',
      'norwegian-singles-training-plan':
        'Turn the paces into a weekly structure.',
      'norwegian-method-marathon-plan':
        'Build the same work into a marathon block.',
      'norwegian-method-recreational-runners':
        'Adapt Norwegian threshold work to normal training weeks.',
      'subthreshold-calculator-alternative':
        'Compare pace tools without creating an account.',
      'norwegian-singles-calculator-comparison':
        'See which planner features matter before you choose one.',
      'james-copeland-norwegian-singles':
        'How the James Copeland (sirpoc) method maps to these paces.',
    },
  },
  it: {
    landing: {
      faqTitle: 'FAQ',
      faqIntro: 'Risposte rapide su NSA, NSM e sul calcolatore.',
      relatedTitle: 'Scegli la guida che ti serve',
      relatedIntro: 'Altre pagine utili per il tuo prossimo passo.',
      paceTitle: 'Ritmi di allenamento',
      paceIntro:
        'Ritmi NSA / NSM calcolati dal tuo tempo di gara. Usa il calcolatore qui sopra per verificarli o affinarli.',
      shortSubT: 'Sotto soglia brevi',
      mediumSubT: 'Sotto soglia medi',
      longSubT: 'Sotto soglia lunghi',
      easyPace: 'Ritmo lento',
      rep3: 'Ripetute di 3 min',
      rep6: 'Ripetute di 6 min',
      rep10: 'Ripetute di 10 min',
      easyRunning: 'corsa lenta',
      lookupTitle: 'Ritmi NSA per tempo di gara',
      lookupIntro:
        'Seleziona il tuo tempo di gara per vedere i ritmi sotto soglia calcolati.',
    },
    education: {
      title: 'Come usare questi ritmi',
      intro:
        'Il calcolatore propone ritmi prudenti per settimane di allenamento sostenibili e ripetibili.',
      cards: [
        {
          title: 'Ripetute di 3 minuti',
          text: 'Usale nella seduta sotto soglia con le ripetute più brevi della settimana. Corri in modo brillante ma controllato.',
        },
        {
          title: 'Ripetute di 6 minuti',
          text: 'Usale nella seduta intermedia. Richiedono un ritmo più regolare e meno veloce delle ripetute di 3 minuti.',
        },
        {
          title: 'Ripetute di 10 minuti',
          text: "Usale per uno stimolo aerobico più prolungato. Termina l'ultima ripetuta con un margine di energie.",
        },
        {
          title: 'Ritmo lento',
          text: 'Le corse lente devono permetterti di recuperare per la seduta successiva. Se la fatica aumenta, rallenta prima di tutto queste corse.',
        },
      ],
      nextTitle: 'Il prossimo passo',
      actions: {
        nsm: {
          label: 'Calcolatore NSM',
          eyebrow: 'Inizia qui',
          text: 'Inserisci un risultato di gara e ottieni i ritmi per ripetute di 3, 6 e 10 minuti.',
        },
        method: {
          label: 'Calcolatore del metodo norvegese',
          eyebrow: 'Confronta',
          text: "Scopri come le sedute singole applicano i principi norvegesi dell'allenamento di soglia.",
        },
        bakken: {
          label: 'I ritmi secondo Marius Bakken',
          eyebrow: 'Approfondisci',
          text: "Collega i ritmi di riferimento all'allenamento di soglia ispirato a Bakken.",
        },
        marathon: {
          label: 'Piano maratona con il metodo norvegese',
          eyebrow: 'Maratona',
          text: 'Organizza 15 settimane di preparazione alla maratona intorno alle sedute sotto soglia.',
        },
      },
    },
    relatedGroupTitles: {
      calculators: 'Calcolatori dei ritmi',
      plans: 'Piani',
      comparisons: 'Confronti',
    },
    relatedSummaries: {
      'vdot-calculator':
        'Dal risultato di gara al VDOT e a tutte e cinque le zone di allenamento.',
      'nsm-calculator':
        'Dal risultato di gara ai ritmi per ripetute di 3, 6 e 10 minuti.',
      'norwegian-singles-app':
        "L'app gratuita nel browser: ritmi, piano settimanale e preparazione alla maratona.",
      'sub-threshold-pace-calculator':
        'Per allenarti con attenzione al controllo della soglia.',
      'marius-bakken-pace-calculator':
        "I ritmi di riferimento alla luce dell'approccio di Bakken.",
      'norwegian-singles-training-plan':
        'Trasforma i ritmi in una struttura settimanale.',
      'norwegian-method-marathon-plan':
        'Inserisci lo stesso lavoro nella preparazione alla maratona.',
      'norwegian-method-recreational-runners':
        'Adatta il lavoro di soglia norvegese alle tue settimane di allenamento.',
      'subthreshold-calculator-alternative':
        'Confronta gli strumenti per calcolare i ritmi senza creare un account.',
      'norwegian-singles-calculator-comparison':
        'Scopri quali funzioni del pianificatore contano prima di scegliere.',
      'james-copeland-norwegian-singles':
        'Come il metodo di James Copeland (sirpoc) si traduce in questi ritmi.',
    },
  },
  'pt-BR': {
    landing: {
      faqTitle: 'FAQ',
      faqIntro: 'Respostas rápidas sobre NSA, NSM e a calculadora.',
      relatedTitle: 'Escolha o guia ideal',
      relatedIntro: 'Outras páginas úteis para o seu próximo passo.',
      paceTitle: 'Ritmos de treino',
      paceIntro:
        'Ritmos NSA / NSM calculados a partir do seu tempo de prova. Use a calculadora acima para conferir ou ajustar.',
      shortSubT: 'Sub-limiar curtos',
      mediumSubT: 'Sub-limiar médios',
      longSubT: 'Sub-limiar longos',
      easyPace: 'Ritmo leve',
      rep3: 'Repetições de 3 min',
      rep6: 'Repetições de 6 min',
      rep10: 'Repetições de 10 min',
      easyRunning: 'rodagem leve',
      lookupTitle: 'Ritmos de treino NSA por tempo de prova',
      lookupIntro:
        'Selecione seu tempo de prova para ver os ritmos sub-limiar calculados.',
    },
    education: {
      title: 'Como usar estes ritmos',
      intro:
        'A calculadora fornece ritmos conservadores para semanas de treino que você consegue repetir.',
      cards: [
        {
          title: 'Repetições de 3 minutos',
          text: 'Use na sessão sub-limiar com as repetições mais curtas da semana. Mantenha a velocidade com controle.',
        },
        {
          title: 'Repetições de 6 minutos',
          text: 'Use na sessão intermediária. O ritmo é mais estável e menos veloz que nas repetições de 3 minutos.',
        },
        {
          title: 'Repetições de 10 minutos',
          text: 'Use para sustentar o estímulo aeróbico por mais tempo. Termine a última repetição com energia de sobra.',
        },
        {
          title: 'Ritmo leve',
          text: 'As rodagens leves devem permitir a recuperação para o próximo treino. Se a fadiga aumentar, reduza primeiro o ritmo dessas rodagens.',
        },
      ],
      nextTitle: 'Próximo passo',
      actions: {
        nsm: {
          label: 'Calculadora NSM',
          eyebrow: 'Comece aqui',
          text: 'Informe um resultado de prova e obtenha os ritmos para repetições de 3, 6 e 10 minutos.',
        },
        method: {
          label: 'Calculadora do método norueguês',
          eyebrow: 'Compare',
          text: 'Veja como o treino com uma sessão diária aplica os princípios noruegueses de limiar.',
        },
        bakken: {
          label: 'Ritmos e ideias de Marius Bakken',
          eyebrow: 'Entenda os fundamentos',
          text: 'Entenda a relação entre os ritmos e o treino de limiar inspirado em Bakken.',
        },
        marathon: {
          label: 'Plano de maratona com o método norueguês',
          eyebrow: 'Maratona',
          text: 'Monte uma preparação de 15 semanas para maratona em torno dos treinos sub-limiar.',
        },
      },
    },
    relatedGroupTitles: {
      calculators: 'Calculadoras de ritmo',
      plans: 'Planos',
      comparisons: 'Comparações',
    },
    relatedSummaries: {
      'vdot-calculator':
        'Do resultado de prova ao VDOT e às cinco zonas de treino.',
      'nsm-calculator':
        'Do resultado de prova aos ritmos para repetições de 3, 6 e 10 minutos.',
      'norwegian-singles-app':
        'O app gratuito no navegador: ritmos, plano semanal e preparação para maratona.',
      'sub-threshold-pace-calculator':
        'Para treinar com atenção ao controle do limiar.',
      'marius-bakken-pace-calculator':
        'Os ritmos de referência à luz da abordagem de Bakken.',
      'norwegian-singles-training-plan':
        'Transforme os ritmos em uma estrutura semanal.',
      'norwegian-method-marathon-plan':
        'Inclua esse trabalho na preparação para maratona.',
      'norwegian-method-recreational-runners':
        'Adapte o trabalho de limiar norueguês à sua semana de treino.',
      'subthreshold-calculator-alternative':
        'Compare ferramentas de ritmo sem criar uma conta.',
      'norwegian-singles-calculator-comparison':
        'Veja quais recursos do planejador importam antes de escolher.',
      'james-copeland-norwegian-singles':
        'Como o método de James Copeland (sirpoc) se traduz nestes ritmos.',
    },
  },
  es: {
    landing: {
      faqTitle: 'Preguntas frecuentes',
      faqIntro: 'Respuestas rápidas sobre NSA, NSM y la calculadora.',
      relatedTitle: 'Elige la guía adecuada',
      relatedIntro: 'Más páginas útiles según lo que quieras hacer ahora.',
      paceTitle: 'Ritmos de entrenamiento',
      paceIntro:
        'Ritmos NSA/NSM calculados desde tu marca. Úsalos como referencia y ajusta con la calculadora.',
      shortSubT: 'Sub-T corto',
      mediumSubT: 'Sub-T medio',
      longSubT: 'Sub-T largo',
      easyPace: 'Ritmo fácil',
      rep3: 'rep. 3 min',
      rep6: 'rep. 6 min',
      rep10: 'rep. 10 min',
      easyRunning: 'rodaje suave',
      lookupTitle: 'Ritmos NSA por marca de carrera',
      lookupIntro:
        'Selecciona tu marca para ver los ritmos sub-umbral calculados.',
    },
    education: {
      title: 'Cómo usar estos ritmos',
      intro: 'La calculadora da ritmos conservadores para semanas repetibles.',
      cards: [
        {
          title: 'Repeticiones de 3 min',
          text: 'Úsalas para la sesión sub-umbral más corta de la semana. Corre rápido, pero con control.',
        },
        {
          title: 'Repeticiones de 6 min',
          text: 'Úsalas como sesión intermedia. Son más estables que las de 3 minutos.',
        },
        {
          title: 'Repeticiones de 10 min',
          text: 'Úsalas para presión aeróbica más larga. Termina la última repetición con margen.',
        },
        {
          title: 'Ritmo fácil',
          text: 'El rodaje fácil tiene que dejarte recuperar para la siguiente sesión. Si acumulas fatiga, baja este ritmo primero.',
        },
      ],
      nextTitle: 'Siguiente paso',
      actions: {
        nsm: {
          label: 'Calculadora NSM',
          eyebrow: 'Empieza aquí',
          text: 'Introduce una marca y obtén ritmos para 3, 6 y 10 minutos.',
        },
        method: {
          label: 'Calculadora método noruego',
          eyebrow: 'Compara',
          text: 'Conecta el método noruego con una semana de sesión única.',
        },
        bakken: {
          label: 'Ritmos Marius Bakken',
          eyebrow: 'Contexto',
          text: 'Relaciona estos ritmos con el trabajo de umbral de Bakken.',
        },
        marathon: {
          label: 'Plan maratón método noruego',
          eyebrow: 'Maratón',
          text: 'Monta un bloque de 15 semanas con días sub-umbral.',
        },
      },
    },
    relatedGroupTitles: {
      calculators: 'Calculadoras de ritmos',
      plans: 'Planes',
      comparisons: 'Comparativas',
    },
    relatedSummaries: {
      'vdot-calculator':
        'Marca dentro, puntuación VDOT y cinco zonas de entrenamiento fuera.',
      'nsm-calculator':
        'Marca de carrera dentro, ritmos de 3/6/10 minutos fuera.',
      'norwegian-singles-app':
        'La app gratis en el navegador: ritmos, plan semanal y maratón.',
      'sub-threshold-pace-calculator':
        'Úsala si quieres controlar mejor la intensidad.',
      'marius-bakken-pace-calculator':
        'Contexto Bakken para entender de dónde salen los ritmos.',
      'norwegian-singles-training-plan':
        'Convierte los ritmos en una semana de entrenamiento.',
      'norwegian-method-marathon-plan':
        'Lleva el trabajo sub-umbral a un bloque de maratón.',
      'norwegian-method-recreational-runners':
        'Adapta el umbral noruego a semanas normales.',
      'subthreshold-calculator-alternative':
        'Compara herramientas de ritmo sin crear una cuenta.',
      'norwegian-singles-calculator-comparison':
        'Revisa qué funciones importan antes de elegir planner.',
      'james-copeland-norwegian-singles':
        'Cómo se traduce el método de James Copeland (sirpoc) a estos ritmos.',
    },
  },
  ko: {
    landing: {
      faqTitle: '자주 묻는 질문',
      faqIntro: 'NSA, NSM, 이 독립 계산기 사용에 대한 빠른 답변입니다.',
      relatedTitle: '목적에 맞는 가이드 선택',
      relatedIntro: '지금 필요한 목적에 따라 이어서 볼 수 있는 페이지입니다.',
      paceTitle: '훈련 페이스',
      paceIntro:
        '레이스 기록으로 계산한 NSA/NSM 페이스입니다. 위 계산기로 확인하거나 조정하세요.',
      shortSubT: '짧은 Sub-T',
      mediumSubT: '중간 Sub-T',
      longSubT: '긴 Sub-T',
      easyPace: '이지 페이스',
      rep3: '3분 반복',
      rep6: '6분 반복',
      rep10: '10분 반복',
      easyRunning: '이지런',
      lookupTitle: '레이스 기록별 NSA 훈련 페이스',
      lookupIntro:
        '기록을 선택해 계산된 서브스레숄드 훈련 페이스를 확인하세요.',
    },
    education: {
      title: '이 페이스를 사용하는 방법',
      intro:
        '계산기는 전력 인터벌 목표가 아니라 반복 가능한 주간을 위한 보수적인 훈련 목표를 제공합니다.',
      cards: [
        {
          title: '3분 반복',
          text: '주간에서 가장 짧은 서브스레숄드 세션에 사용합니다. 빠르지만 통제 가능하고 반복 가능해야 합니다.',
        },
        {
          title: '6분 반복',
          text: '중간 세션에 사용합니다. 3분 반복보다 안정적이지만 여전히 임계값 아래에 있어야 합니다.',
        },
        {
          title: '10분 반복',
          text: '더 긴 유산소 압박을 주는 세션입니다. 마지막 반복이 버티기 모드가 되지 않을 정도로 여유가 있어야 합니다.',
        },
        {
          title: '이지 페이스',
          text: '이지런은 다음 운동을 회복할 수 있을 만큼 쉬워야 합니다. 피로가 쌓이면 이 페이스부터 늦추세요.',
        },
      ],
      nextTitle: '다음 단계',
      actions: {
        nsm: {
          label: 'NSM 계산기',
          eyebrow: '처음 시작',
          text: '페이스와 주간 구조만 빠르게 확인할 때 사용하세요.',
        },
        method: {
          label: '노르웨이식 훈련 계산기',
          eyebrow: '용어 비교',
          text: '노르웨이식 훈련이나 임계값 훈련으로 검색했다면 이 페이지가 맞습니다.',
        },
        bakken: {
          label: 'Marius Bakken 페이스 노트',
          eyebrow: '배경',
          text: '서브스레숄드 페이스의 노르웨이식 맥락을 볼 때 사용하세요.',
        },
        marathon: {
          label: '노르웨이식 마라톤 플랜',
          eyebrow: '마라톤',
          text: '목표가 주간 템플릿이 아니라 마라톤 빌드업일 때 사용하세요.',
        },
      },
    },
    relatedGroupTitles: {
      calculators: '페이스 계산기',
      plans: '훈련 플랜',
      comparisons: '비교와 배경',
    },
    relatedSummaries: {
      'vdot-calculator':
        '레이스 기록으로 VDOT 점수와 5가지 훈련 구역을 확인하세요.',
      'nsm-calculator': '레이스 기록으로 3/6/10분 페이스를 확인하세요.',
      'norwegian-singles-app':
        '브라우저에서 쓰는 무료 앱: 페이스, 주간 플랜, 마라톤 빌드업.',
      'sub-threshold-pace-calculator':
        '운동 강도를 더 세밀하게 맞출 때 사용하세요.',
      'marius-bakken-pace-calculator':
        'Bakken식 임계값 훈련 맥락을 확인하세요.',
      'norwegian-singles-training-plan':
        '계산한 페이스를 주간 훈련으로 바꾸세요.',
      'norwegian-method-marathon-plan':
        '서브스레숄드 훈련을 마라톤 블록에 넣어 보세요.',
      'norwegian-method-recreational-runners':
        '노르웨이식 임계값 훈련을 일반 주간에 맞춰 보세요.',
      'subthreshold-calculator-alternative':
        '계정 없이 쓸 수 있는 페이스 도구를 비교하세요.',
      'norwegian-singles-calculator-comparison':
        '플래너를 고르기 전에 필요한 기능을 확인하세요.',
      'james-copeland-norwegian-singles':
        'James Copeland(sirpoc)의 방법이 이 페이스로 어떻게 연결되는지.',
    },
  },
  de: {
    landing: {
      faqTitle: 'FAQ',
      faqIntro: 'Kurze Antworten zu NSA, NSM und dem Rechner.',
      relatedTitle: 'Wähle den passenden Guide',
      relatedIntro:
        'Weitere nützliche Seiten, je nachdem, was du als Nächstes willst.',
      paceTitle: 'Trainingspaces',
      paceIntro:
        'NSA / NSM Paces aus deiner Rennzeit. Nutze den Rechner oben zur Bestätigung oder Feinjustierung.',
      shortSubT: 'Kurze Sub-T',
      mediumSubT: 'Mittlere Sub-T',
      longSubT: 'Lange Sub-T',
      easyPace: 'Lockeres Tempo',
      rep3: '3-min-Intervalle',
      rep6: '6-min-Intervalle',
      rep10: '10-min-Intervalle',
      easyRunning: 'lockeres Laufen',
      lookupTitle: 'NSA Trainingspaces nach Rennzeit',
      lookupIntro:
        'Wähle deine Rennzeit, um die berechneten Sub-Threshold-Trainingspaces zu sehen.',
    },
    education: {
      title: 'So nutzt du diese Paces',
      intro:
        'Der Rechner gibt konservative Ziele für Wochen, die du wiederholen kannst.',
      cards: [
        {
          title: '3-Minuten-Intervalle',
          text: 'Für die kürzeste Sub-Threshold-Einheit der Woche. Halte sie kontrolliert und zügig.',
        },
        {
          title: '6-Minuten-Intervalle',
          text: 'Als mittlere Einheit. Sie laufen ruhiger als die 3-Minuten-Intervalle.',
        },
        {
          title: '10-Minuten-Intervalle',
          text: 'Für längeren aeroben Druck. Beende die letzte Wiederholung mit Reserve.',
        },
        {
          title: 'Lockeres Tempo',
          text: 'Lockere Läufe bleiben locker genug, dass du dich für die nächste Einheit erholst. Bei Ermüdung zuerst hier langsamer werden.',
        },
      ],
      nextTitle: 'Nächster Schritt',
      actions: {
        nsm: {
          label: 'NSM Rechner',
          eyebrow: 'Hier starten',
          text: 'Gib ein Rennergebnis ein und erhalte 3-, 6- und 10-Minuten-Paces.',
        },
        method: {
          label: 'Rechner norwegische Methode',
          eyebrow: 'Vergleich',
          text: 'Sieh, wie Einzelsession-Training zu norwegischen Schwellenideen passt.',
        },
        bakken: {
          label: 'Marius Bakken Pace-Notizen',
          eyebrow: 'Hintergrund',
          text: 'Verbinde die Pace-Ziele mit Bakken-artigem Schwellentraining.',
        },
        marathon: {
          label: 'Marathonplan norwegische Methode',
          eyebrow: 'Marathon',
          text: 'Baue einen 15-Wochen-Marathonblock um Sub-Threshold-Tage.',
        },
      },
    },
    relatedGroupTitles: {
      calculators: 'Pace-Rechner',
      plans: 'Pläne',
      comparisons: 'Vergleiche',
    },
    relatedSummaries: {
      'vdot-calculator':
        'Rennergebnis rein, VDOT-Wert und alle fünf Trainingszonen raus.',
      'nsm-calculator': 'Rennergebnis rein, 3/6/10-Minuten-Paces raus.',
      'norwegian-singles-app':
        'Die kostenlose Browser-App: Paces, Wochenplan und Marathon-Aufbau.',
      'sub-threshold-pace-calculator':
        'Nutze ihn, wenn dir Schwellenkontrolle wichtig ist.',
      'marius-bakken-pace-calculator': 'Bakken-Kontext für die Pace-Ziele.',
      'norwegian-singles-training-plan':
        'Mach aus den Paces eine Wochenstruktur.',
      'norwegian-method-marathon-plan':
        'Bringe dieselbe Arbeit in einen Marathonblock.',
      'norwegian-method-recreational-runners':
        'Passe norwegische Schwellenarbeit an normale Wochen an.',
      'subthreshold-calculator-alternative':
        'Vergleiche Pace-Tools ohne Account.',
      'norwegian-singles-calculator-comparison':
        'Sieh, welche Planer-Funktionen zählen, bevor du dich entscheidest.',
      'james-copeland-norwegian-singles':
        'Wie die Methode von James Copeland (sirpoc) zu diesen Paces passt.',
    },
  },
  fr: {
    landing: {
      faqTitle: 'FAQ',
      faqIntro: 'Réponses rapides sur NSA, NSM et le calculateur.',
      relatedTitle: 'Choisis le bon guide',
      relatedIntro: "D'autres pages utiles selon ce que tu veux faire ensuite.",
      paceTitle: "Allures d'entraînement",
      paceIntro:
        'Allures NSA / NSM calculées depuis ton temps de course. Utilise le calculateur ci-dessus pour confirmer ou ajuster.',
      shortSubT: 'Sous-S court',
      mediumSubT: 'Sous-S moyen',
      longSubT: 'Sous-S long',
      easyPace: 'Allure facile',
      rep3: 'répét. 3 min',
      rep6: 'répét. 6 min',
      rep10: 'répét. 10 min',
      easyRunning: 'footing facile',
      lookupTitle: "Allures d'entraînement NSA par temps de course",
      lookupIntro:
        'Sélectionne ton temps de course pour voir les allures sous-seuil calculées.',
    },
    education: {
      title: 'Comment utiliser ces allures',
      intro:
        'Le calculateur donne des cibles prudentes pour des semaines répétables.',
      cards: [
        {
          title: 'Intervalles de 3 minutes',
          text: 'Pour la séance sous-seuil la plus courte de la semaine. Garde-les contrôlés et rapides.',
        },
        {
          title: 'Intervalles de 6 minutes',
          text: 'Comme séance intermédiaire. Plus stables que les répét. de 3 minutes.',
        },
        {
          title: 'Intervalles de 10 minutes',
          text: 'Pour une pression aérobie plus longue. Termine la dernière répét. avec de la réserve.',
        },
        {
          title: 'Allure facile',
          text: 'Les footings faciles restent assez faciles pour récupérer avant la séance suivante. En cas de fatigue, ralentis-les en premier.',
        },
      ],
      nextTitle: 'Étape suivante',
      actions: {
        nsm: {
          label: 'Calculateur NSM',
          eyebrow: 'Commence ici',
          text: 'Saisis un résultat et obtiens des allures de 3, 6 et 10 minutes.',
        },
        method: {
          label: 'Calculateur méthode norvégienne',
          eyebrow: 'Comparer',
          text: "Vois comment l'entraînement en séance unique rejoint les idées de seuil norvégiennes.",
        },
        bakken: {
          label: "Notes d'allures Marius Bakken",
          eyebrow: 'Contexte',
          text: "Relie les cibles d'allure au travail de seuil façon Bakken.",
        },
        marathon: {
          label: 'Plan marathon méthode norvégienne',
          eyebrow: 'Marathon',
          text: 'Construis un bloc marathon de 15 semaines autour des jours sous-seuil.',
        },
      },
    },
    relatedGroupTitles: {
      calculators: "Calculateurs d'allures",
      plans: 'Plans',
      comparisons: 'Comparatifs',
    },
    relatedSummaries: {
      'vdot-calculator':
        'Résultat en entrée, score VDOT et cinq zones en sortie.',
      'nsm-calculator':
        'Résultat de course en entrée, allures de 3/6/10 min en sortie.',
      'norwegian-singles-app':
        "L'app gratuite dans le navigateur : allures, plan et marathon.",
      'sub-threshold-pace-calculator':
        'À utiliser quand le contrôle du seuil compte.',
      'marius-bakken-pace-calculator':
        "Contexte façon Bakken pour les cibles d'allure.",
      'norwegian-singles-training-plan':
        'Transforme les allures en structure hebdomadaire.',
      'norwegian-method-marathon-plan':
        'Intègre le même travail dans un bloc marathon.',
      'norwegian-method-recreational-runners':
        'Adapte le seuil norvégien à des semaines normales.',
      'subthreshold-calculator-alternative':
        "Compare les outils d'allure sans créer de compte.",
      'norwegian-singles-calculator-comparison':
        'Vois quelles fonctions du planificateur comptent avant de choisir.',
      'james-copeland-norwegian-singles':
        'Comment la méthode de James Copeland (sirpoc) rejoint ces allures.',
    },
  },
};

export interface ResolvedEducationAction extends EducationActionCopy {
  href: string;
}

export function getLandingEducationActions(
  locale: Locale,
): ResolvedEducationAction[] {
  const actions = landingPageCopy[locale].education.actions;
  return EDUCATION_LINK_TARGETS.map(({ key, englishSlug, hash }) => {
    const page = getSeoPageByEnglishSlug(locale, englishSlug);
    if (!page) {
      throw new Error(
        `Missing SEO page for englishSlug="${englishSlug}" in locale="${locale}"`,
      );
    }
    return {
      href: `/${locale}/${page.slug}/${hash}`,
      ...actions[key],
    };
  });
}

export interface ResolvedRelatedGroup {
  title: string;
  pages: (SeoLandingPage & { summary: string })[];
}

export function getLandingRelatedGroups(
  locale: Locale,
): ResolvedRelatedGroup[] {
  const copy = landingPageCopy[locale];
  return RELATED_GUIDE_GROUPS.map((group) => ({
    title: copy.relatedGroupTitles[group.key],
    pages: group.slugs.map((englishSlug) => {
      const page = getSeoPageByEnglishSlug(locale, englishSlug);
      if (!page) {
        throw new Error(
          `Missing SEO page for englishSlug="${englishSlug}" in locale="${locale}"`,
        );
      }
      return {
        ...page,
        summary: copy.relatedSummaries[englishSlug],
      };
    }),
  }));
}
