import type { Locale } from '../types';
import type { RaceDistKey } from '../lib/race-seo-pages';
import { getSeoPageByEnglishSlug } from '../lib/seo-pages';

export const METHOD_GUIDE_SLUGS = [
  'norwegian-method-recreational-runners',
  'nsm-training-method',
  'norwegian-method-marathon-plan',
  'james-copeland-norwegian-singles',
  'norwegian-singles-method-book',
] as const;

export const CALCULATOR_GUIDE_SLUGS = [
  'vdot-calculator',
  'nsm-calculator',
  'sub-threshold-pace-calculator',
  'norwegian-singles-training-plan',
  'norwegian-singles-app',
  'norwegian-method-calculator',
  'marius-bakken-pace-calculator',
  'nsm-running',
] as const;

export const COMPARISON_GUIDE_SLUGS = [
  'subthreshold-calculator-alternative',
  'lactrace-alternative-norwegian-singles',
  'norwegian-singles-calculator-comparison',
] as const;

export type GuideEnglishSlug =
  | (typeof METHOD_GUIDE_SLUGS)[number]
  | (typeof CALCULATOR_GUIDE_SLUGS)[number]
  | (typeof COMPARISON_GUIDE_SLUGS)[number];

export interface GuideHubItem {
  slug: string;
  englishSlug: GuideEnglishSlug;
  href: string;
  h1: string;
  summary: string;
}

export interface GuidesHubCopy {
  title: string;
  description: string;
  h1: string;
  intro: string;
  jumpNavLabel: string;
  methodTitle: string;
  methodIntro: string;
  calculatorsTitle: string;
  calculatorsIntro: string;
  comparisonsTitle: string;
  comparisonsIntro: string;
  racePacesTitle: string;
  racePacesIntro: string;
  readGuideCta: string;
  ctaTitle: string;
  ctaText: string;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  racePillSrSuffix: string;
  raceGroupLabels: Record<RaceDistKey, string>;
  summaries: Record<GuideEnglishSlug, string>;
}

const HOME_LABELS: Record<Locale, string> = {
  en: 'Home',
  es: 'Inicio',
  ko: '홈',
  de: 'Start',
  fr: 'Accueil',
  it: 'Home',
  'pt-BR': 'Início',
};

