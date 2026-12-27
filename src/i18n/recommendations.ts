import type { Locale } from '../types';
import type { Book, GearItem } from '../lib/affiliate';

export interface RecommendationItemCopy {
  badge: string;
  description: string;
}

export interface RecommendationsCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  cta: string;
  kindle: string;
  paid: string;
  disclosure: string;
  supportPrompt: string;
  supportCta: string;
  gear: Record<GearItem['key'], RecommendationItemCopy>;
  books: Record<Book['key'], RecommendationItemCopy>;
}

export const recommendationsCopy: Record<Locale, RecommendationsCopy> = {
  en: {
    eyebrow: 'Recommended gear & reading',
    title: 'Everything you need to get started',
    subtitle: 'The right equipment and the theory behind the Norwegian method.',
    cta: 'Check price on Amazon',
    kindle: 'Kindle edition',
    paid: 'Paid link',
    disclosure:
      'As an Amazon Associate I earn from qualifying purchases. You pay the same price.',
    supportPrompt: 'Prefer to support the free calculator directly?',
    supportCta: 'Support the project',
    gear: {
      'polar-h10': {
        badge: 'Most accurate',
        description:
          'The reference chest strap for heart rate. Keeps sub-threshold reps honest. Bluetooth + ANT+.',
      },
      'coros-pace4': {
        badge: 'Best value watch',
        description:
          'Ultralight GPS watch with AMOLED screen and up to 19 days of battery. Runs structured interval workouts.',
      },
      'garmin-fr265': {
        badge: 'Premium pick',
        description:
          'AMOLED GPS watch with training readiness and structured workouts. Great for pacing every rep.',
      },
      coospo: {
        badge: 'Budget pick',
        description:
          'Chest strap with Bluetooth + ANT+. Accurate heart rate data for every session.',
      },
      coros: {
        badge: 'Arm-band',
        description:
          'Advanced optical sensor, 80-day battery, auto-wear detection.',
      },
      'garmin-hrm': {
        badge: 'Chest strap',
        description:
          'Water-resistant, washable band, up to 1 year battery. Precise HR for NSM training.',
      },
      'garmin-fr165': {
        badge: 'GPS running watch',
        description:
          'Lightweight with AMOLED display, real-time pace, distance and HR data.',
      },
    },
    books: {
      nsm: {
        badge: 'Best match for this plan',
        description:
          'Weekly structures, session progression and practical NSM guidance.',
      },
      bakken: {
        badge: 'Threshold principles',
        description:
          'The training ideas and physiology behind the Norwegian approach.',
      },
    },
  },
  it: {
    eyebrow: 'Attrezzatura e letture consigliate',
    title: 'Tutto quello che serve per iniziare',
    subtitle:
      "L'attrezzatura giusta e la teoria alla base del metodo norvegese.",
    cta: 'Vedi il prezzo su Amazon',
    kindle: 'Edizione Kindle',
    paid: 'Link pubblicitario',
    disclosure:
      'In qualità di Affiliato Amazon ricevo un guadagno dagli acquisti idonei. Per te il prezzo non cambia.',
    supportPrompt: 'Preferisci sostenere direttamente il calcolatore gratuito?',
    supportCta: 'Sostieni il progetto',
    gear: {
      'polar-h10': {
        badge: 'Il più preciso',
        description:
          'La fascia cardio di riferimento. Tiene sotto controllo le ripetute sotto soglia. Bluetooth + ANT+.',
      },
      'coros-pace4': {
        badge: 'Miglior rapporto qualità-prezzo',
        description:
          'Orologio GPS ultraleggero con schermo AMOLED e fino a 19 giorni di autonomia. Supporta allenamenti a intervalli strutturati.',
      },
      'garmin-fr265': {
        badge: 'Scelta premium',
        description:
          "Orologio GPS AMOLED con prontezza all'allenamento e allenamenti strutturati. Perfetto per il ritmo di ogni ripetuta.",
      },
      coospo: {
        badge: 'Scelta economica',
        description:
          'Fascia toracica con Bluetooth e ANT+. Dati precisi sulla frequenza cardiaca in ogni seduta.',
      },
      coros: {
        badge: 'Fascia da braccio',
        description:
          'Sensore ottico avanzato, autonomia di 80 giorni e rilevamento automatico quando indossato.',
      },
      'garmin-hrm': {
        badge: 'Fascia toracica',
        description:
          "Resistente all'acqua, fascia lavabile e fino a un anno di autonomia. Frequenza cardiaca precisa per il NSM.",
      },
      'garmin-fr165': {
        badge: 'Orologio GPS per la corsa',
        description:
          'Leggero, con display AMOLED e dati in tempo reale su ritmo, distanza e frequenza cardiaca.',
      },
    },
    books: {
      nsm: {
        badge: 'Ideale per questo piano',
        description:
          'Strutture settimanali, progressione delle sedute e indicazioni pratiche sul NSM.',
      },
      bakken: {
        badge: "Principi dell'allenamento di soglia",
        description:
          "I principi di allenamento e la fisiologia dell'approccio norvegese.",
      },
    },
  },
  'pt-BR': {
    eyebrow: 'Equipamentos e leituras recomendados',
    title: 'Tudo para começar',
    subtitle: 'O equipamento certo e a teoria por trás do método norueguês.',
    cta: 'Ver preço na Amazon',
    kindle: 'Edição Kindle',
    paid: 'Link de afiliado',
    disclosure:
      'Como associado da Amazon, recebo por compras qualificadas. Você paga o mesmo preço.',
    supportPrompt: 'Prefere apoiar diretamente a calculadora gratuita?',
    supportCta: 'Apoie o projeto',
    gear: {
      'polar-h10': {
        badge: 'O mais preciso',
        description:
          'A cinta cardíaca de referência. Mantém os tiros sublimiar sob controle. Bluetooth + ANT+.',
      },
      'coros-pace4': {
        badge: 'Melhor custo-benefício',
        description:
          'Relógio GPS ultraleve com tela AMOLED e até 19 dias de bateria. Suporta treinos intervalados estruturados.',
      },
      'garmin-fr265': {
        badge: 'Opção premium',
        description:
          'Relógio GPS AMOLED com prontidão para treino e treinos estruturados. Ótimo para acertar o ritmo de cada tiro.',
      },
      coospo: {
        badge: 'Bom custo-benefício',
        description:
          'Cinta cardíaca com Bluetooth e ANT+. Dados precisos de frequência cardíaca em cada treino.',
      },
      coros: {
        badge: 'Braçadeira',
        description:
          'Sensor óptico avançado, bateria de 80 dias e detecção automática de uso.',
      },
      'garmin-hrm': {
        badge: 'Cinta cardíaca',
        description:
          'Resistente à água, cinta lavável e bateria de até um ano. Frequência cardíaca precisa para treinar com o NSM.',
      },
      'garmin-fr165': {
        badge: 'Relógio GPS para corrida',
        description:
          'Leve, com tela AMOLED e dados de ritmo, distância e frequência cardíaca em tempo real.',
      },
    },
    books: {
      nsm: {
        badge: 'Ideal para este plano',
        description:
          'Estruturas semanais, progressão dos treinos e orientações práticas sobre o NSM.',
      },
      bakken: {
        badge: 'Princípios do treino de limiar',
        description:
          'Os princípios de treino e a fisiologia da abordagem norueguesa.',
      },
    },
  },
  es: {
    eyebrow: 'Equipo y lecturas recomendadas',
    title: 'Todo lo que necesitas para empezar',
    subtitle: 'El equipo correcto y la teoría detrás del método noruego.',
    cta: 'Consultar precio en Amazon',
    kindle: 'Edición Kindle',
    paid: 'Enlace remunerado',
    disclosure:
      'Como afiliado de Amazon, obtengo ingresos por compras que cumplen los requisitos. Tú pagas el mismo precio.',
    supportPrompt: '¿Prefieres apoyar directamente la calculadora gratuita?',
    supportCta: 'Apoyar el proyecto',
    gear: {
      'polar-h10': {
        badge: 'El más preciso',
        description:
          'La banda de referencia para la frecuencia cardiaca. Mantiene a raya las series subumbral. Bluetooth + ANT+.',
      },
      'coros-pace4': {
        badge: 'Mejor relación calidad-precio',
        description:
          'Reloj GPS ultraligero con pantalla AMOLED y hasta 19 días de batería. Admite entrenamientos de series estructurados.',
      },
      'garmin-fr265': {
        badge: 'Opción premium',
        description:
          'Reloj GPS AMOLED con disposición para entrenar y entrenamientos estructurados. Ideal para clavar el ritmo de cada serie.',
      },
      coospo: {
        badge: 'Relación calidad-precio',
        description:
          'Correa torácica con Bluetooth + ANT+. Datos precisos de frecuencia cardíaca.',
      },
      coros: {
        badge: 'Brazalete',
        description:
          'Sensor óptico avanzado, 80 días de batería, detección automática de uso.',
      },
      'garmin-hrm': {
        badge: 'Correa torácica',
        description:
          'Resistente al agua, correa lavable, hasta 1 año de batería. HR precisa para NSM.',
      },
      'garmin-fr165': {
        badge: 'Reloj GPS running',
        description:
          'Ligero con pantalla AMOLED, ritmo, distancia y datos de FC en tiempo real.',
      },
    },
    books: {
      nsm: {
        badge: 'El más útil para este plan',
        description:
          'Estructuras semanales, progresión de sesiones y aplicación práctica de NSM.',
      },
      bakken: {
        badge: 'Principios de umbral',
        description:
          'Las ideas de entrenamiento y la fisiología del enfoque noruego.',
      },
    },
  },
  ko: {
    eyebrow: '추천 장비 및 읽을거리',
    title: '시작하는 데 필요한 모든 것',
    subtitle: '올바른 장비와 노르웨이 방법론의 이론.',
    cta: 'Amazon에서 가격 확인',
    kindle: '킨들 에디션',
    paid: '유료 링크',
    disclosure:
      'Amazon Associates 활동을 통해 적격 구매에서 수수료를 받을 수 있으며 구매 가격은 동일합니다.',
    supportPrompt: '무료 계산기를 직접 후원하고 싶으신가요?',
    supportCta: '프로젝트 후원',
    gear: {
      'polar-h10': {
        badge: '가장 정확함',
        description:
          '심박 측정의 기준이 되는 가슴 스트랩. 서브스레숄드 반복을 정확하게 지켜 줍니다. 블루투스 + ANT+.',
      },
      'coros-pace4': {
        badge: '최고의 가성비',
        description:
          'AMOLED 화면과 최대 19일 배터리를 갖춘 초경량 GPS 시계. 구조화된 인터벌 훈련을 지원합니다.',
      },
      'garmin-fr265': {
        badge: '프리미엄 선택',
        description:
          '훈련 준비도와 구조화된 훈련을 지원하는 AMOLED GPS 시계. 모든 반복의 페이스를 맞추기에 좋습니다.',
      },
      coospo: {
        badge: '가성비 추천',
        description:
          'Bluetooth + ANT+ 가슴 스트랩. 모든 세션에서 정확한 심박수 데이터.',
      },
      coros: {
        badge: '암밴드',
        description: '고급 광학 센서, 80일 배터리, 자동 착용 감지.',
      },
      'garmin-hrm': {
        badge: '가슴 스트랩',
        description:
          '방수, 세탁 가능한 밴드, 최대 1년 배터리. NSM 훈련에 정확한 HR.',
      },
      'garmin-fr165': {
        badge: 'GPS 러닝 워치',
        description:
          '가벼운 AMOLED 디스플레이, 실시간 페이스, 거리 및 HR 데이터.',
      },
    },
    books: {
      nsm: {
        badge: '이 플랜에 가장 적합',
        description: '주간 구조, 세션 진행 방식, 실전 NSM 훈련 지침.',
      },
      bakken: {
        badge: '역치 훈련 원리',
        description: '노르웨이식 접근법의 훈련 아이디어와 생리학.',
      },
    },
  },
  de: {
    eyebrow: 'Empfohlene Ausrüstung & Lektüre',
    title: 'Alles, um loszulegen',
    subtitle:
      'Die richtige Ausrüstung und die Theorie hinter der norwegischen Methode.',
    cta: 'Preis bei Amazon prüfen',
    kindle: 'Kindle-Ausgabe',
    paid: 'Bezahlter Link',
    disclosure:
      'Als Amazon-Partner verdiene ich an qualifizierten Verkäufen. Du zahlst denselben Preis.',
    supportPrompt: 'Möchtest du den kostenlosen Rechner direkt unterstützen?',
    supportCta: 'Projekt unterstützen',
    gear: {
      'polar-h10': {
        badge: 'Am genauesten',
        description:
          'Der Referenz-Brustgurt für die Herzfrequenz. Hält deine Sub-Threshold-Intervalle ehrlich. Bluetooth + ANT+.',
      },
      'coros-pace4': {
        badge: 'Bestes Preis-Leistungs-Verhältnis',
        description:
          'Ultraleichte GPS-Uhr mit AMOLED-Display und bis zu 19 Tagen Akku. Unterstützt strukturierte Intervall-Workouts.',
      },
      'garmin-fr265': {
        badge: 'Premium-Wahl',
        description:
          'AMOLED-GPS-Uhr mit Trainingsbereitschaft und strukturierten Workouts. Ideal, um jedes Intervall im Tempo zu laufen.',
      },
      coospo: {
        badge: 'Preis-Leistungs-Tipp',
        description:
          'Brustgurt mit Bluetooth + ANT+. Genaue Herzfrequenzdaten für jede Einheit.',
      },
      coros: {
        badge: 'Armband',
        description:
          'Fortschrittlicher optischer Sensor, 80 Tage Akku, automatische Tragerkennung.',
      },
      'garmin-hrm': {
        badge: 'Brustgurt',
        description:
          'Wasserdicht, waschbarer Gurt, bis zu 1 Jahr Akku. Präzise HF für NSM-Training.',
      },
      'garmin-fr165': {
        badge: 'GPS-Laufuhr',
        description:
          'Leicht mit AMOLED-Display, Echtzeit-Pace, Distanz- und HF-Daten.',
      },
    },
    books: {
      nsm: {
        badge: 'Beste Ergänzung zu diesem Plan',
        description:
          'Wochenstrukturen, Trainingsprogression und praktische NSM-Anleitung.',
      },
      bakken: {
        badge: 'Schwellenprinzipien',
        description:
          'Trainingsideen und Physiologie hinter dem norwegischen Ansatz.',
      },
    },
  },
  fr: {
    eyebrow: 'Matériel et lectures recommandés',
    title: "Tout ce qu'il faut pour commencer",
    subtitle:
      'Le bon équipement et la théorie derrière la méthode norvégienne.',
    cta: 'Voir le prix sur Amazon',
    kindle: 'Édition Kindle',
    paid: 'Lien rémunéré',
    disclosure:
      'En tant que Partenaire Amazon, je réalise un bénéfice sur les achats remplissant les conditions requises. Le prix reste identique pour toi.',
    supportPrompt: 'Tu préfères soutenir directement le calculateur gratuit ?',
    supportCta: 'Soutenir le projet',
    gear: {
      'polar-h10': {
        badge: 'Le plus précis',
        description:
          'La ceinture cardio de référence. Garde tes répétitions sous le seuil sous contrôle. Bluetooth + ANT+.',
      },
      'coros-pace4': {
        badge: 'Meilleur rapport qualité-prix',
        description:
          "Montre GPS ultralégère avec écran AMOLED et jusqu'à 19 jours d'autonomie. Gère les séances fractionnées structurées.",
      },
      'garmin-fr265': {
        badge: 'Choix premium',
        description:
          "Montre GPS AMOLED avec disponibilité à l'entraînement et séances structurées. Idéale pour tenir l'allure de chaque répétition.",
      },
      coospo: {
        badge: 'Rapport qualité-prix',
        description:
          'Ceinture cardio Bluetooth + ANT+. Données de FC précises pour chaque séance.',
      },
      coros: {
        badge: 'Bracelet',
        description:
          "Capteur optique avancé, 80 jours d'autonomie, détection automatique.",
      },
      'garmin-hrm': {
        badge: 'Ceinture cardio',
        description:
          "Étanche, bandoulière lavable, jusqu'à 1 an d'autonomie. FC précise pour NSM.",
      },
      'garmin-fr165': {
        badge: 'Montre GPS running',
        description:
          'Légère avec écran AMOLED, allure, distance et données FC en temps réel.',
      },
    },
    books: {
      nsm: {
        badge: 'Le meilleur complément à ce plan',
        description:
          'Structures hebdomadaires, progression des séances et application pratique du NSM.',
      },
      bakken: {
        badge: 'Principes du seuil',
        description:
          "Les idées d'entraînement et la physiologie de l'approche norvégienne.",
      },
    },
  },
};