export const guidesHubCopy: Record<Locale, GuidesHubCopy> = {
  en: {
    title: 'Guides & Calculators | Norwegian Singles',
    description:
      'Browse all Norwegian Singles Method (NSM / NSA) guides, VDOT and sub-threshold pace calculators, tool comparisons, and 37 race-time pace pages.',
    h1: 'Guides & Calculators',
    intro:
      'Every NSM method guide, VDOT and sub-threshold pace calculator, tool comparison, and race-time pace lookup in one place, free in your browser with no account required.',
    jumpNavLabel: 'Jump to section',
    methodTitle: 'Method Guides',
    methodIntro:
      'Start with how single-session Norwegian threshold training works, then explore the weekly workouts, marathon structure, and background reading.',
    calculatorsTitle: 'Calculators & Planners',
    calculatorsIntro:
      'Turn a recent race time into Jack Daniels VDOT zones, 3, 6, and 10-minute sub-threshold paces, or a repeatable 4.5–9 hour weekly plan.',
    comparisonsTitle: 'Comparisons & Alternatives',
    comparisonsIntro:
      'See how this browser-based planner compares with other Norwegian Singles tools when choosing paces, marathon blocks, and shareable links.',
    racePacesTitle: 'Training Paces by Race Time',
    racePacesIntro:
      'Jump straight to pre-calculated 3, 6, and 10-minute sub-threshold reps and easy pace for 37 common 5K, 10K, half marathon, and marathon times.',
    readGuideCta: 'Read the full guide',
    ctaTitle: 'Ready to calculate your week?',
    ctaText:
      'Enter a recent race result and your weekly hours to generate sub-threshold paces, a repeatable week, or a 15-week marathon build, with no account required.',
    ctaPrimaryLabel: 'Open Pace Planner',
    ctaSecondaryLabel: 'Open VDOT Calculator',
    racePillSrSuffix: 'training paces',
    raceGroupLabels: {
      '5K': '5K',
      '10K': '10K',
      HM: 'Half Marathon',
      marathon: 'Marathon',
    },
    summaries: {
      'norwegian-method-recreational-runners':
        'Understand what the Norwegian Singles Method is, how three weekly sub-threshold sessions fit around easy running, and how paces scale from your 5K.',
      'nsm-training-method':
        'Break down the three core NSM workouts (3, 6, and 10-minute sub-threshold reps), short recovery durations, easy-day control, and week-to-week progression.',
      'norwegian-method-marathon-plan':
        'See how a 15-week marathon build combines sub-threshold sessions, long runs, marathon-pace work, tune-up races, and a structured taper.',
      'james-copeland-norwegian-singles':
        "Connect James Copeland's (sirpoc) single-session sub-threshold framework directly to concrete 3, 6, and 10-minute pace targets and weekly volume.",
      'norwegian-singles-method-book':
        "Read a concise summary of James Copeland's book NSM: Subthreshold Running Kept Simple and turn its ideas into actionable paces and plans.",
      'vdot-calculator':
        'Compute your Jack Daniels VDOT score, all five training zones, equivalent race predictions, and inspect the full VDOT 30–85 chart in km or miles.',
      'nsm-calculator':
        'Convert any recent race mark into 3, 6, and 10-minute sub-threshold reps, easy pace, and a balanced weekly structure.',
      'sub-threshold-pace-calculator':
        'Dial in controlled short, medium, and long sub-threshold interval targets that stay repeatable from one week to the next.',
      'norwegian-singles-training-plan':
        'Generate a complete 4.5–9 hour weekly NSA / NSM schedule with three sub-threshold workouts, easy runs, and shareable plan links.',
      'norwegian-singles-app':
        'Use the full browser-based planner for sub-threshold paces, weekly schedules, and 15-week marathon builds with zero downloads or sign-up.',
      'norwegian-method-calculator':
        'Translate Norwegian double-threshold principles into sustainable single-session training paces suited to everyday weekly mileage.',
      'marius-bakken-pace-calculator':
        "Estimate unofficial sub-threshold paces inspired by Marius Bakken's Norwegian threshold model, adapted for single-session weeks.",
      'nsm-running':
        'Learn the daily fundamentals of NSM running: one controlled quality session per day, brief recoveries, and truly easy mileage in between.',
      'subthreshold-calculator-alternative':
        'Compare features against SubThreshold Calculator, including visible weekly layouts, 15-week marathon planning, and account-free shareable URLs.',
      'lactrace-alternative-norwegian-singles':
        'Explore a lightweight, no-account alternative to LacTrace for calculating sub-threshold paces and exporting or sharing your weekly plan.',
      'norwegian-singles-calculator-comparison':
        'Review the checklist of capabilities before picking a planner: pace cards, race-distance flexibility, marathon builds, and shareable links.',
    },
  },
  es: {
    title: 'Guías y calculadoras | Norwegian Singles',
    description:
      'Explora todas las guías del método Norwegian Singles (NSM / NSA), calculadoras de VDOT y ritmos sub-umbral, comparativas y 37 páginas por marca.',
    h1: 'Guías y calculadoras',
    intro:
      'Todas las guías del método NSM, calculadoras de VDOT y ritmos sub-umbral, comparativas y ritmos por marca de carrera en un solo lugar, gratis y sin cuenta.',
    jumpNavLabel: 'Ir a la sección',
    methodTitle: 'Guías del método',
    methodIntro:
      'Empieza por entender cómo funciona el umbral noruego en sesión única y explora las tres sesiones clave, el maratón y las lecturas de referencia.',
    calculatorsTitle: 'Calculadoras y planificadores',
    calculatorsIntro:
      'Convierte una marca reciente en zonas VDOT de Jack Daniels, ritmos sub-umbral de 3, 6 y 10 minutos o un plan semanal repetible de 4,5 a 9 horas.',
    comparisonsTitle: 'Comparativas y alternativas',
    comparisonsIntro:
      'Compara este planificador en el navegador con otras herramientas de Norwegian Singles para elegir ritmos, bloques de maratón y enlaces compartibles.',
    racePacesTitle: 'Ritmos de entrenamiento por marca',
    racePacesIntro:
      'Accede directamente a los ritmos sub-umbral de 3, 6 y 10 minutos y al rodaje fácil precalculados para 37 marcas de 5K, 10K, media maratón y maratón.',
    readGuideCta: 'Leer la guía completa',
    ctaTitle: '¿Listo para calcular tu semana?',
    ctaText:
      'Introduce una marca reciente y tus horas semanales para generar ritmos sub-umbral, una semana repetible o una preparación de maratón de 15 semanas, sin registro.',
    ctaPrimaryLabel: 'Abrir planificador',
    ctaSecondaryLabel: 'Abrir calculadora VDOT',
    racePillSrSuffix: 'ritmos de entrenamiento',
    raceGroupLabels: {
      '5K': '5K',
      '10K': '10K',
      HM: 'Media Maratón',
      marathon: 'Maratón',
    },
    summaries: {
      'norwegian-method-recreational-runners':
        'Descubre qué es el Norwegian Singles Method, cómo encajan tres sesiones sub-umbral entre rodajes suaves y cómo escalar los ritmos desde tu 5K.',
      'nsm-training-method':
        'Detalla las tres sesiones base del NSM (repeticiones sub-umbral de 3, 6 y 10 minutos), pausas breves, control del rodaje fácil y progresión semanal.',
      'norwegian-method-marathon-plan':
        'Organiza una cuenta atrás de 15 semanas para maratón combinando sesiones sub-umbral, tiradas largas, ritmo maratón, carreras test y taper.',
      'james-copeland-norwegian-singles':
        'Lleva el enfoque de sesión única de James Copeland (sirpoc) a objetivos concretos de 3, 6 y 10 minutos y a una estructura semanal práctica.',
      'norwegian-singles-method-book':
        'Resumen práctico del libro NSM: Subthreshold Running Kept Simple de James Copeland para transformar sus principios en ritmos y planes reales.',
      'vdot-calculator':
        'Calcula tu puntuación VDOT de Jack Daniels, las cinco zonas de entrenamiento, marcas equivalentes y la tabla VDOT completa de 30 a 85 en km o millas.',
      'nsm-calculator':
        'Convierte cualquier resultado reciente en ritmos sub-umbral para series de 3, 6 y 10 minutos, ritmo fácil y semana equilibrada.',
      'sub-threshold-pace-calculator':
        'Ajusta objetivos controlados para intervalos sub-umbral cortos, medios y largos que puedas repetir semana tras semana.',
      'norwegian-singles-training-plan':
        'Genera un plan semanal NSA / NSM de 4,5 a 9 horas con tres sesiones sub-umbral, rodajes fáciles y enlaces compartibles.',
      'norwegian-singles-app':
        'Usa la aplicación web gratuita para calcular ritmos sub-umbral, semanas repetibles y bloques de maratón de 15 semanas sin descargas ni cuenta.',
      'norwegian-method-calculator':
        'Adapta la lógica del doble umbral noruego a ritmos sostenibles en sesión única pensados para un volumen semanal habitual.',
      'marius-bakken-pace-calculator':
        'Estima ritmos sub-umbral no oficiales inspirados en los principios de Marius Bakken y adaptados a semanas de sesión única.',
      'nsm-running':
        'Repasa las bases diarias del running NSM: una sesión de calidad controlada al día, recuperaciones cortas y rodajes realmente suaves.',
      'subthreshold-calculator-alternative':
        'Compara funciones frente a SubThreshold Calculator: semana visible, preparación de maratón de 15 semanas y URLs compartibles sin registro.',
      'lactrace-alternative-norwegian-singles':
        'Conoce una alternativa ligera a LacTrace sin crear cuenta para obtener ritmos sub-umbral, ver sesiones clave y compartir tu plan.',
      'norwegian-singles-calculator-comparison':
        'Revisa qué funciones importan antes de elegir calculadora: tarjetas de ritmo, distancias compatibles, plan de maratón y enlaces compartibles.',
    },
  },
  ko: {
    title: '가이드 및 계산기 | Norwegian Singles',
    description:
      'Norwegian Singles Method(NSM / NSA) 가이드, VDOT 및 서브스레숄드 페이스 계산기, 도구 비교, 37개 레이스 기록별 페이스를 한곳에서 살펴보세요.',
    h1: '가이드 및 계산기',
    intro:
      'NSM 훈련법 가이드, VDOT·서브스레숄드 페이스 계산기, 도구 비교, 레이스 기록별 페이스 페이지를 한곳에 모았습니다. 회원가입 없이 브라우저에서 바로 무료로 이용할 수 있습니다.',
    jumpNavLabel: '섹션 바로가기',
    methodTitle: '훈련법 가이드',
    methodIntro:
      '단일 세션 노르웨이식 역치 훈련의 원리부터 주 3회 핵심 세션, 15주 마라톤 빌드업, 참고 도서까지 차례대로 살펴보세요.',
    calculatorsTitle: '계산기 및 플래너',
    calculatorsIntro:
      '최근 레이스 기록으로 잭 대니얼스 VDOT 훈련 구역, 3·6·10분 서브스레숄드 페이스, 주 4.5~9시간 반복 가능한 주간 플랜을 계산하세요.',
    comparisonsTitle: '도구 비교 및 대안',
    comparisonsIntro:
      '페이스 카드, 마라톤 블록, 공유 링크 측면에서 이 브라우저 플래너가 다른 Norwegian Singles 도구와 어떻게 다른지 비교해 보세요.',
    racePacesTitle: '레이스 기록별 훈련 페이스',
    racePacesIntro:
      '5K, 10K, 하프 마라톤, 마라톤의 주요 37개 기록에 맞춰 미리 계산된 3·6·10분 서브스레숄드 반복 페이스와 이지 페이스를 바로 확인하세요.',
    readGuideCta: '전체 가이드 읽기',
    ctaTitle: '나만의 주간 플랜을 계산해 볼까요?',
    ctaText:
      '최근 레이스 기록과 주간 훈련 시간을 입력하면 계정 없이도 서브스레숄드 페이스, 주간 구조, 15주 마라톤 빌드업을 바로 생성합니다.',
    ctaPrimaryLabel: '페이스 플래너 열기',
    ctaSecondaryLabel: 'VDOT 계산기 열기',
    racePillSrSuffix: '훈련 페이스',
    raceGroupLabels: {
      '5K': '5K',
      '10K': '10K',
      HM: '하프 마라톤',
      marathon: '마라톤',
    },
    summaries: {
      'norwegian-method-recreational-runners':
        'Norwegian Singles Method의 개념과 주 3회 서브스레숄드 세션·이지런 배치, 5K 기록 기반 페이스 산출 원리를 정리합니다.',
      'nsm-training-method':
        '3분·6분·10분 서브스레숄드 핵심 훈련 3가지와 짧은 휴식 시간, 이지 데이 강도 조절, 주간 점진적 발전 방법을 설명합니다.',
      'norwegian-method-marathon-plan':
        '서브스레숄드 훈련과 롱런, 마라톤 페이스 세션, 튠업 레이스, 테이퍼를 15주 마라톤 카운트다운으로 묶는 방법을 다룹니다.',
      'james-copeland-norwegian-singles':
        'James Copeland(sirpoc)가 정리한 단일 세션 서브스레숄드 접근법을 실제 3·6·10분 페이스 목표와 주간 훈련량으로 연결합니다.',
      'norwegian-singles-method-book':
        'James Copeland의 저서 《NSM: Subthreshold Running Kept Simple》 핵심 내용을 요약하고 책의 개념을 실전 페이스와 플랜으로 바꿉니다.',
      'vdot-calculator':
        '잭 대니얼스 VDOT 점수와 5가지 훈련 구역, 레이스 등가 예측을 계산하고 km·마일 기준 VDOT 30~85 전체 표를 확인하세요.',
      'nsm-calculator':
        '최근 레이스 기록을 입력해 3·6·10분 서브스레숄드 페이스와 이지 페이스, 균형 잡힌 주간 구조를 즉시 계산합니다.',
      'sub-threshold-pace-calculator':
        '다음 주에도 무리 없이 반복할 수 있도록 짧고·중간·긴 서브스레숄드 인터벌 목표 페이스를 정밀하게 맞춥니다.',
      'norwegian-singles-training-plan':
        '주 4.5~9시간 기준으로 3회의 서브스레숄드 세션과 이지런, 공유 가능한 링크가 포함된 NSA / NSM 주간 일정을 만듭니다.',
      'norwegian-singles-app':
        '설치나 로그인 없이 브라우저에서 바로 서브스레숄드 페이스, 주간 플랜, 15주 마라톤 빌드업을 작성하는 무료 앱입니다.',
      'norwegian-method-calculator':
        '노르웨이식 더블 스레숄드 원칙을 일반 러너의 주간 볼륨에 맞는 지속 가능한 단일 세션 페이스로 변환합니다.',
      'marius-bakken-pace-calculator':
        'Marius Bakken의 노르웨이식 역치 훈련 원칙에서 영감을 받아 단일 세션 주간에 맞게 조정한 비공식 페이스 추정 도구입니다.',
      'nsm-running':
        '하루 한 번의 통제된 질주 훈련, 짧은 회복, 세션 사이의 철저한 이지런 등 NSM 러닝의 기본 원칙을 안내합니다.',
      'subthreshold-calculator-alternative':
        '한눈에 보이는 주간 구조, 15주 마라톤 플랜, 계정 없는 공유 URL 등 SubThreshold Calculator 대안으로서의 장점을 비교합니다.',
      'lactrace-alternative-norwegian-singles':
        '회원가입 없이 가볍게 서브스레숄드 페이스를 계산하고 핵심 세션 확인 및 플랜 공유까지 할 수 있는 LacTrace 대안입니다.',
      'norwegian-singles-calculator-comparison':
        '페이스 카드, 지원 거리, 마라톤 플랜, 공유 링크 등 Norwegian Singles 계산기를 고르기 전에 확인할 핵심 기준을 비교합니다.',
    },
  },
  de: {
    title: 'Guides & Rechner | Norwegian Singles',
    description:
      'Alle Guides zur Norwegian Singles Method (NSM / NSA), VDOT- und Sub-Threshold-Rechner, Tool-Vergleiche und 37 Pace-Seiten nach Rennzeit.',
    h1: 'Guides & Rechner',
    intro:
      'Alle NSM-Methoden-Guides, VDOT- und Sub-Threshold-Rechner, Tool-Vergleiche und Pace-Übersichten nach Rennzeit an einem Ort, kostenlos und ohne Account.',
    jumpNavLabel: 'Zum Abschnitt springen',
    methodTitle: 'Methoden-Guides',
    methodIntro:
      'Erfahre, wie norwegisches Schwellentraining mit Einzeleinheiten funktioniert, und entdecke die drei Kerneinheiten, den Marathon-Aufbau und die Hintergründe.',
    calculatorsTitle: 'Rechner & Planer',
    calculatorsIntro:
      'Wandle ein aktuelles Rennergebnis in Jack-Daniels-VDOT-Zonen, 3-, 6- und 10-Minuten-Sub-Threshold-Paces oder einen wiederholbaren 4,5–9-Stunden-Wochenplan um.',
    comparisonsTitle: 'Vergleiche & Alternativen',
    comparisonsIntro:
      'Sieh dir an, wie dieser Browser-Planer im Vergleich zu anderen Norwegian-Singles-Tools bei Paces, Marathonplanung und teilbaren Links abschneidet.',
    racePacesTitle: 'Trainingspaces nach Rennzeit',
    racePacesIntro:
      'Springe direkt zu vorberechneten 3-, 6- und 10-Minuten-Sub-Threshold-Intervallen und lockerem Tempo für 37 gängige 5K-, 10K-, Halbmarathon- und Marathonzeiten.',
    readGuideCta: 'Kompletten Guide lesen',
    ctaTitle: 'Bereit, deine Woche zu berechnen?',
    ctaText:
      'Gib ein aktuelles Rennergebnis und deine Wochenstunden ein, um Sub-Threshold-Paces, eine wiederholbare Woche oder einen 15-Wochen-Marathonblock ohne Registrierung zu erstellen.',
    ctaPrimaryLabel: 'Pace-Planer öffnen',
    ctaSecondaryLabel: 'VDOT-Rechner öffnen',
    racePillSrSuffix: 'Trainingspaces',
    raceGroupLabels: {
      '5K': '5K',
      '10K': '10K',
      HM: 'Halbmarathon',
      marathon: 'Marathon',
    },
    summaries: {
      'norwegian-method-recreational-runners':
        'Verstehe die Norwegian Singles Method: wie drei Sub-Threshold-Einheiten pro Woche zu lockeren Läufen passen und wie sich Paces aus deiner 5K ableiten.',
      'nsm-training-method':
        'Die drei NSM-Kerneinheiten (3-, 6- und 10-Minuten-Sub-Threshold-Intervalle), kurze Pausen, ruhige Tage und nachhaltige Steigerung im Detail.',
      'norwegian-method-marathon-plan':
        'Sieh, wie ein 15-Wochen-Marathon-Aufbau Sub-Threshold-Einheiten, lange Läufe, Marathon-Pace-Arbeit, Tune-up-Rennen und Tapering verbindet.',
      'james-copeland-norwegian-singles':
        'Übersetze James Copelands (sirpoc) Einzel-Session-Ansatz direkt in konkrete 3-, 6- und 10-Minuten-Pace-Ziele und passende Wochenstrukturen.',
      'norwegian-singles-method-book':
        'Kompakte Zusammenfassung von James Copelands Buch NSM: Subthreshold Running Kept Simple samt direkter Umsetzung in Paces und Pläne.',
      'vdot-calculator':
        'Berechne deinen Jack-Daniels-VDOT-Wert, alle fünf Trainingszonen, Renn-Äquivalente und nutze die vollständige VDOT-Tabelle von 30 bis 85 in km oder Meilen.',
      'nsm-calculator':
        'Verwandle jedes aktuelle Rennergebnis in 3-, 6- und 10-Minuten-Sub-Threshold-Paces, lockeres Tempo und eine ausgewogene Trainingswoche.',
      'sub-threshold-pace-calculator':
        'Wähle kontrollierte Pace-Ziele für kurze, mittlere und lange Sub-Threshold-Intervalle, die du Woche für Woche konstant wiederholen kannst.',
      'norwegian-singles-training-plan':
        'Erstelle einen kompletten 4,5–9-Stunden-Wochenplan nach NSA / NSM mit drei Sub-Threshold-Einheiten, lockeren Läufen und teilbarem Link.',
      'norwegian-singles-app':
        'Nutze die kostenlose Browser-App für Sub-Threshold-Paces, Wochenpläne und 15-Wochen-Marathon-Aufbauten ohne Download oder Anmeldung.',
      'norwegian-method-calculator':
        'Übertrage Prinzipien des norwegischen Double-Threshold-Trainings in machbare Einzeleinheiten für normalen Trainingsumfang.',
      'marius-bakken-pace-calculator':
        'Schätze inoffizielle Sub-Threshold-Paces nach Marius Bakkens norwegischem Schwellenmodell, angepasst an Wochen mit Einzeleinheiten.',
      'nsm-running':
        'Lerne die täglichen Grundlagen von NSM Running: eine kontrollierte Qualitätseinheit pro Tag, kurze Pausen und wirklich lockere Dauerläufe dazwischen.',
      'subthreshold-calculator-alternative':
        'Vergleiche Funktionen mit SubThreshold Calculator, inklusive sichtbarer Wochenstruktur, 15-Wochen-Marathonplan und teilbarer Links ohne Account.',
      'lactrace-alternative-norwegian-singles':
        'Entdecke eine schlanke Alternative zu LacTrace ohne Kontoerstellung für Sub-Threshold-Paces, Kerneinheiten und teilbare Wochenpläne.',
      'norwegian-singles-calculator-comparison':
        'Prüfe vor der Wahl eines Rechners die wichtigsten Kriterien: Pace-Karten, Distanz-Optionen, Marathonplanung und teilbare URLs.',
    },
  },
  fr: {
    title: 'Guides et calculateurs | Norwegian Singles',
    description:
      "Retrouvez tous les guides Norwegian Singles Method (NSM / NSA), calculateurs VDOT et sous-seuil, comparatifs et 37 pages d'allures par temps de course.",
    h1: 'Guides et calculateurs',
    intro:
      "Tous les guides NSM, calculateurs VDOT et sous-seuil, comparatifs d'outils et tableaux d'allures par temps de course réunis au même endroit, gratuitement et sans compte.",
    jumpNavLabel: 'Aller à la section',
    methodTitle: 'Guides de la méthode',
    methodIntro:
      'Commencez par comprendre le seuil norvégien en séance unique, puis explorez les trois séances clés, le plan marathon et les lectures de référence.',
    calculatorsTitle: 'Calculateurs et planificateurs',
    calculatorsIntro:
      'Convertissez un résultat récent en zones VDOT Jack Daniels, en allures sous-seuil de 3, 6 et 10 minutes ou en semaine répétable de 4,5 à 9 heures.',
    comparisonsTitle: 'Comparatifs et alternatives',
    comparisonsIntro:
      'Comparez ce planificateur dans le navigateur aux autres outils Norwegian Singles pour choisir vos allures, blocs marathon et liens partageables.',
    racePacesTitle: 'Allures par temps de course',
    racePacesIntro:
      "Accédez directement aux répétitions sous-seuil de 3, 6 et 10 minutes et à l'allure facile précalculées pour 37 chronos sur 5K, 10K, semi-marathon et marathon.",
    readGuideCta: 'Lire le guide complet',
    ctaTitle: 'Prêt à calculer votre semaine ?',
    ctaText:
      'Saisissez un chrono récent et vos heures hebdomadaires pour générer vos allures sous-seuil, une semaine répétable ou un bloc marathon de 15 semaines, sans compte.',
    ctaPrimaryLabel: 'Ouvrir le planificateur',
    ctaSecondaryLabel: 'Ouvrir le calculateur VDOT',
    racePillSrSuffix: "allures d'entraînement",
    raceGroupLabels: {
      '5K': '5K',
      '10K': '10K',
      HM: 'Semi-marathon',
      marathon: 'Marathon',
    },
    summaries: {
      'norwegian-method-recreational-runners':
        "Comprenez la Norwegian Singles Method, l'équilibre entre trois séances sous-seuil et footings faciles, et le calcul des allures depuis un 5K.",
      'nsm-training-method':
        'Détail des trois séances NSM (répétitions sous-seuil de 3, 6 et 10 minutes), des récupérations courtes, des jours faciles et de la progression.',
      'norwegian-method-marathon-plan':
        'Découvrez comment un compte à rebours marathon de 15 semaines associe séances sous-seuil, sorties longues, allure marathon, courses test et affûtage.',
      'james-copeland-norwegian-singles':
        "Reliez l'approche en séance unique de James Copeland (sirpoc) à des allures concrètes de 3, 6 et 10 minutes et à votre structure hebdomadaire.",
      'norwegian-singles-method-book':
        'Résumé clair du livre NSM: Subthreshold Running Kept Simple de James Copeland pour transformer ses principes en allures et plans applicables.',
      'vdot-calculator':
        "Calculez votre score VDOT Jack Daniels, vos cinq zones d'entraînement, vos équivalences de course et consultez le tableau VDOT 30 à 85 en km ou miles.",
      'nsm-calculator':
        "Transformez n'importe quel résultat récent en allures sous-seuil de 3, 6 et 10 minutes, allure facile et semaine d'entraînement équilibrée.",
      'sub-threshold-pace-calculator':
        'Réglez des cibles maîtrisées pour des intervalles sous-seuil courts, moyens et longs que vous pouvez répéter chaque semaine.',
      'norwegian-singles-training-plan':
        'Générez un planning NSA / NSM de 4,5 à 9 heures par semaine avec trois séances sous-seuil, footings faciles et lien de partage.',
      'norwegian-singles-app':
        "Profitez de l'application web gratuite pour calculer vos allures sous-seuil, semaines types et plans marathon de 15 semaines sans téléchargement.",
      'norwegian-method-calculator':
        "Adaptez les principes norvégiens du double seuil à des allures tenables en séance unique pour un volume d'entraînement courant.",
      'marius-bakken-pace-calculator':
        'Estimez des allures sous-seuil non officielles inspirées de Marius Bakken et adaptées aux semaines en séance unique.',
      'nsm-running':
        'Maîtrisez les fondamentaux quotidiens du NSM running : une seule séance qualitative contrôlée par jour, récupérations brèves et footings vraiment faciles.',
      'subthreshold-calculator-alternative':
        'Comparez les atouts face à SubThreshold Calculator : semaine lisible, préparation marathon de 15 semaines et liens partageables sans inscription.',
      'lactrace-alternative-norwegian-singles':
        'Découvrez une alternative légère à LacTrace, sans compte, pour obtenir vos allures sous-seuil, consulter les séances clés et partager votre plan.',
      'norwegian-singles-calculator-comparison':
        "Passez en revue les critères essentiels avant de choisir un outil : cartes d'allures, distances acceptées, plan marathon et liens partageables.",
    },
  },
  it: {
    title: 'Guide e calcolatori | Norwegian Singles',
    description:
      'Tutte le guide sul Norwegian Singles Method (NSM / NSA), i calcolatori VDOT e sotto soglia, i confronti tra strumenti e 37 pagine di ritmi per tempo di gara.',
    h1: 'Guide e calcolatori',
    intro:
      'Tutte le guide sul metodo NSM, i calcolatori VDOT e sotto soglia, i confronti tra strumenti e i ritmi per tempo di gara in un unico posto, gratis nel browser e senza account.',
    jumpNavLabel: 'Vai alla sezione',
    methodTitle: 'Guide al metodo',
    methodIntro:
      "Parti da come funziona l'allenamento di soglia norvegese a seduta singola, poi approfondisci gli allenamenti settimanali, la maratona e il libro di riferimento.",
    calculatorsTitle: 'Calcolatori e pianificatori',
    calculatorsIntro:
      'Trasforma un risultato di gara recente nelle zone VDOT di Jack Daniels, nei ritmi sotto soglia di 3, 6 e 10 minuti o in un piano ripetibile da 4,5 a 9 ore a settimana.',
    comparisonsTitle: 'Confronti e alternative',
    comparisonsIntro:
      'Scopri come questo pianificatore nel browser si confronta con altri strumenti Norwegian Singles per ritmi, blocchi maratona e link condivisibili.',
    racePacesTitle: 'Ritmi di allenamento per tempo di gara',
    racePacesIntro:
      'Accedi subito ai ritmi sotto soglia per ripetute di 3, 6 e 10 minuti e alla corsa lenta già calcolati per 37 tempi comuni su 5K, 10K, mezza maratona e maratona.',
    readGuideCta: 'Leggi la guida completa',
    ctaTitle: 'Pronto a calcolare la tua settimana?',
    ctaText:
      'Inserisci un risultato recente e le tue ore settimanali per ottenere ritmi sotto soglia, una settimana ripetibile o una preparazione maratona di 15 settimane, senza registrazione.',
    ctaPrimaryLabel: 'Apri il pianificatore',
    ctaSecondaryLabel: 'Apri il calcolatore VDOT',
    racePillSrSuffix: 'ritmi di allenamento',
    raceGroupLabels: {
      '5K': '5K',
      '10K': '10K',
      HM: 'Mezza maratona',
      marathon: 'Maratona',
    },
    summaries: {
      'norwegian-method-recreational-runners':
        "Scopri cos'è il Norwegian Singles Method, come si integrano tre sedute sotto soglia tra le corse lente e come scalare i ritmi dai tuoi 5K.",
      'nsm-training-method':
        'Analizza le tre sedute chiave NSM (ripetute sotto soglia di 3, 6 e 10 minuti), i recuperi brevi, il controllo dei giorni lenti e la progressione.',
      'norwegian-method-marathon-plan':
        'Scopri come una preparazione di 15 settimane per la maratona combina sedute sotto soglia, lunghi, lavoro a ritmo maratona, gare test e scarico.',
      'james-copeland-norwegian-singles':
        "Collega l'approccio a seduta singola di James Copeland (sirpoc) a obiettivi concreti per ripetute di 3, 6 e 10 minuti e al volume settimanale.",
      'norwegian-singles-method-book':
        'Sintesi chiara del libro di James Copeland NSM: Subthreshold Running Kept Simple per tradurre i concetti in ritmi e piani pratici.',
      'vdot-calculator':
        'Calcola il punteggio VDOT di Jack Daniels, tutte e cinque le zone di allenamento, le equivalenze di gara e consulta la tabella VDOT 30–85 in km o miglia.',
      'nsm-calculator':
        'Converti qualsiasi risultato recente nei ritmi sotto soglia di 3, 6 e 10 minuti, ritmo lento e struttura settimanale equilibrata.',
      'sub-threshold-pace-calculator':
        'Imposta ritmi controllati per ripetute sotto soglia brevi, medie e lunghe abbastanza sostenibili da ripetere ogni settimana.',
      'norwegian-singles-training-plan':
        'Genera un programma settimanale NSA / NSM da 4,5 a 9 ore con tre sedute sotto soglia, corse lente e link condivisibili.',
      'norwegian-singles-app':
        "Usa l'app gratuita nel browser per ritmi sotto soglia, piani settimanali e blocchi maratona di 15 settimane senza download né account.",
      'norwegian-method-calculator':
        'Adatta i principi norvegesi della doppia soglia a ritmi a seduta singola sostenibili per un normale chilometraggio settimanale.',
      'marius-bakken-pace-calculator':
        'Stima ritmi sotto soglia non ufficiali ispirati al modello norvegese di Marius Bakken, adattati a settimane con sedute singole.',
      'nsm-running':
        'Apprendi le basi quotidiane della corsa NSM: una sola seduta di qualità controllata al giorno, recuperi brevi e corse davvero lente tra le sessioni.',
      'subthreshold-calculator-alternative':
        'Confronta le funzioni rispetto a SubThreshold Calculator: settimana visibile, preparazione maratona di 15 settimane e URL condivisibili senza account.',
      'lactrace-alternative-norwegian-singles':
        "Esplora un'alternativa leggera a LacTrace senza registrazione per calcolare i ritmi sotto soglia, vedere le sedute chiave e condividere il piano.",
      'norwegian-singles-calculator-comparison':
        'Verifica gli elementi decisivi prima di scegliere un calcolatore: schede dei ritmi, distanze supportate, pianificazione maratona e link condivisibili.',
    },
  },
  'pt-BR': {
    title: 'Guias e calculadoras | Norwegian Singles',
    description:
      'Explore todos os guias do Norwegian Singles Method (NSM / NSA), calculadoras de VDOT e sub-limiar, comparações de ferramentas e 37 páginas por tempo de prova.',
    h1: 'Guias e calculadoras',
    intro:
      'Todos os guias do método NSM, calculadoras de VDOT e sub-limiar, comparações de ferramentas e ritmos por tempo de prova em um só lugar, grátis no navegador e sem conta.',
    jumpNavLabel: 'Ir para a seção',
    methodTitle: 'Guias do método',
    methodIntro:
      'Comece entendendo como funciona o treino de limiar norueguês com sessão única e avance para os treinos semanais, o bloco de maratona e o livro base.',
    calculatorsTitle: 'Calculadoras e planejadores',
    calculatorsIntro:
      'Transforme um resultado recente nas zonas VDOT de Jack Daniels, em ritmos sub-limiar de 3, 6 e 10 minutos ou em uma semana repetível de 4,5 a 9 horas.',
    comparisonsTitle: 'Comparações e alternativas',
    comparisonsIntro:
      'Veja como este planejador no navegador se compara a outras ferramentas Norwegian Singles na entrega de ritmos, maratona e links compartilháveis.',
    racePacesTitle: 'Ritmos de treino por tempo de prova',
    racePacesIntro:
      'Acesse direto os ritmos sub-limiar de 3, 6 e 10 minutos e o ritmo leve já calculados para 37 tempos comuns de 5K, 10K, meia maratona e maratona.',
    readGuideCta: 'Ler o guia completo',
    ctaTitle: 'Pronto para calcular sua semana?',
    ctaText:
      'Informe um resultado recente e suas horas semanais para gerar ritmos sub-limiar, uma semana repetível ou uma preparação de maratona de 15 semanas, sem cadastro.',
    ctaPrimaryLabel: 'Abrir planejador',
    ctaSecondaryLabel: 'Abrir calculadora VDOT',
    racePillSrSuffix: 'ritmos de treino',
    raceGroupLabels: {
      '5K': '5K',
      '10K': '10K',
      HM: 'Meia maratona',
      marathon: 'Maratona',
    },
    summaries: {
      'norwegian-method-recreational-runners':
        'Entenda o que é o Norwegian Singles Method, como três treinos sub-limiar se encaixam entre rodagens leves e como os ritmos escalam dos seus 5 km.',
      'nsm-training-method':
        'Conheça os três treinos principais do NSM (repetições sub-limiar de 3, 6 e 10 minutos), intervalos curtos de recuperação, dias leves e progressão.',
      'norwegian-method-marathon-plan':
        'Veja como uma preparação de 15 semanas para maratona combina sessões sub-limiar, longões, ritmo de maratona, provas preparatórias e polimento.',
      'james-copeland-norwegian-singles':
        'Conecte a abordagem de sessão única de James Copeland (sirpoc) diretamente a metas práticas de 3, 6 e 10 minutos e ao volume semanal.',
      'norwegian-singles-method-book':
        'Resumo direto do livro NSM: Subthreshold Running Kept Simple, de James Copeland, transformando suas ideias em ritmos e planos reais.',
      'vdot-calculator':
        'Calcule sua pontuação VDOT de Jack Daniels, todas as cinco zonas de treino, tempos equivalentes e consulte a tabela VDOT 30–85 em km ou milhas.',
      'nsm-calculator':
        'Converta qualquer resultado recente em repetições sub-limiar de 3, 6 e 10 minutos, ritmo leve e uma estrutura semanal equilibrada.',
      'sub-threshold-pace-calculator':
        'Defina alvos controlados para repetições sub-limiar curtas, médias e longas que você consegue repetir semana após semana.',
      'norwegian-singles-training-plan':
        'Gere um plano semanal NSA / NSM completo de 4,5 a 9 horas com três treinos sub-limiar, rodagens leves e links compartilháveis.',
      'norwegian-singles-app':
        'Use o app gratuito no navegador para ritmos sub-limiar, cronogramas semanais e preparação de maratona de 15 semanas sem baixar nada.',
      'norwegian-method-calculator':
        'Traduza os princípios noruegueses de dupla sessão de limiar para ritmos sustentáveis de sessão única no seu volume habitual.',
      'marius-bakken-pace-calculator':
        'Estime ritmos sub-limiar não oficiais inspirados no modelo norueguês de Marius Bakken, adaptados para semanas de sessão única.',
      'nsm-running':
        'Aprenda os fundamentos diários da corrida NSM: uma sessão de qualidade controlada por dia, recuperações breves e rodagens realmente leves.',
      'subthreshold-calculator-alternative':
        'Compare recursos com a SubThreshold Calculator: visualização semanal clara, plano de maratona de 15 semanas e URLs compartilháveis sem conta.',
      'lactrace-alternative-norwegian-singles':
        'Explore uma alternativa leve ao LacTrace, sem cadastro, para calcular ritmos sub-limiar, ver treinos principais e compartilhar o plano.',
      'norwegian-singles-calculator-comparison':
        'Confira o checklist de recursos antes de escolher: cartões de ritmo, distâncias aceitas, planejamento de maratona e links compartilháveis.',
    },
  },
};

function resolveGuideItem(
  locale: Locale,
  englishSlug: GuideEnglishSlug,
): GuideHubItem {
  const page = getSeoPageByEnglishSlug(locale, englishSlug);
  if (!page) {
    throw new Error(
      `Missing SEO page for englishSlug="${englishSlug}" in locale="${locale}"`,
    );
  }
  return {
    slug: page.slug,
    englishSlug,
    href: `/${locale}/${page.slug}/`,
    h1: page.h1,
    summary: guidesHubCopy[locale].summaries[englishSlug],
  };
}

export function getGuidesHubSections(locale: Locale): {
  methodGuides: GuideHubItem[];
  calculators: GuideHubItem[];
  comparisons: GuideHubItem[];
} {
  return {
    methodGuides: METHOD_GUIDE_SLUGS.map((slug) =>
      resolveGuideItem(locale, slug),
    ),
    calculators: CALCULATOR_GUIDE_SLUGS.map((slug) =>
      resolveGuideItem(locale, slug),
    ),
    comparisons: COMPARISON_GUIDE_SLUGS.map((slug) =>
      resolveGuideItem(locale, slug),
    ),
  };
}

export function createGuidesHubStructuredData(
  locale: Locale,
): Record<string, unknown>[] {
  const site = 'https://norwegian-singles.app';
  const copy = guidesHubCopy[locale];
  const hubUrl = `${site}/${locale}/guides/`;
  const { methodGuides, calculators, comparisons } =
    getGuidesHubSections(locale);
  const allItems = [...methodGuides, ...calculators, ...comparisons];

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: HOME_LABELS[locale],
          item: `${site}/${locale}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: copy.h1,
          item: hubUrl,
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: copy.h1,
      description: copy.description,
      url: hubUrl,
      inLanguage: locale,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: allItems.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.h1,
          url: `${site}${item.href}`,
        })),
      },
    },
  ];
}
