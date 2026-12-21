// Internationalization utilities for Norwegian Singles

import type { Locale } from '../types';
import {
  appUiDe,
  appUiEn,
  appUiEs,
  appUiFr,
  appUiIt,
  appUiKo,
  appUiPtBr,
} from './app-ui';

export const defaultLocale: Locale = 'en';
export const locales: Locale[] = ['en', 'es', 'ko', 'de', 'fr', 'it', 'pt-BR'];

export const languageLabels: Record<
  Locale,
  {
    code: string;
    name: string;
    nativeName: string;
    hreflang: string;
    og: string;
  }
> = {
  en: {
    code: 'EN',
    name: 'English',
    nativeName: 'English',
    hreflang: 'en',
    og: 'en_US',
  },
  it: {
    code: 'IT',
    name: 'Italian',
    nativeName: 'Italiano',
    hreflang: 'it',
    og: 'it_IT',
  },
  'pt-BR': {
    code: 'PT-BR',
    name: 'Brazilian Portuguese',
    nativeName: 'Português (Brasil)',
    hreflang: 'pt-BR',
    og: 'pt_BR',
  },
  es: {
    code: 'ES',
    name: 'Spanish',
    nativeName: 'Español',
    hreflang: 'es',
    og: 'es_ES',
  },
  ko: {
    code: 'KO',
    name: 'Korean',
    nativeName: '한국어',
    hreflang: 'ko',
    og: 'ko_KR',
  },
  de: {
    code: 'DE',
    name: 'German',
    nativeName: 'Deutsch',
    hreflang: 'de',
    og: 'de_DE',
  },
  fr: {
    code: 'FR',
    name: 'French',
    nativeName: 'Français',
    hreflang: 'fr',
    og: 'fr_FR',
  },
};

// UI translations
export const ui = {
  es: {
    ...appUiEs,
    // Navigation
    'nav.home': 'Inicio',
    'nav.plan': 'Mi plan',
    'nav.vdot': 'Calculadora VDOT',
    'nav.guides': 'Guías',
    'nav.main': 'Navegación principal',
    'nav.method': 'El Método',

    // Hero
    'hero.title': 'Calculadora Norwegian Singles',
    'hero.titleAccent': 'NSA / NSM',
    'hero.subtitle':
      'Introduce cualquier marca para obtener ritmos sub-umbral NSA / NSM, tu puntuación VDOT de Jack Daniels con todas las zonas de entrenamiento, y un plan de maratón de 15 semanas.',
    'hero.cta': 'Crear mi plan',
    'hero.features': 'Funciones de la calculadora',

    // Form
    'form.title': 'Configura tu entrenamiento',
    'form.targetDistance': 'Distancia objetivo',
    'form.time5K': 'Marca actual 5K',
    'form.time10K': 'Marca actual 10K',
    'form.timePlaceholder': 'mm:ss',
    'form.timeHint':
      'Introduce al menos una marca (5K o 10K). Estimaremos la otra automáticamente.',
    'form.trainingDays': 'Días de entrenamiento',
    'form.trainingDaysHint': 'Recomendamos 5-6 días para resultados óptimos',
    'form.daysPerWeek': 'días/semana',
    'form.unit': 'Unidad de ritmo',
    'unit.km': 'km',
    'unit.mile': 'mi',
    'form.previewThreshold': 'Sub-Umbral',
    'form.previewEasy': 'Fácil',
    'form.submit': 'Generar plan',
    'form.validation.required': 'Introduce al menos una marca',
    'form.validation.format': 'Formato inválido (usa mm:ss)',

    // Distances
    'distance.5K': '5K',
    'distance.10K': '10K',
    'distance.21K': 'Media Maratón',
    'distance.42K': 'Maratón',

    // Session types
    'session.easy': 'Fácil',
    'session.threshold': 'Sub-Umbral',
    'session.long': 'Tirada Larga',
    'session.test': 'Test',
    'session.rest': 'Descanso',
    'session.race': 'Carrera',

    // Paces
    'pace.threshold': 'Sub-Umbral',
    'pace.easy': 'Fácil',
    'pace.unit': 'min/km',
    'pace.intervals.short': "Sub-T Cortos (3-4')",
    'pace.intervals.medium': "Sub-T Medios (6-8')",
    'pace.intervals.long': "Sub-T Largos (10-12')",

    // Plan
    'plan.title': 'Tu Plan de Entrenamiento',
    'plan.week': 'Semana',
    'plan.block': 'Bloque',
    'plan.testWeek': 'Semana de Test',
    'plan.paces': 'Tus Ritmos',
    'plan.intervals': 'Intervalos NS',
    'plan.addRace': 'Añadir carrera',
    'plan.recalculate': 'Recalcular',

    // HR calibration, NSM rules & jargon tooltips
    'hr.groupLabel': 'Métrica de frecuencia cardíaca',
    'hr.maxHr': 'FC máx',
    'hr.lthr': 'LTHR',
    'hr.inputLabel': 'Frecuencia cardíaca en bpm',
    'hr.clear': 'Limpiar',
    'hr.rangeHint': 'Introduce 100–230 bpm',
    'hr.hrMaxShort': 'FC máx',
    'hr.lthrShort': 'LTHR',
    'rules.title': 'Reglas Norwegian Singles',
    'rules.recovery': '60 s de recuperación de pie o caminando',
    'rules.qualityShare': '20–25% de volumen semanal de calidad',
    'rules.easyCap': 'Rodajes fáciles <=70% FC máx',
    'rules.easyCapLthr': 'Rodajes fáciles <=80% LTHR',
    'rules.weeklyMixPrefix': '2–3 sesiones',
    'rules.weeklyMixTerm': 'Sub-T',
    'rules.weeklyMixSuffix': '+ 1 tirada larga',
    'tooltip.wucd.label': 'Detalles de calentamiento y vuelta a la calma',
    'tooltip.wucd.body':
      'Calentamiento y vuelta a la calma incluidos: 10 min suaves antes de las series y 10 min suaves después.',
    'tooltip.subt.label': 'Detalles de Sub-Umbral (Sub-T)',
    'tooltip.subt.body':
      'Sub-Umbral (Sub-T): intervalos controlados justo por debajo del umbral de lactato para terminar con margen y recuperar rápido.',
    'tooltip.mp.label': 'Detalles de Ritmo Maratón (MP)',
    'tooltip.mp.body':
      'Ritmo Maratón (MP): tu ritmo estimado de maratón, usado en sesiones controladas de taper y recuperación.',
    'tooltip.reverseTaper.label': 'Detalles del taper inverso',
    'tooltip.reverseTaper.body':
      'Taper inverso (reverse taper): vuelta gradual al volumen y la intensidad normales tras una carrera para recuperar sin perder forma.',

    // Tapering
    'taper.tab': 'Tapering',
    'taper.title.10k': 'Taper 10K (semana de carrera)',
    'taper.title.recovery10k': 'Recuperación post 10K',
    'taper.title.half': 'Taper Media Maratón (semana de carrera)',
    'taper.title.recoveryHalf': 'Recuperación post Media Maratón',
    'taper.desc.easy_normal': 'Rodaje fácil normal',
    'taper.desc.subt_normal': 'Entrenamiento sub-umbral normal',
    'taper.desc.10k_taper_thursday':
      '6–8 × 3 min @ ~ritmo HM, últimas 2 repeticiones a ritmo objetivo 10K',
    'taper.desc.easy_shorter_30': 'Muy fácil, 30% más corto de lo normal',
    'taper.desc.easy_shorter_40': 'Muy fácil, 40% más corto de lo normal',
    'taper.desc.race': 'Carrera',
    'taper.desc.easy_shorter_20_25': 'Fácil, 20–25% más corto de lo normal',
    'taper.desc.3x10_mp_reduced': '3 × 10 min @ MP (intensidad reducida)',
    'taper.desc.scheduled_normal_workout': 'Entrenamiento normal programado',
    'taper.desc.normal_long_run': 'Tirada larga normal',
    'taper.desc.half_taper_thursday':
      '6–8 × 3 min @ MP, últimas 2 repeticiones a ritmo objetivo HM',
    'taper.desc.easy_shorter_50': 'Muy fácil, 50% más corto de lo normal',
    'taper.desc.easy_shorter_30_40': 'Muy fácil, 30–40% más corto de lo normal',
    'taper.desc.easy_or_shorter_30': 'Fácil o 30% más corto de lo normal',
    'taper.desc.3x6_mp_reduced': '3 × 6 min @ MP (intensidad reducida)',
    'taper.desc.long_run_or_15_shorter':
      'Tirada larga (o 15% más corta si hay fatiga)',

    // Days
    'day.monday': 'Lunes',
    'day.tuesday': 'Martes',
    'day.wednesday': 'Miércoles',
    'day.thursday': 'Jueves',
    'day.friday': 'Viernes',
    'day.saturday': 'Sábado',
    'day.sunday': 'Domingo',
    'day.mon': 'Lun',
    'day.tue': 'Mar',
    'day.wed': 'Mié',
    'day.thu': 'Jue',
    'day.fri': 'Vie',
    'day.sat': 'Sáb',
    'day.sun': 'Dom',

    // Races
    'race.title': 'Carreras',
    'race.add': 'Añadir carrera',
    'race.name': 'Nombre',
    'race.date': 'Fecha',
    'race.type': 'Tipo',
    'race.typeA': 'Carrera A (prioritaria)',
    'race.typeB': 'Carrera B (secundaria)',
    'race.remove': 'Eliminar',

    // Intervals table
    'intervals.type': 'Tipo',
    'intervals.structure': 'Estructura',
    'intervals.pace': 'Ritmo objetivo',
    'intervals.recovery': 'Recuperación',
    'intervals.byTime': 'Por tiempo',
    'intervals.byDistance': 'Por distancia',

    // Methodology
    'method.title': 'El Método Norwegian Singles',
    'method.principle1.title': 'Margen Sub-Umbral',
    'method.principle1.desc':
      'Corre las sesiones clave por debajo del umbral. Manténlas cerca del 20-25% del volumen semanal.',
    'method.principle2.title': 'Nunca al fallo',
    'method.principle2.desc':
      'Usa ritmos que puedas repetir semana tras semana. Termina con margen.',
    'method.principle3.title': 'Descansos cortos',
    'method.principle3.desc':
      'Recupera unos 60 segundos para mantener la sesión continua.',
    'method.principle4.title': 'Semanas Repetibles',
    'method.principle4.desc':
      'Consistencia sobre variedad. Repite la misma estructura semanal y deja que el ritmo progrese con tu VDOT.',

    // Books / affiliate
    'books.title': 'Libros recomendados',
    'books.subtitle':
      'Profundiza en el método con estas lecturas de referencia.',
    'books.cta': 'Ver en Amazon',
    'books.affiliate': 'Enlaces de afiliado',

    // Footer
    'footer.toolsGuides': 'Herramientas y guías',
    'footer.allGuides': 'Todas las guías y calculadoras',
    'footer.credit': 'Basado en el método de entrenamiento Norwegian Singles',
    'footer.rights': 'Todos los derechos reservados.',
    'footer.disclaimer':
      'Herramienta no oficial. No tiene relación con los autores, entrenadores o marcas mencionadas. Consulta con un profesional antes de iniciar un plan.',
    'footer.dev': 'Desarrollado por',
    'footer.support': 'Apoyar el proyecto',
    'footer.supportTagline':
      'Ayuda a financiar futuras funciones como envío al reloj, impresión de calendarios y más.',
    'support.floatingMessage':
      '¿Te gusta el planificador gratuito? Ayuda a impulsar las próximas funciones con un café',
    'support.floatingButton': 'Invítame a un café',
    'support.floatingAria':
      '¿Te gusta el planificador gratuito? Ayuda a impulsar las próximas funciones con un café',

    // SEO
    'seo.title': 'Calculadora Norwegian Singles, ritmos y planes NSA/NSM',
    'seo.description':
      'Calcula ritmos sub-umbral, semanas NSA/NSM de 4.5-9 h y preparación de maratón desde una marca reciente. Herramienta independiente Norwegian Singles.',

    // SEO Content Section
    'seo.content.h2': '¿Qué es el Norwegian Singles Method?',
    'seo.content.intro':
      'El <strong>Norwegian Singles Approach (NSA)</strong>, también conocido como <strong>Norwegian Singles Method (NSM)</strong>, aplica principios de entrenamiento sub-umbral de estilo noruego en <strong>sesiones únicas</strong> accesibles para corredores de todos los niveles.',
    'seo.content.doubleThreshold.title':
      'Del doble umbral al Norwegian Singles',
    'seo.content.doubleThreshold.text':
      'El <strong>Método Noruego</strong> original usa dos sesiones de umbral al día, una por la mañana y otra por la tarde. La mayoría de corredores no puede sostener ese volumen. NSM conserva tres piezas: intensidad sub-umbral, recuperaciones cortas y una semana estable.',
    'seo.content.howItWorks.title': 'Cómo funciona el método',
    'seo.content.howItWorks.text':
      'Cada semana sigue la misma estructura repetible: <strong>tres sesiones sub-umbral</strong> (martes, jueves, sábado) más rodajes fáciles el resto de días. Las sesiones sub-umbral usan tres longitudes de intervalo diferentes:',
    'seo.content.howItWorks.rep3':
      '<strong>Repeticiones de 3 minutos</strong>: ritmo cercano a 15K, con 60 segundos de recuperación',
    'seo.content.howItWorks.rep6':
      '<strong>Repeticiones de 6 minutos</strong>: ritmo cercano a 30K, con 60-90s de recuperación',
    'seo.content.howItWorks.rep10':
      '<strong>Repeticiones de 10 minutos</strong>: cerca del ritmo de maratón, con 90-120s de recuperación',
    'seo.content.howItWorks.paces':
      'La calculadora usa tu <strong>marca actual de 5K o 10K</strong> para dar objetivos de entrenamiento. Corres por debajo del umbral de lactato y terminas con margen.',
    'seo.content.weeklyPlans.title': 'Planes semanales: 4.5 a 9 horas',
    'seo.content.weeklyPlans.text':
      'NSM ofrece planes estructurados de <strong>4.5 a 9 horas semanales</strong>, escalando el número de repeticiones y la duración de los rodajes fáciles conforme crece tu condición física. Progresar significa pasar al siguiente nivel de horas cuando el plan actual se sienta cómodo durante varias semanas consecutivas.',
    'seo.content.marathon.title': 'Preparación Maratón: programa de 15 semanas',
    'seo.content.marathon.text':
      'Para corredores que se preparan para un maratón, esta app genera una <strong>preparación de 15 semanas</strong> con tiradas largas progresivas, carreras de puesta a punto y <strong>sesiones específicas a ritmo maratón</strong> en las últimas semanas. Introduce la fecha de tu maratón y la app genera toda la cuenta atrás.',
    'seo.content.whoIsItFor.title': '¿Para quién es este método?',
    'seo.content.whoIsItFor.text':
      'NSM sirve para muchos niveles: desde 5K en 30 minutos hasta atletas sub-15. Las tablas cubren tiempos de 5K desde 15:00 hasta 30:00. Usa la misma estructura para preparar un 10K o un maratón.',

    // Misc
    loading: 'Cargando...',
    error: 'Error',
    save: 'Guardar',
    cancel: 'Cancelar',
    edit: 'Editar',
    delete: 'Eliminar',
  },
  en: {
    ...appUiEn,
    // Navigation
    'nav.home': 'Home',
    'nav.plan': 'My Plan',
    'nav.vdot': 'VDOT Calculator',
    'nav.guides': 'Guides',
    'nav.main': 'Main navigation',
    'nav.method': 'The Method',

    // Hero
    'hero.title': 'Norwegian Singles',
    'hero.titleAccent': 'NSA / NSM Calculator',
    'hero.subtitle':
      'Enter any race to get NSA / NSM sub-threshold paces, your Jack Daniels VDOT score and training zones, and a 15-week marathon build.',
    'hero.cta': 'Create my plan',
    'hero.features': 'Calculator features',

    // Form
    'form.title': 'Configure your training',
    'form.targetDistance': 'Target distance',
    'form.time5K': 'Current 5K time',
    'form.time10K': 'Current 10K time',
    'form.timePlaceholder': 'mm:ss',
    'form.timeHint':
      "Enter at least one time (5K or 10K). We'll estimate the other automatically.",
    'form.trainingDays': 'Training days',
    'form.trainingDaysHint': 'We recommend 5-6 days for optimal results',
    'form.daysPerWeek': 'days/week',
    'form.unit': 'Pace unit',
    'unit.km': 'km',
    'unit.mile': 'mi',
    'form.previewThreshold': 'Sub-Threshold',
    'form.previewEasy': 'Easy',
    'form.submit': 'Generate plan',
    'form.validation.required': 'Enter at least one time',
    'form.validation.format': 'Invalid format (use mm:ss)',

    // Distances
    'distance.5K': '5K',
    'distance.10K': '10K',
    'distance.21K': 'Half Marathon',
    'distance.42K': 'Marathon',

    // Session types
    'session.easy': 'Easy',
    'session.threshold': 'Sub-Threshold',
    'session.long': 'Long Run',
    'session.test': 'Test',
    'session.rest': 'Rest',
    'session.race': 'Race',

    // Paces
    'pace.threshold': 'Sub-Threshold',
    'pace.easy': 'Easy',
    'pace.unit': 'min/km',
    'pace.intervals.short': "Sub-T Short (3-4')",
    'pace.intervals.medium': "Sub-T Medium (6-8')",
    'pace.intervals.long': "Sub-T Long (10-12')",

    // Plan
    'plan.title': 'Your Training Plan',
    'plan.week': 'Week',
    'plan.block': 'Block',
    'plan.testWeek': 'Test Week',
    'plan.paces': 'Your Paces',
    'plan.intervals': 'NS Intervals',
    'plan.addRace': 'Add race',
    'plan.recalculate': 'Recalculate',

    // HR calibration, NSM rules & jargon tooltips
    'hr.groupLabel': 'Heart rate metric',
    'hr.maxHr': 'Max HR',
    'hr.lthr': 'LTHR',
    'hr.inputLabel': 'Heart rate in bpm',
    'hr.clear': 'Clear',
    'hr.rangeHint': 'Enter 100–230 bpm',
    'hr.hrMaxShort': 'HRmax',
    'hr.lthrShort': 'LTHR',
    'rules.title': 'Norwegian Singles Rules',
    'rules.recovery': '60s standing or walking recovery',
    'rules.qualityShare': '20–25% weekly quality volume',
    'rules.easyCap': 'Easy runs <=70% HRmax',
    'rules.easyCapLthr': 'Easy runs <=80% LTHR',
    'rules.weeklyMixPrefix': '2–3',
    'rules.weeklyMixTerm': 'Sub-T',
    'rules.weeklyMixSuffix': 'sessions + 1 long run',
    'tooltip.wucd.label': 'Warm-up and cool-down details',
    'tooltip.wucd.body':
      'Warm-up and cool-down included: 10 min easy before reps and 10 min easy after.',
    'tooltip.subt.label': 'Sub-Threshold (Sub-T) details',
    'tooltip.subt.body':
      'Sub-Threshold (Sub-T): controlled intervals just below lactate threshold so you finish with energy left and recover quickly.',
    'tooltip.mp.label': 'Marathon Pace (MP) details',
    'tooltip.mp.body':
      'Marathon Pace (MP): your estimated marathon race pace, used for controlled taper and recovery sessions.',
    'tooltip.reverseTaper.label': 'Reverse taper details',
    'tooltip.reverseTaper.body':
      'Reverse taper: a gradual return to normal volume and intensity after a race so your legs recover without losing fitness.',

    // Tapering
    'taper.tab': 'Tapering',
    'taper.title.10k': 'Taper into 10K (race week)',
    'taper.title.recovery10k': 'Recovery after 10K',
    'taper.title.half': 'Taper into Half Marathon (race week)',
    'taper.title.recoveryHalf': 'Recovery after Half Marathon',
    'taper.desc.easy_normal': 'Easy as per normal week',
    'taper.desc.subt_normal': 'Normal sub-T workout',
    'taper.desc.10k_taper_thursday':
      '6–8 × 3 min @ ~HM pace, last 2 reps at goal 10K pace',
    'taper.desc.easy_shorter_30': 'Very easy, 30% shorter than normal',
    'taper.desc.easy_shorter_40': 'Very easy, 40% shorter than normal',
    'taper.desc.race': 'Race',
    'taper.desc.easy_shorter_20_25': 'Easy, 20–25% shorter than normal',
    'taper.desc.3x10_mp_reduced': '3 × 10 min @ MP (reduced intensity)',
    'taper.desc.scheduled_normal_workout': 'Scheduled normal workout',
    'taper.desc.normal_long_run': 'Normal long run',
    'taper.desc.half_taper_thursday':
      '6–8 × 3 min @ MP, last 2 reps at goal HM pace',
    'taper.desc.easy_shorter_50': 'Very easy, 50% shorter than normal',
    'taper.desc.easy_shorter_30_40': 'Very easy, 30–40% shorter than normal',
    'taper.desc.easy_or_shorter_30': 'Easy or 30% shorter than normal',
    'taper.desc.3x6_mp_reduced': '3 × 6 min @ MP (reduced intensity)',
    'taper.desc.long_run_or_15_shorter':
      'Long run (or 15% shorter if fatigued)',

    // Days
    'day.monday': 'Monday',
    'day.tuesday': 'Tuesday',
    'day.wednesday': 'Wednesday',
    'day.thursday': 'Thursday',
    'day.friday': 'Friday',
    'day.saturday': 'Saturday',
    'day.sunday': 'Sunday',
    'day.mon': 'Mon',
    'day.tue': 'Tue',
    'day.wed': 'Wed',
    'day.thu': 'Thu',
    'day.fri': 'Fri',
    'day.sat': 'Sat',
    'day.sun': 'Sun',

    // Races
    'race.title': 'Races',
    'race.add': 'Add race',
    'race.name': 'Name',
    'race.date': 'Date',
    'race.type': 'Type',
    'race.typeA': 'Race A (priority)',
    'race.typeB': 'Race B (secondary)',
    'race.remove': 'Remove',

    // Intervals table
    'intervals.type': 'Type',
    'intervals.structure': 'Structure',
    'intervals.pace': 'Target pace',
    'intervals.recovery': 'Recovery',
    'intervals.byTime': 'By time',
    'intervals.byDistance': 'By distance',

    // Methodology
    'method.title': 'The Norwegian Singles Method',
    'method.principle1.title': 'The Sub-T Margin',
    'method.principle1.desc':
      'Run key sessions below threshold. Keep them near 20-25% of weekly volume.',
    'method.principle2.title': 'Never to failure',
    'method.principle2.desc':
      'Use paces you can repeat week after week. Finish with room left.',
    'method.principle3.title': 'Short recoveries',
    'method.principle3.desc':
      'Recover around 60 seconds so the workout keeps moving.',
    'method.principle4.title': 'Repeatable Weeks',
    'method.principle4.desc':
      'Consistency over variety. Repeat a solid weekly structure and let your paces progress as your VDOT improves.',

    // Books / affiliate
    'books.title': 'Recommended books',
    'books.subtitle': 'Reference books for the method.',
    'books.cta': 'View on Amazon',
    'books.affiliate': 'Affiliate links',

    // Footer
    'footer.toolsGuides': 'Tools & Guides',
    'footer.allGuides': 'All guides & calculators',
    'footer.credit': 'Based on the Norwegian Singles training method',
    'footer.rights': 'All rights reserved.',
    'footer.disclaimer':
      'Unofficial planning tool. It has no relationship with the authors, coaches, or brands mentioned. Consult a professional before starting a plan.',
    'footer.dev': 'Built by',
    'footer.support': 'Support the project',
    'footer.supportTagline':
      'Help fund future features like sending to watch, calendar print, and more.',
    'support.floatingMessage':
      'Enjoying the free training planner? Fuel the next features with a coffee',
    'support.floatingButton': 'Buy me a coffee',
    'support.floatingAria':
      'Enjoying the free training planner? Fuel the next features with a coffee',

    // SEO
    'seo.title': 'Norwegian Singles Calculator & App: NSA / NSM Paces & Plans',
    'seo.description':
      'Free Norwegian Singles calculator and app for NSA / NSM runners. Calculate sub-threshold paces from your 5K or 10K, build 4.5-9h weekly plans, and a 15-week marathon plan.',

    // SEO Content Section
    'seo.content.h2': 'What is the Norwegian Singles Method?',
    'seo.content.intro':
      'The <strong>Norwegian Singles Approach (NSA)</strong>, also known as the <strong>Norwegian Singles Method (NSM)</strong>, applies Norwegian-style sub-threshold training principles in <strong>single daily sessions</strong> accessible to everyday runners.',
    'seo.content.doubleThreshold.title':
      'From Double Threshold to Norwegian Singles',
    'seo.content.doubleThreshold.text':
      'The original <strong>Norwegian Method</strong> uses two threshold sessions per day, one in the morning and one in the evening. Most runners cannot hold that volume. NSM keeps three pieces: sub-threshold intensity, short recoveries, and a stable week.',
    'seo.content.howItWorks.title': 'How the Method Works',
    'seo.content.howItWorks.text':
      'Every week follows the same repeatable structure: <strong>three sub-threshold workouts</strong> (Tuesday, Thursday, Saturday) plus easy runs on the other days. The sub-threshold sessions use three different interval lengths:',
    'seo.content.howItWorks.rep3':
      '<strong>3-minute reps</strong>: near 15K effort, with 60-second recovery',
    'seo.content.howItWorks.rep6':
      '<strong>6-minute reps</strong>: near 30K effort, with 60-90s recovery',
    'seo.content.howItWorks.rep10':
      '<strong>10-minute reps</strong>: close to marathon effort, with 90-120s recovery',
    'seo.content.howItWorks.paces':
      'The calculator uses your current <strong>5K or 10K race time</strong> to set workout targets. You run below lactate threshold and finish with room left.',
    'seo.content.weeklyPlans.title': 'Weekly Plans: 4.5 to 9 Hours',
    'seo.content.weeklyPlans.text':
      'NSM provides plans from <strong>4.5 to 9 hours per week</strong>. As fitness grows, the plan adds reps and easy-run time. Move to the next tier after several comfortable weeks.',
    'seo.content.marathon.title': 'Marathon Build: 15-Week Program',
    'seo.content.marathon.text':
      'For runners targeting a marathon, this app generates a <strong>15-week marathon build</strong> with progressive long runs, tune-up races, and <strong>marathon-pace specific sessions</strong> in the final weeks. Enter your marathon date and the app generates the entire countdown.',
    'seo.content.whoIsItFor.title': 'Who Is This For?',
    'seo.content.whoIsItFor.text':
      'NSM works for many levels: from a 30-minute 5K to sub-15 athletes. The tables cover 5K times from 15:00 to 30:00. Use the same structure for a first 10K or a marathon PB.',

    // Misc
    loading: 'Loading...',
    error: 'Error',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
  },
  it: {
    ...appUiIt,
    // Navigation
    'nav.home': 'Home',
    'nav.plan': 'Il mio piano',
    'nav.vdot': 'Calcolatore VDOT',
    'nav.guides': 'Guide',
    'nav.main': 'Navigazione principale',
    'nav.method': 'Il metodo',

    // Hero
    'hero.title': 'Norwegian Singles',
    'hero.titleAccent': 'Calcolatore NSA / NSM',
    'hero.subtitle':
      'Inserisci un risultato di gara per ottenere i ritmi sotto soglia NSA / NSM, il tuo VDOT di Jack Daniels con le zone di allenamento e un programma di preparazione alla maratona di 15 settimane.',
    'hero.cta': 'Crea il mio piano',
    'hero.features': 'Funzioni del calcolatore',

    // Form
    'form.title': 'Configura il tuo allenamento',
    'form.targetDistance': 'Distanza obiettivo',
    'form.time5K': 'Tempo attuale sui 5 km',
    'form.time10K': 'Tempo attuale sui 10 km',
    'form.timePlaceholder': 'mm:ss',
    'form.timeHint':
      'Inserisci almeno un tempo sui 5 o 10 km. Stimeremo automaticamente l’altro.',
    'form.trainingDays': 'Giorni di allenamento',
    'form.trainingDaysHint':
      'Consigliamo 5–6 giorni per ottenere i migliori risultati',
    'form.daysPerWeek': 'giorni/settimana',
    'form.unit': 'Unità del ritmo',
    'unit.km': 'km',
    'unit.mile': 'mi',
    'form.previewThreshold': 'Sotto soglia',
    'form.previewEasy': 'Lento',
    'form.submit': 'Genera il piano',
    'form.validation.required': 'Inserisci almeno un tempo',
    'form.validation.format': 'Formato non valido (usa mm:ss)',

    // Distances
    'distance.5K': '5K',
    'distance.10K': '10K',
    'distance.21K': 'Mezza maratona',
    'distance.42K': 'Maratona',

    // Session types
    'session.easy': 'Lento',
    'session.threshold': 'Sotto soglia',
    'session.long': 'Lungo',
    'session.test': 'Test',
    'session.rest': 'Riposo',
    'session.race': 'Gara',

    // Paces
    'pace.threshold': 'Sotto soglia',
    'pace.easy': 'Lento',
    'pace.unit': 'min/km',
    'pace.intervals.short': 'Sotto soglia brevi (3–4′)',
    'pace.intervals.medium': 'Sotto soglia medi (6–8′)',
    'pace.intervals.long': 'Sotto soglia lunghi (10–12′)',

    // Plan
    'plan.title': 'Il tuo piano di allenamento',
    'plan.week': 'Settimana',
    'plan.block': 'Blocco',
    'plan.testWeek': 'Settimana di test',
    'plan.paces': 'I tuoi ritmi',
    'plan.intervals': 'Ripetute NS',
    'plan.addRace': 'Aggiungi una gara',
    'plan.recalculate': 'Ricalcola',

    // HR calibration, NSM rules & jargon tooltips
    'hr.groupLabel': 'Metrica frequenza cardiaca',
    'hr.maxHr': 'FC max',
    'hr.lthr': 'LTHR',
    'hr.inputLabel': 'Frequenza cardiaca in bpm',
    'hr.clear': 'Cancella',
    'hr.rangeHint': 'Inserisci 100–230 bpm',
    'hr.hrMaxShort': 'FC max',
    'hr.lthrShort': 'LTHR',
    'rules.title': 'Regole Norwegian Singles',
    'rules.recovery': '60 s di recupero da fermo o camminando',
    'rules.qualityShare': '20–25% di volume settimanale di qualità',
    'rules.easyCap': 'Corse lente <=70% FC max',
    'rules.easyCapLthr': 'Corse lente <=80% LTHR',
    'rules.weeklyMixPrefix': '2–3 sedute',
    'rules.weeklyMixTerm': 'Sub-T',
    'rules.weeklyMixSuffix': '+ 1 lungo',
    'tooltip.wucd.label': 'Dettagli su riscaldamento e defaticamento',
    'tooltip.wucd.body':
      'Riscaldamento e defaticamento inclusi: 10 min lenti prima delle ripetute e 10 min lenti dopo.',
    'tooltip.subt.label': 'Dettagli su sotto soglia (Sub-T)',
    'tooltip.subt.body':
      'Sotto soglia (Sub-T): ripetute controllate appena sotto la soglia del lattato per finire con margine e recuperare in fretta.',
    'tooltip.mp.label': 'Dettagli su ritmo maratona (MP)',
    'tooltip.mp.body':
      'Ritmo maratona (MP): il tuo ritmo maratona stimato, usato nelle sedute controllate di scarico e recupero.',
    'tooltip.reverseTaper.label': 'Dettagli sul reverse taper',
    'tooltip.reverseTaper.body':
      'Reverse taper: ritorno graduale al volume e all’intensità abituali dopo una gara per recuperare senza perdere condizione.',

    // Tapering
    'taper.tab': 'Scarico pre-gara',
    'taper.title.10k': 'Scarico per i 10 km (settimana di gara)',
    'taper.title.recovery10k': 'Recupero dopo i 10 km',
    'taper.title.half': 'Scarico per la mezza maratona (settimana di gara)',
    'taper.title.recoveryHalf': 'Recupero dopo la mezza maratona',
    'taper.desc.easy_normal': 'Corsa lenta come in una settimana normale',
    'taper.desc.subt_normal': 'Normale allenamento sotto soglia',
    'taper.desc.10k_taper_thursday':
      '6–8 × 3 min a circa il ritmo della mezza, ultime 2 ripetute al ritmo obiettivo sui 10 km',
    'taper.desc.easy_shorter_30':
      'Molto lento, durata ridotta del 30% rispetto al solito',
    'taper.desc.easy_shorter_40':
      'Molto lento, durata ridotta del 40% rispetto al solito',
    'taper.desc.race': 'Gara',
    'taper.desc.easy_shorter_20_25':
      'Lento, durata ridotta del 20–25% rispetto al solito',
    'taper.desc.3x10_mp_reduced': '3 × 10 min @ MP (intensità ridotta)',
    'taper.desc.scheduled_normal_workout': 'Normale allenamento in programma',
    'taper.desc.normal_long_run': 'Lungo abituale',
    'taper.desc.half_taper_thursday':
      '6–8 × 3 min @ MP, ultime 2 ripetute al ritmo obiettivo della mezza',
    'taper.desc.easy_shorter_50':
      'Molto lento, durata ridotta del 50% rispetto al solito',
    'taper.desc.easy_shorter_30_40':
      'Molto lento, durata ridotta del 30–40% rispetto al solito',
    'taper.desc.easy_or_shorter_30':
      'Lento, eventualmente riducendo la durata del 30%',
    'taper.desc.3x6_mp_reduced': '3 × 6 min @ MP (intensità ridotta)',
    'taper.desc.long_run_or_15_shorter':
      'Lungo (o durata ridotta del 15% se sei affaticato)',

    // Days
    'day.monday': 'Lunedì',
    'day.tuesday': 'Martedì',
    'day.wednesday': 'Mercoledì',
    'day.thursday': 'Giovedì',
    'day.friday': 'Venerdì',
    'day.saturday': 'Sabato',
    'day.sunday': 'Domenica',
    'day.mon': 'Lun',
    'day.tue': 'Mar',
    'day.wed': 'Mer',
    'day.thu': 'Gio',
    'day.fri': 'Ven',
    'day.sat': 'Sab',
    'day.sun': 'Dom',

    // Races
    'race.title': 'Gare',
    'race.add': 'Aggiungi una gara',
    'race.name': 'Nome',
    'race.date': 'Data',
    'race.type': 'Tipo',
    'race.typeA': 'Gara A (prioritaria)',
    'race.typeB': 'Gara B (secondaria)',
    'race.remove': 'Rimuovi',

    // Intervals table
    'intervals.type': 'Tipo',
    'intervals.structure': 'Struttura',
    'intervals.pace': 'Ritmo obiettivo',
    'intervals.recovery': 'Recupero',
    'intervals.byTime': 'Per tempo',
    'intervals.byDistance': 'Per distanza',

    // Methodology
    'method.title': 'Il Norwegian Singles Method',
    'method.principle1.title': 'Il margine sotto soglia',
    'method.principle1.desc':
      'Corri le sedute principali sotto soglia. Mantienile intorno al 20–25% del volume settimanale.',
    'method.principle2.title': 'Mai fino all’esaurimento',
    'method.principle2.desc':
      'Usa ritmi che puoi ripetere settimana dopo settimana. Finisci con un margine di energie.',
    'method.principle3.title': 'Recuperi brevi',
    'method.principle3.desc':
      'Recupera per circa 60 secondi, mantenendo la continuità della seduta.',
    'method.principle4.title': 'Settimane ripetibili',
    'method.principle4.desc':
      'Privilegia la costanza rispetto alla varietà. Ripeti una struttura settimanale solida e lascia che i ritmi progrediscano con il tuo VDOT.',

    // Books / affiliate
    'books.title': 'Libri consigliati',
    'books.subtitle': 'Letture di riferimento per il metodo.',
    'books.cta': 'Vedi su Amazon',
    'books.affiliate': 'Link di affiliazione',

    // Footer
    'footer.toolsGuides': 'Strumenti e guide',
    'footer.allGuides': 'Tutte le guide e i calcolatori',
    'footer.credit': 'Basato sul metodo di allenamento Norwegian Singles',
    'footer.rights': 'Tutti i diritti riservati.',
    'footer.disclaimer':
      'Strumento di pianificazione non ufficiale, senza legami con gli autori, gli allenatori o i marchi citati. Consulta un professionista prima di iniziare un piano.',
    'footer.dev': 'Sviluppato da',
    'footer.support': 'Sostieni il progetto',
    'footer.supportTagline':
      'Aiuta a finanziare nuove funzioni, come l’invio all’orologio e la stampa del calendario.',
    'support.floatingMessage':
      'Ti piace il pianificatore gratuito? Sostieni le prossime funzioni con un caffè',
    'support.floatingButton': 'Offrimi un caffè',
    'support.floatingAria':
      'Ti piace il pianificatore gratuito? Sostieni le prossime funzioni con un caffè',

    // SEO
    'seo.title': 'Calcolatore Norwegian Singles: ritmi e piani NSA / NSM',
    'seo.description':
      'Calcolatore Norwegian Singles gratuito: ritmi sotto soglia da un risultato sui 5 o 10 km, piani da 4,5 a 9 ore settimanali e preparazione alla maratona di 15 settimane.',

    // SEO Content Section
    'seo.content.h2': 'Cos’è il Norwegian Singles Method?',
    'seo.content.intro':
      'Il <strong>Norwegian Singles Approach (NSA)</strong>, noto anche come <strong>Norwegian Singles Method (NSM)</strong>, applica i principi norvegesi dell’allenamento sotto soglia a <strong>una sola seduta al giorno</strong>, rendendoli accessibili ai corridori amatoriali.',
    'seo.content.doubleThreshold.title':
      'Dalla doppia soglia al Norwegian Singles',
    'seo.content.doubleThreshold.text':
      'Il <strong>metodo norvegese</strong> originale prevede due sedute di soglia al giorno, una al mattino e una alla sera. La maggior parte dei corridori non può sostenere quel volume. Il NSM conserva tre elementi: intensità sotto soglia, recuperi brevi e una settimana stabile.',
    'seo.content.howItWorks.title': 'Come funziona il metodo',
    'seo.content.howItWorks.text':
      'Ogni settimana segue la stessa struttura ripetibile: <strong>tre sedute sotto soglia</strong> (martedì, giovedì e sabato) e corse lente negli altri giorni. Le sedute sotto soglia prevedono tre diverse durate delle ripetute:',
    'seo.content.howItWorks.rep3':
      '<strong>Ripetute di 3 minuti</strong>: impegno vicino a quello di una gara di 15 km, con 60 secondi di recupero',
    'seo.content.howItWorks.rep6':
      '<strong>Ripetute di 6 minuti</strong>: impegno vicino a quello di una gara di 30 km, con 60–90 secondi di recupero',
    'seo.content.howItWorks.rep10':
      '<strong>Ripetute di 10 minuti</strong>: impegno vicino a quello della maratona, con 90–120 secondi di recupero',
    'seo.content.howItWorks.paces':
      'Il calcolatore usa il tuo <strong>tempo attuale sui 5 o 10 km</strong> per definire gli obiettivi delle sedute. Corri sotto la soglia del lattato e finisci con un margine di energie.',
    'seo.content.weeklyPlans.title': 'Piani settimanali: da 4,5 a 9 ore',
    'seo.content.weeklyPlans.text':
      'Il NSM propone piani da <strong>4,5 a 9 ore settimanali</strong>. Con il miglioramento della forma aumentano le ripetute e i minuti di corsa lenta. Passa al livello successivo dopo diverse settimane affrontate senza difficoltà.',
    'seo.content.marathon.title':
      'Preparazione alla maratona: programma di 15 settimane',
    'seo.content.marathon.text':
      'Per chi prepara una maratona, questa app genera un <strong>programma di 15 settimane</strong> con lunghi progressivi, gare di preparazione e <strong>sedute specifiche al ritmo maratona</strong> nelle ultime settimane. Inserisci la data della maratona per creare l’intero percorso fino alla gara.',
    'seo.content.whoIsItFor.title': 'A chi è rivolto?',
    'seo.content.whoIsItFor.text':
      'Il NSM si adatta a molti livelli, dai 5 km in 30 minuti agli atleti sotto i 15 minuti. Le tabelle coprono tempi sui 5 km da 15:00 a 30:00. Puoi usare la stessa struttura per i tuoi primi 10 km o per un personale in maratona.',

    // Misc
    loading: 'Caricamento…',
    error: 'Errore',
    save: 'Salva',
    cancel: 'Annulla',
    edit: 'Modifica',
    delete: 'Elimina',
  },
  'pt-BR': {
    ...appUiPtBr,
    // Navigation
    'nav.home': 'Início',
    'nav.plan': 'Meu plano',
    'nav.vdot': 'Calculadora VDOT',
    'nav.guides': 'Guias',
    'nav.main': 'Navegação principal',
    'nav.method': 'O método',

    // Hero
    'hero.title': 'Norwegian Singles',
    'hero.titleAccent': 'Calculadora NSA / NSM',
    'hero.subtitle':
      'Informe um resultado de prova para calcular os ritmos sub-limiar NSA / NSM, seu VDOT de Jack Daniels com as zonas de treino e uma preparação de 15 semanas para a maratona.',
    'hero.cta': 'Criar meu plano',
    'hero.features': 'Recursos da calculadora',

    // Form
    'form.title': 'Configure seu treino',
    'form.targetDistance': 'Distância-alvo',
    'form.time5K': 'Tempo atual nos 5 km',
    'form.time10K': 'Tempo atual nos 10 km',
    'form.timePlaceholder': 'mm:ss',
    'form.timeHint':
      'Informe pelo menos um tempo nos 5 ou 10 km. Estimaremos o outro automaticamente.',
    'form.trainingDays': 'Dias de treino',
    'form.trainingDaysHint':
      'Recomendamos 5–6 dias para obter os melhores resultados',
    'form.daysPerWeek': 'dias/semana',
    'form.unit': 'Unidade do ritmo',
    'unit.km': 'km',
    'unit.mile': 'mi',
    'form.previewThreshold': 'Sub-limiar',
    'form.previewEasy': 'Leve',
    'form.submit': 'Gerar plano',
    'form.validation.required': 'Informe pelo menos um tempo',
    'form.validation.format': 'Formato inválido (use mm:ss)',

    // Distances
    'distance.5K': '5K',
    'distance.10K': '10K',
    'distance.21K': 'Meia maratona',
    'distance.42K': 'Maratona',

    // Session types
    'session.easy': 'Leve',
    'session.threshold': 'Sub-limiar',
    'session.long': 'Longão',
    'session.test': 'Teste',
    'session.rest': 'Descanso',
    'session.race': 'Prova',

    // Paces
    'pace.threshold': 'Sub-limiar',
    'pace.easy': 'Leve',
    'pace.unit': 'min/km',
    'pace.intervals.short': 'Sub-limiar curtos (3–4′)',
    'pace.intervals.medium': 'Sub-limiar médios (6–8′)',
    'pace.intervals.long': 'Sub-limiar longos (10–12′)',

    // Plan
    'plan.title': 'Seu plano de treino',
    'plan.week': 'Semana',
    'plan.block': 'Bloco',
    'plan.testWeek': 'Semana de teste',
    'plan.paces': 'Seus ritmos',
    'plan.intervals': 'Intervalados NS',
    'plan.addRace': 'Adicionar prova',
    'plan.recalculate': 'Recalcular',

    // HR calibration, NSM rules & jargon tooltips
    'hr.groupLabel': 'Métrica de frequência cardíaca',
    'hr.maxHr': 'FC máx',
    'hr.lthr': 'LTHR',
    'hr.inputLabel': 'Frequência cardíaca em bpm',
    'hr.clear': 'Limpar',
    'hr.rangeHint': 'Informe 100–230 bpm',
    'hr.hrMaxShort': 'FC máx',
    'hr.lthrShort': 'LTHR',
    'rules.title': 'Regras Norwegian Singles',
    'rules.recovery': '60 s de recuperação parado ou caminhando',
    'rules.qualityShare': '20–25% do volume semanal de qualidade',
    'rules.easyCap': 'Rodagens leves <=70% FC máx',
    'rules.easyCapLthr': 'Rodagens leves <=80% LTHR',
    'rules.weeklyMixPrefix': '2–3 sessões',
    'rules.weeklyMixTerm': 'Sub-T',
    'rules.weeklyMixSuffix': '+ 1 longão',
    'tooltip.wucd.label': 'Detalhes de aquecimento e desaquecimento',
    'tooltip.wucd.body':
      'Aquecimento e desaquecimento incluídos: 10 min leves antes das repetições e 10 min leves depois.',
    'tooltip.subt.label': 'Detalhes de Sub-Limiar (Sub-T)',
    'tooltip.subt.body':
      'Sub-Limiar (Sub-T): intervalos controlados logo abaixo do limiar de lactato para terminar com reserva e recuperar rápido.',
    'tooltip.mp.label': 'Detalhes de Ritmo de Maratona (MP)',
    'tooltip.mp.body':
      'Ritmo de Maratona (MP): seu ritmo estimado de maratona, usado em sessões controladas de polimento e recuperação.',
    'tooltip.reverseTaper.label': 'Detalhes do polimento reverso',
    'tooltip.reverseTaper.body':
      'Polimento reverso (reverse taper): retorno gradual ao volume e à intensidade normais após uma prova para recuperar sem perder condicionamento.',

    // Tapering
    'taper.tab': 'Polimento',
    'taper.title.10k': 'Polimento para os 10 km (semana da prova)',
    'taper.title.recovery10k': 'Recuperação após os 10 km',
    'taper.title.half': 'Polimento para a meia maratona (semana da prova)',
    'taper.title.recoveryHalf': 'Recuperação após a meia maratona',
    'taper.desc.easy_normal': 'Rodagem leve como em uma semana normal',
    'taper.desc.subt_normal': 'Treino sub-limiar habitual',
    'taper.desc.10k_taper_thursday':
      '6–8 × 3 min em ritmo próximo ao de meia maratona, últimas 2 repetições no ritmo-alvo dos 10 km',
    'taper.desc.easy_shorter_30': 'Bem leve, duração 30% menor que a habitual',
    'taper.desc.easy_shorter_40': 'Bem leve, duração 40% menor que a habitual',
    'taper.desc.race': 'Prova',
    'taper.desc.easy_shorter_20_25':
      'Leve, duração 20–25% menor que a habitual',
    'taper.desc.3x10_mp_reduced': '3 × 10 min @ MP (intensidade reduzida)',
    'taper.desc.scheduled_normal_workout': 'Treino habitual programado',
    'taper.desc.normal_long_run': 'Longão habitual',
    'taper.desc.half_taper_thursday':
      '6–8 × 3 min @ MP, últimas 2 repetições no ritmo-alvo da meia maratona',
    'taper.desc.easy_shorter_50': 'Bem leve, duração 50% menor que a habitual',
    'taper.desc.easy_shorter_30_40':
      'Bem leve, duração 30–40% menor que a habitual',
    'taper.desc.easy_or_shorter_30':
      'Leve, com a opção de reduzir a duração em 30%',
    'taper.desc.3x6_mp_reduced': '3 × 6 min @ MP (intensidade reduzida)',
    'taper.desc.long_run_or_15_shorter':
      'Longão (ou duração 15% menor se houver fadiga)',

    // Days
    'day.monday': 'Segunda-feira',
    'day.tuesday': 'Terça-feira',
    'day.wednesday': 'Quarta-feira',
    'day.thursday': 'Quinta-feira',
    'day.friday': 'Sexta-feira',
    'day.saturday': 'Sábado',
    'day.sunday': 'Domingo',
    'day.mon': 'Seg',
    'day.tue': 'Ter',
    'day.wed': 'Qua',
    'day.thu': 'Qui',
    'day.fri': 'Sex',
    'day.sat': 'Sáb',
    'day.sun': 'Dom',

    // Races
    'race.title': 'Provas',
    'race.add': 'Adicionar prova',
    'race.name': 'Nome',
    'race.date': 'Data',
    'race.type': 'Tipo',
    'race.typeA': 'Prova A (prioritária)',
    'race.typeB': 'Prova B (secundária)',
    'race.remove': 'Remover',

    // Intervals table
    'intervals.type': 'Tipo',
    'intervals.structure': 'Estrutura',
    'intervals.pace': 'Ritmo-alvo',
    'intervals.recovery': 'Recuperação',
    'intervals.byTime': 'Por tempo',
    'intervals.byDistance': 'Por distância',

    // Methodology
    'method.title': 'O Norwegian Singles Method',
    'method.principle1.title': 'A margem abaixo do limiar',
    'method.principle1.desc':
      'Faça os treinos principais abaixo do limiar. Mantenha esse trabalho em cerca de 20–25% do volume semanal.',
    'method.principle2.title': 'Nunca até a exaustão',
    'method.principle2.desc':
      'Use ritmos que consiga repetir semana após semana. Termine com energia de sobra.',
    'method.principle3.title': 'Recuperações curtas',
    'method.principle3.desc':
      'Recupere por cerca de 60 segundos para manter a continuidade do treino.',
    'method.principle4.title': 'Semanas repetíveis',
    'method.principle4.desc':
      'Priorize a consistência. Repita uma estrutura semanal sólida e deixe os ritmos evoluírem à medida que seu VDOT melhora.',

    // Books / affiliate
    'books.title': 'Livros recomendados',
    'books.subtitle': 'Livros de referência sobre o método.',
    'books.cta': 'Ver na Amazon',
    'books.affiliate': 'Links de afiliado',

    // Footer
    'footer.toolsGuides': 'Ferramentas e guias',
    'footer.allGuides': 'Todos os guias e calculadoras',
    'footer.credit': 'Baseado no método de treino Norwegian Singles',
    'footer.rights': 'Todos os direitos reservados.',
    'footer.disclaimer':
      'Ferramenta de planejamento não oficial, sem vínculo com os autores, treinadores ou marcas mencionados. Consulte um profissional antes de iniciar um plano.',
    'footer.dev': 'Desenvolvido por',
    'footer.support': 'Apoie o projeto',
    'footer.supportTagline':
      'Ajude a financiar novos recursos, como envio para o relógio e impressão do calendário.',
    'support.floatingMessage':
      'Gostou do planejador gratuito? Apoie os próximos recursos com um café',
    'support.floatingButton': 'Me pague um café',
    'support.floatingAria':
      'Gostou do planejador gratuito? Apoie os próximos recursos com um café',

    // SEO
    'seo.title': 'Calculadora Norwegian Singles: ritmos e planos NSA / NSM',
    'seo.description':
      'Calculadora Norwegian Singles gratuita: ritmos sub-limiar a partir dos 5 ou 10 km, planos de 4,5 a 9 horas semanais e preparação de 15 semanas para maratona.',

    // SEO Content Section
    'seo.content.h2': 'O que é o Norwegian Singles Method?',
    'seo.content.intro':
      'O <strong>Norwegian Singles Approach (NSA)</strong>, também conhecido como <strong>Norwegian Singles Method (NSM)</strong>, aplica os princípios noruegueses de treino sub-limiar em <strong>uma única sessão por dia</strong>, tornando-os acessíveis a corredores amadores.',
    'seo.content.doubleThreshold.title':
      'Da dupla sessão de limiar ao Norwegian Singles',
    'seo.content.doubleThreshold.text':
      'O <strong>método norueguês</strong> original usa duas sessões de limiar por dia, uma pela manhã e outra à tarde. A maioria dos corredores não consegue sustentar esse volume. O NSM mantém três elementos: intensidade sub-limiar, recuperações curtas e uma semana estável.',
    'seo.content.howItWorks.title': 'Como o método funciona',
    'seo.content.howItWorks.text':
      'Cada semana segue a mesma estrutura repetível: <strong>três treinos sub-limiar</strong> (terça, quinta e sábado) e rodagens leves nos outros dias. As sessões sub-limiar usam três durações de repetição:',
    'seo.content.howItWorks.rep3':
      '<strong>Repetições de 3 minutos</strong>: esforço próximo ao de uma prova de 15 km, com 60 segundos de recuperação',
    'seo.content.howItWorks.rep6':
      '<strong>Repetições de 6 minutos</strong>: esforço próximo ao de uma prova de 30 km, com 60–90 segundos de recuperação',
    'seo.content.howItWorks.rep10':
      '<strong>Repetições de 10 minutos</strong>: esforço próximo ao da maratona, com 90–120 segundos de recuperação',
    'seo.content.howItWorks.paces':
      'A calculadora usa seu <strong>tempo atual nos 5 ou 10 km</strong> para definir os ritmos dos treinos. Você corre abaixo do limiar de lactato e termina com energia de sobra.',
    'seo.content.weeklyPlans.title': 'Planos semanais: de 4,5 a 9 horas',
    'seo.content.weeklyPlans.text':
      'O NSM oferece planos de <strong>4,5 a 9 horas por semana</strong>. Conforme o condicionamento melhora, o plano acrescenta repetições e tempo de rodagem leve. Avance de nível após várias semanas confortáveis.',
    'seo.content.marathon.title':
      'Preparação para maratona: programa de 15 semanas',
    'seo.content.marathon.text':
      'Para quem se prepara para uma maratona, o app gera um <strong>programa de 15 semanas</strong> com longões progressivos, provas preparatórias e <strong>sessões específicas no ritmo de maratona</strong> nas semanas finais. Informe a data da maratona para gerar toda a preparação até a prova.',
    'seo.content.whoIsItFor.title': 'Para quem é este método?',
    'seo.content.whoIsItFor.text':
      'O NSM atende a vários níveis, de quem corre 5 km em 30 minutos a atletas abaixo dos 15 minutos. As tabelas cobrem tempos nos 5 km de 15:00 a 30:00. Use a mesma estrutura para seus primeiros 10 km ou para buscar um recorde pessoal na maratona.',

    // Misc
    loading: 'Carregando…',
    error: 'Erro',
    save: 'Salvar',
    cancel: 'Cancelar',
    edit: 'Editar',
    delete: 'Excluir',
  },
  ko: {
    ...appUiKo,
    // Navigation
    'nav.home': '홈',
    'nav.plan': '내 플랜',
    'nav.vdot': 'VDOT 계산기',
    'nav.guides': '가이드',
    'nav.main': '메인 내비게이션',
    'nav.method': '훈련법',
    'nav.mobileMenu': '내비게이션 메뉴',

    // Hero
    'hero.title': 'Norwegian Singles',
    'hero.titleAccent': 'NSA / NSM 계산기',
    'hero.subtitle':
      '어떤 레이스 기록이든 입력하면 NSA / NSM 서브스레숄드 페이스, Jack Daniels VDOT 점수와 훈련 구역, 15주 마라톤 빌드업 플랜을 받을 수 있습니다.',
    'hero.cta': '플랜 만들기',
    'hero.features': '계산기 기능',

    // Form
    'form.title': '훈련 설정',
    'form.targetDistance': '목표 거리',
    'form.time5K': '현재 5K 기록',
    'form.time10K': '현재 10K 기록',
    'form.timePlaceholder': 'mm:ss',
    'form.timeHint':
      '5K 또는 10K 기록 중 하나를 입력하세요. 다른 기록은 자동으로 추정합니다.',
    'form.trainingDays': '훈련 일수',
    'form.trainingDaysHint': '최적의 결과를 위해 주 5-6일을 권장합니다',
    'form.daysPerWeek': '일/주',
    'form.unit': '페이스 단위',
    'unit.km': 'km',
    'unit.mile': 'mi',
    'form.previewThreshold': '서브스레숄드',
    'form.previewEasy': '이지',
    'form.submit': '플랜 생성',
    'form.validation.required': '기록을 하나 이상 입력하세요',
    'form.validation.format': '형식이 올바르지 않습니다(mm:ss 사용)',

    // Distances
    'distance.5K': '5K',
    'distance.10K': '10K',
    'distance.21K': '하프 마라톤',
    'distance.42K': '마라톤',

    // Session types
    'session.easy': '이지',
    'session.threshold': '서브스레숄드',
    'session.long': '롱런',
    'session.test': '테스트',
    'session.rest': '휴식',
    'session.race': '레이스',

    // Paces
    'pace.threshold': '서브스레숄드',
    'pace.easy': '이지',
    'pace.unit': '분/km',
    'pace.intervals.short': "짧은 Sub-T (3-4')",
    'pace.intervals.medium': "중간 Sub-T (6-8')",
    'pace.intervals.long': "긴 Sub-T (10-12')",

    // Plan
    'plan.title': '내 훈련 플랜',
    'plan.week': '주',
    'plan.block': '블록',
    'plan.testWeek': '테스트 주간',
    'plan.paces': '내 페이스',
    'plan.intervals': 'NS 인터벌',
    'plan.addRace': '레이스 추가',
    'plan.recalculate': '다시 계산',
    'schedule.controls': '일정 설정',
    'schedule.days': '훈련 일수',
    'schedule.daysAria': '주간 훈련 일수',
    'schedule.longRun': '롱런',
    'schedule.longRunAria': '롱런 요일',
    'schedule.weekStart': '주 시작',
    'schedule.weekStartAria': '한 주의 시작 요일',
    'schedule.undo': '실행 취소',
    'schedule.reset': '초기화',
    'schedule.swap': '교환',
    'schedule.swapHere': '여기로 교환',
    'schedule.cancelSwap': '취소',
    'schedule.swapWithAria': '{from}과(와) {to} 교환',
    'schedule.selectSwapAria': '교환할 {day} 선택',
    'schedule.reorderAria': '{day} 드래그하여 교환',
    'schedule.restSubtitle': '회복',
    'schedule.adjacentWarningTitle': '연속 Sub-T 훈련 주의',
    'schedule.adjacentWarningBody':
      'Sub-T 훈련이 연속된 요일({days})에 배치되었습니다. Norwegian Singles에서는 회복을 위해 Sub-T 세션 사이에 최소 하루의 이지 런 또는 휴식을 권장합니다.',
    'schedule.cardTitle': '주간 일정',
    'schedule.daysShort': '{days}일',
    'marathon.print': '인쇄',
    'plan.hoursPerWeek': '시간/주',

    // HR calibration, NSM rules & jargon tooltips
    'hr.groupLabel': '심박 기준 선택',
    'hr.maxHr': '최대 심박',
    'hr.lthr': 'LTHR',
    'hr.inputLabel': '심박수 (bpm)',
    'hr.clear': '지우기',
    'hr.rangeHint': '100–230 bpm 입력',
    'hr.hrMaxShort': 'HRmax',
    'hr.lthrShort': 'LTHR',
    'rules.title': 'Norwegian Singles 규칙',
    'rules.recovery': '60초 서서 또는 걸으며 회복',
    'rules.qualityShare': '주간 볼륨의 20–25% 품질 훈련',
    'rules.easyCap': '이지런 <=70% HRmax',
    'rules.easyCapLthr': '이지런 <=80% LTHR',
    'rules.weeklyMixPrefix': '주 2–3회',
    'rules.weeklyMixTerm': 'Sub-T',
    'rules.weeklyMixSuffix': '세션 + 롱런 1회',
    'tooltip.wucd.label': '워밍업 및 쿨다운 설명',
    'tooltip.wucd.body':
      '워밍업과 쿨다운 포함: 인터벌 전 10분 이지런과 인터벌 후 10분 이지런이 총 시간에 포함됩니다.',
    'tooltip.subt.label': '서브스레숄드(Sub-T) 설명',
    'tooltip.subt.body':
      '서브스레숄드(Sub-T): 젖산 역치 바로 아래 강도로 조절해 달리는 인터벌로, 여유를 남기고 빠르게 회복할 수 있습니다.',
    'tooltip.mp.label': '마라톤 페이스(MP) 설명',
    'tooltip.mp.body':
      '마라톤 페이스(MP): 추정 마라톤 레이스 페이스로, 테이퍼와 레이스 후 회복 세션에 사용됩니다.',
    'tooltip.reverseTaper.label': '리버스 테이퍼 설명',
    'tooltip.reverseTaper.body':
      '리버스 테이퍼(reverse taper): 레이스 직후 체력을 잃지 않으면서 다리를 회복하도록 주간 볼륨과 강도를 점진적으로 되돌리는 과정입니다.',

    // Tapering
    'taper.tab': '테이퍼링',
    'taper.title.10k': '10K 테이퍼 (레이스 주간)',
    'taper.title.recovery10k': '10K 레이스 후 회복',
    'taper.title.half': '하프 마라톤 테이퍼 (레이스 주간)',
    'taper.title.recoveryHalf': '하프 마라톤 레이스 후 회복',
    'taper.desc.easy_normal': '평소 주간과 동일한 이지런',
    'taper.desc.subt_normal': '평소와 동일한 Sub-T 훈련',
    'taper.desc.10k_taper_thursday':
      '6–8 × 3분 @ 하프 페이스, 마지막 2회 목표 10K 페이스',
    'taper.desc.easy_shorter_30': '매우 쉽게, 평소보다 30% 짧게',
    'taper.desc.easy_shorter_40': '매우 쉽게, 평소보다 40% 짧게',
    'taper.desc.race': '레이스',
    'taper.desc.easy_shorter_20_25': '쉽게, 평소보다 20–25% 짧게',
    'taper.desc.3x10_mp_reduced': '3 × 10분 @ MP (강도 완화)',
    'taper.desc.scheduled_normal_workout': '예정된 일반 훈련',
    'taper.desc.normal_long_run': '평소 롱런',
    'taper.desc.half_taper_thursday':
      '6–8 × 3분 @ MP, 마지막 2회 목표 하프 페이스',
    'taper.desc.easy_shorter_50': '매우 쉽게, 평소보다 50% 짧게',
    'taper.desc.easy_shorter_30_40': '매우 쉽게, 평소보다 30–40% 짧게',
    'taper.desc.easy_or_shorter_30': '이지런 또는 평소보다 30% 짧게',
    'taper.desc.3x6_mp_reduced': '3 × 6분 @ MP (강도 완화)',
    'taper.desc.long_run_or_15_shorter': '롱런 (피로하면 15% 짧게)',

    // Days
    'day.monday': '월요일',
    'day.tuesday': '화요일',
    'day.wednesday': '수요일',
    'day.thursday': '목요일',
    'day.friday': '금요일',
    'day.saturday': '토요일',
    'day.sunday': '일요일',
    'day.mon': '월',
    'day.tue': '화',
    'day.wed': '수',
    'day.thu': '목',
    'day.fri': '금',
    'day.sat': '토',
    'day.sun': '일',

    // Races
    'race.title': '레이스',
    'race.add': '레이스 추가',
    'race.name': '이름',
    'race.date': '날짜',
    'race.type': '유형',
    'race.typeA': 'A 레이스(우선)',
    'race.typeB': 'B 레이스(보조)',
    'race.remove': '삭제',

    // Intervals table
    'intervals.type': '유형',
    'intervals.structure': '구성',
    'intervals.pace': '목표 페이스',
    'intervals.recovery': '회복',
    'intervals.byTime': '시간 기준',
    'intervals.byDistance': '거리 기준',

    // Methodology
    'method.title': 'Norwegian Singles Method',
    'method.principle1.title': '서브스레숄드 여유',
    'method.principle1.desc':
      '핵심 세션은 여유 있는 임계값 아래 페이스로 달리며, 주간 볼륨의 약 20-25%를 차지합니다.',
    'method.principle2.title': '한계까지 밀지 않기',
    'method.principle2.desc':
      '더 할 수 있어도 멈출 수 있는 보수적이고 지속 가능한 페이스를 사용합니다.',
    'method.principle3.title': '짧은 회복',
    'method.principle3.desc':
      '60초 회복으로 젖산이 약간 높은 상태를 유지합니다.',
    'method.principle4.title': '반복 가능한 주간',
    'method.principle4.desc':
      '변화보다 일관성입니다. 같은 주간 구조를 반복하고, 체력이 좋아지면 페이스가 자연스럽게 올라갑니다.',

    // Books / affiliate
    'books.title': '추천 도서',
    'books.subtitle': '훈련법을 더 깊게 이해할 수 있는 참고 도서입니다.',
    'books.cta': 'Amazon에서 보기',
    'books.affiliate': '제휴 링크',

    // Footer
    'footer.toolsGuides': '도구 및 가이드',
    'footer.allGuides': '모든 가이드와 계산기',
    'footer.credit': 'Norwegian Singles 훈련법 기반',
    'footer.rights': '모든 권리 보유.',
    'footer.disclaimer':
      '독립적인 비공식 플래닝 도구입니다. 언급된 저자, 코치, 브랜드와 제휴, 보증, 승인 관계가 없습니다. 훈련 프로그램을 시작하기 전에 전문가와 상담하세요.',
    'footer.dev': '제작',
    'footer.support': '프로젝트 후원',
    'footer.supportTagline':
      '워치 전송, 캘린더 출력 등 향후 기능 개발을 도와주세요.',
    'support.floatingMessage':
      '무료 훈련 플래너가 도움이 되나요? 다음 기능 개발을 후원해 주세요',
    'support.floatingButton': '커피 후원',
    'support.floatingAria':
      '무료 훈련 플래너가 도움이 되나요? 다음 기능 개발을 후원해 주세요',

    // SEO
    'seo.title': 'NSM 러닝 계산기, Norwegian Singles 페이스와 훈련 플랜',
    'seo.description':
      'NSM 러닝과 Norwegian Singles Method를 위한 무료 계산기. 5K 또는 10K 기록으로 서브스레숄드 페이스, 주간 플랜, 마라톤 빌드업을 계산하세요.',

    // SEO Content Section
    'seo.content.h2': 'Norwegian Singles Method란?',
    'seo.content.intro':
      '<strong>Norwegian Singles Approach (NSA)</strong>, 또는 <strong>Norwegian Singles Method (NSM)</strong>는 노르웨이식 서브스레숄드 훈련 원칙을 하루 한 번의 세션으로 적용하는 방식입니다.',
    'seo.content.doubleThreshold.title':
      '더블 스레숄드에서 Norwegian Singles로',
    'seo.content.doubleThreshold.text':
      '원래 노르웨이식 훈련은 오전과 오후에 두 번의 임계값 세션을 수행합니다. 프로 선수에게는 효과적이지만 대부분의 러너에게는 어렵습니다. NSM은 조절된 서브스레숄드 강도, 짧은 회복, 높은 주간 일관성이라는 핵심 원칙을 하루 한 번 세션으로 단순화합니다.',
    'seo.content.howItWorks.title': '훈련 방식',
    'seo.content.howItWorks.text':
      '기본 주간 구조는 반복 가능합니다. 화요일, 목요일, 토요일에 세 번의 서브스레숄드 세션을 하고 나머지는 이지런으로 채웁니다.',
    'seo.content.howItWorks.rep3':
      '<strong>3분 반복</strong>: 약 15K 레이스 노력, 60초 회복',
    'seo.content.howItWorks.rep6':
      '<strong>6분 반복</strong>: 약 30K 레이스 노력, 60-90초 회복',
    'seo.content.howItWorks.rep10':
      '<strong>10분 반복</strong>: 마라톤 노력에 가까운 페이스, 90-120초 회복',
    'seo.content.howItWorks.paces':
      '현재 <strong>5K 또는 10K 기록</strong>을 바탕으로 실전적인 훈련 페이스를 추정합니다. 핵심은 젖산 역치보다 아래에서 달려 회복 가능성을 유지하는 것입니다.',
    'seo.content.weeklyPlans.title': '주 4.5-9시간 플랜',
    'seo.content.weeklyPlans.text':
      'NSM은 주 4.5-9시간 플랜을 제공합니다. 체력이 올라갈수록 반복 횟수와 이지런 시간이 늘어나며, 현재 플랜이 여러 주 동안 편안할 때 다음 단계로 이동합니다.',
    'seo.content.marathon.title': '15주 마라톤 빌드업',
    'seo.content.marathon.text':
      '마라톤을 준비한다면 레이스 날짜를 입력해 15주 빌드업을 생성할 수 있습니다. 롱런, 점검 레이스, 마라톤 페이스 세션, 테이퍼가 포함됩니다.',
    'seo.content.whoIsItFor.title': '누구에게 적합한가요?',
    'seo.content.whoIsItFor.text':
      'NSM은 5K 30분 러너부터 15분 이하 러너까지 다양한 수준에 맞게 조정됩니다. 첫 10K부터 마라톤 기록 향상까지 같은 구조로 확장할 수 있습니다.',

    // Export
    'marathon.calendarName': '마라톤 플랜',
    'export.week': '주차',
    'export.phase': '단계',
    'export.date': '날짜',
    'export.day': '요일',
    'export.kind': '유형',
    'export.session': '세션',
    'export.notes': '메모',
    'export.button': '캘린더에 추가',
    'export.downloadIcs': '캘린더 다운로드',
    'export.help':
      'Apple 캘린더나 Outlook에서 파일을 열거나 컴퓨터에서 Google 캘린더로 가져오세요. 운동 일정은 자동 동기화 없이 한 번만 추가됩니다.',
    'export.more': '다른 형식',
    'export.startMonday': '월요일을 선택하세요',
    'export.startSunday': '일요일을 선택하세요',
    'export.horizon': '훈련 계획',
    'export.intervalsText': 'Intervals.icu용 복사',
    'export.downloadZwo': 'Zwift 운동',
    'export.downloadCsv': '스프레드시트(CSV)',
    'export.downloaded': '캘린더 다운로드 완료',
    'export.scope1w': '1주',
    'export.scope6w': '6주',
    'export.scopeTaper10k': '10K 테이퍼',
    'export.scopeTaperHalf': '하프 테이퍼',
    'export.copied': '복사됨',
    'export.calendarName': 'Norwegian Singles',

    // Misc
    loading: '불러오는 중...',
    error: '오류',
    save: '저장',
    cancel: '취소',
    edit: '수정',
    delete: '삭제',
  },
  de: {
    ...appUiDe,
    // Navigation
    'nav.home': 'Start',
    'nav.plan': 'Mein Plan',
    'nav.vdot': 'VDOT-Rechner',
    'nav.guides': 'Guides',
    'nav.main': 'Hauptnavigation',
    'nav.method': 'Die Methode',

    // Hero
    'hero.title': 'Norwegian Singles',
    'hero.titleAccent': 'NSA / NSM Rechner',
    'hero.subtitle':
      'Gib ein beliebiges Rennergebnis ein und erhalte NSA / NSM Sub-Threshold-Paces, deinen Jack-Daniels-VDOT-Wert mit Trainingszonen und einen 15-wöchigen Marathon-Aufbau.',
    'hero.cta': 'Plan erstellen',
    'hero.features': 'Rechnerfunktionen',

    // Form
    'form.title': 'Training einstellen',
    'form.targetDistance': 'Zieldistanz',
    'form.time5K': 'Aktuelle 5K-Zeit',
    'form.time10K': 'Aktuelle 10K-Zeit',
    'form.timePlaceholder': 'mm:ss',
    'form.timeHint':
      'Gib mindestens eine Zeit ein (5K oder 10K). Die andere schätzen wir automatisch.',
    'form.trainingDays': 'Trainingstage',
    'form.trainingDaysHint': 'Wir empfehlen 5-6 Tage für optimale Ergebnisse',
    'form.daysPerWeek': 'Tage/Woche',
    'form.unit': 'Pace-Einheit',
    'unit.km': 'km',
    'unit.mile': 'mi',
    'form.previewThreshold': 'Sub-Threshold',
    'form.previewEasy': 'Locker',
    'form.submit': 'Plan generieren',
    'form.validation.required': 'Gib mindestens eine Zeit ein',
    'form.validation.format': 'Ungültiges Format (mm:ss verwenden)',

    // Distances
    'distance.5K': '5K',
    'distance.10K': '10K',
    'distance.21K': 'Halbmarathon',
    'distance.42K': 'Marathon',

    // Session types
    'session.easy': 'Locker',
    'session.threshold': 'Sub-Threshold',
    'session.long': 'Langer Lauf',
    'session.test': 'Test',
    'session.rest': 'Ruhe',
    'session.race': 'Rennen',

    // Paces
    'pace.threshold': 'Sub-Threshold',
    'pace.easy': 'Locker',
    'pace.unit': 'min/km',
    'pace.intervals.short': "Kurze Sub-T (3-4')",
    'pace.intervals.medium': "Mittlere Sub-T (6-8')",
    'pace.intervals.long': "Lange Sub-T (10-12')",

    // Plan
    'plan.title': 'Dein Trainingsplan',
    'plan.week': 'Woche',
    'plan.block': 'Block',
    'plan.testWeek': 'Testwoche',
    'plan.paces': 'Deine Paces',
    'plan.intervals': 'NS-Intervalle',
    'plan.addRace': 'Rennen hinzufügen',
    'plan.recalculate': 'Neu berechnen',

    // HR calibration, NSM rules & jargon tooltips
    'hr.groupLabel': 'Herzfrequenz-Referenz',
    'hr.maxHr': 'Max HF',
    'hr.lthr': 'LTHR',
    'hr.inputLabel': 'Herzfrequenz in bpm',
    'hr.clear': 'Zurücksetzen',
    'hr.rangeHint': '100–230 bpm eingeben',
    'hr.hrMaxShort': 'HFmax',
    'hr.lthrShort': 'LTHR',
    'rules.title': 'Norwegian Singles Regeln',
    'rules.recovery': '60 s Steh- oder Gehpause',
    'rules.qualityShare': '20–25 % wöchentlicher Qualitätsumfang',
    'rules.easyCap': 'Lockere Läufe <=70 % HFmax',
    'rules.easyCapLthr': 'Lockere Läufe <=80 % LTHR',
    'rules.weeklyMixPrefix': '2–3',
    'rules.weeklyMixTerm': 'Sub-T',
    'rules.weeklyMixSuffix': 'Einheiten + 1 langer Lauf',
    'tooltip.wucd.label': 'Details zu Ein- und Auslaufen',
    'tooltip.wucd.body':
      'Ein- und Auslaufen inklusive: 10 min locker vor den Intervallen und 10 min locker danach.',
    'tooltip.subt.label': 'Details zu Sub-Threshold (Sub-T)',
    'tooltip.subt.body':
      'Sub-Threshold (Sub-T): kontrollierte Intervalle knapp unter der Laktatschwelle, damit du mit Reserve abschließt und schnell erholst.',
    'tooltip.mp.label': 'Details zu Marathontempo (MP)',
    'tooltip.mp.body':
      'Marathontempo (MP): dein geschätztes Marathon-Wettkampftempo für kontrollierte Taper- und Erholungseinheiten.',
    'tooltip.reverseTaper.label': 'Details zum Reverse Taper',
    'tooltip.reverseTaper.body':
      'Reverse Taper: schrittweise Rückkehr zu normalem Umfang und normaler Intensität nach einem Rennen, damit die Beine ohne Formverlust erholen.',

    // Tapering
    'taper.tab': 'Tapering',
    'taper.title.10k': 'Taper auf 10K (Rennwoche)',
    'taper.title.recovery10k': 'Erholung nach 10K',
    'taper.title.half': 'Taper auf Halbmarathon (Rennwoche)',
    'taper.title.recoveryHalf': 'Erholung nach Halbmarathon',
    'taper.desc.easy_normal': 'Locker wie in einer normalen Woche',
    'taper.desc.subt_normal': 'Normales Sub-T-Training',
    'taper.desc.10k_taper_thursday':
      '6–8 × 3 min @ ~HM-Pace, letzte 2 Wdh. im 10K-Zieltempo',
    'taper.desc.easy_shorter_30': 'Sehr locker, 30 % kürzer als normal',
    'taper.desc.easy_shorter_40': 'Sehr locker, 40 % kürzer als normal',
    'taper.desc.race': 'Rennen',
    'taper.desc.easy_shorter_20_25': 'Locker, 20–25 % kürzer als normal',
    'taper.desc.3x10_mp_reduced': '3 × 10 min @ MP (reduzierte Intensität)',
    'taper.desc.scheduled_normal_workout': 'Geplantes normales Training',
    'taper.desc.normal_long_run': 'Normaler langer Lauf',
    'taper.desc.half_taper_thursday':
      '6–8 × 3 min @ MP, letzte 2 Wdh. im HM-Zieltempo',
    'taper.desc.easy_shorter_50': 'Sehr locker, 50 % kürzer als normal',
    'taper.desc.easy_shorter_30_40': 'Sehr locker, 30–40 % kürzer als normal',
    'taper.desc.easy_or_shorter_30': 'Locker oder 30 % kürzer als normal',
    'taper.desc.3x6_mp_reduced': '3 × 6 min @ MP (reduzierte Intensität)',
    'taper.desc.long_run_or_15_shorter':
      'Langer Lauf (oder 15 % kürzer bei Ermüdung)',

    // Days
    'day.monday': 'Montag',
    'day.tuesday': 'Dienstag',
    'day.wednesday': 'Mittwoch',
    'day.thursday': 'Donnerstag',
    'day.friday': 'Freitag',
    'day.saturday': 'Samstag',
    'day.sunday': 'Sonntag',
    'day.mon': 'Mo',
    'day.tue': 'Di',
    'day.wed': 'Mi',
    'day.thu': 'Do',
    'day.fri': 'Fr',
    'day.sat': 'Sa',
    'day.sun': 'So',

    // Races
    'race.title': 'Rennen',
    'race.add': 'Rennen hinzufügen',
    'race.name': 'Name',
    'race.date': 'Datum',
    'race.type': 'Typ',
    'race.typeA': 'Rennen A (Priorität)',
    'race.typeB': 'Rennen B (sekundär)',
    'race.remove': 'Entfernen',

    // Intervals table
    'intervals.type': 'Typ',
    'intervals.structure': 'Struktur',
    'intervals.pace': 'Zieltempo',
    'intervals.recovery': 'Pause',
    'intervals.byTime': 'Nach Zeit',
    'intervals.byDistance': 'Nach Distanz',

    // Methodology
    'method.title': 'Die Norwegian Singles Method',
    'method.principle1.title': 'Der Sub-T-Spielraum',
    'method.principle1.desc':
      'Laufe die Schlüsseleinheiten unter der Schwelle. Halte sie bei rund 20-25 % des Wochenumfangs.',
    'method.principle2.title': 'Nie bis zur Erschöpfung',
    'method.principle2.desc':
      'Nutze Paces, die du Woche für Woche wiederholen kannst. Beende die Einheit mit Reserve.',
    'method.principle3.title': 'Kurze Pausen',
    'method.principle3.desc':
      'Erhole dich rund 60 Sekunden, damit die Einheit in Fluss bleibt.',
    'method.principle4.title': 'Wiederholbare Wochen',
    'method.principle4.desc':
      'Konstanz vor Abwechslung. Wiederhole eine solide Wochenstruktur und lass deine Paces mit steigendem VDOT mitwachsen.',

    // Books / affiliate
    'books.title': 'Empfohlene Bücher',
    'books.subtitle': 'Referenzbücher zur Methode.',
    'books.cta': 'Bei Amazon ansehen',
    'books.affiliate': 'Affiliate-Links',

    // Footer
    'footer.toolsGuides': 'Tools & Guides',
    'footer.allGuides': 'Alle Guides & Rechner',
    'footer.credit': 'Basierend auf der Norwegian-Singles-Trainingsmethode',
    'footer.rights': 'Alle Rechte vorbehalten.',
    'footer.disclaimer':
      'Inoffizielles Planungstool. Es steht in keiner Verbindung zu den genannten Autoren, Trainern oder Marken. Konsultiere vor Beginn eines Plans eine Fachperson.',
    'footer.dev': 'Entwickelt von',
    'footer.support': 'Projekt unterstützen',
    'footer.supportTagline':
      'Hilf, künftige Funktionen wie Senden an die Uhr, Kalenderdruck und mehr zu finanzieren.',
    'support.floatingMessage':
      'Gefällt dir der kostenlose Trainingsplaner? Unterstütze die nächsten Funktionen mit einem Kaffee',
    'support.floatingButton': 'Spendier mir einen Kaffee',
    'support.floatingAria':
      'Gefällt dir der kostenlose Trainingsplaner? Unterstütze die nächsten Funktionen mit einem Kaffee',

    // SEO
    'seo.title': 'Norwegian Singles Rechner: NSA / NSM Paces und Pläne',
    'seo.description':
      'Kostenloser Norwegian Singles Rechner für NSA / NSM. Berechne Sub-Threshold-Paces aus deiner 5K oder 10K, 4.5-9h-Pläne und Marathon-Aufbauten.',

    // SEO Content Section
    'seo.content.h2': 'Was ist die Norwegian Singles Method?',
    'seo.content.intro':
      'Der <strong>Norwegian Singles Approach (NSA)</strong>, auch <strong>Norwegian Singles Method (NSM)</strong> genannt, überträgt norwegische Sub-Threshold-Prinzipien in <strong>einzelne Tageseinheiten</strong>, die für Hobbyläufer machbar sind.',
    'seo.content.doubleThreshold.title':
      'Vom Double Threshold zu Norwegian Singles',
    'seo.content.doubleThreshold.text':
      'Die ursprüngliche <strong>norwegische Methode</strong> nutzt zwei Schwelleneinheiten pro Tag, eine morgens und eine abends. Die meisten Läufer schaffen diesen Umfang nicht. NSM behält drei Bausteine: Sub-Threshold-Intensität, kurze Pausen und eine stabile Woche.',
    'seo.content.howItWorks.title': 'So funktioniert die Methode',
    'seo.content.howItWorks.text':
      'Jede Woche folgt derselben wiederholbaren Struktur: <strong>drei Sub-Threshold-Einheiten</strong> (Dienstag, Donnerstag, Samstag) plus lockere Läufe an den übrigen Tagen. Die Sub-Threshold-Einheiten nutzen drei verschiedene Intervalllängen:',
    'seo.content.howItWorks.rep3':
      '<strong>3-Minuten-Intervalle</strong>: nahe 15K-Belastung, mit 60 Sekunden Pause',
    'seo.content.howItWorks.rep6':
      '<strong>6-Minuten-Intervalle</strong>: nahe 30K-Belastung, mit 60-90 s Pause',
    'seo.content.howItWorks.rep10':
      '<strong>10-Minuten-Intervalle</strong>: nahe Marathon-Belastung, mit 90-120 s Pause',
    'seo.content.howItWorks.paces':
      'Der Rechner nutzt deine aktuelle <strong>5K- oder 10K-Zeit</strong>, um Trainingsziele festzulegen. Du läufst unter der Laktatschwelle und beendest die Einheit mit Reserve.',
    'seo.content.weeklyPlans.title': 'Wochenpläne: 4.5 bis 9 Stunden',
    'seo.content.weeklyPlans.text':
      'NSM bietet Pläne von <strong>4.5 bis 9 Stunden pro Woche</strong>. Mit wachsender Form kommen mehr Intervalle und lockere Laufzeit hinzu. Wechsle zur nächsten Stufe nach mehreren komfortablen Wochen.',
    'seo.content.marathon.title': 'Marathon-Aufbau: 15-Wochen-Programm',
    'seo.content.marathon.text':
      'Für Läufer mit Marathonziel erstellt diese App einen <strong>15-wöchigen Marathon-Aufbau</strong> mit progressiven langen Läufen, Tune-up-Rennen und <strong>marathonspezifischen Einheiten</strong> in den letzten Wochen. Gib dein Marathondatum ein und die App erstellt den gesamten Countdown.',
    'seo.content.whoIsItFor.title': 'Für wen ist das gedacht?',
    'seo.content.whoIsItFor.text':
      'NSM funktioniert für viele Niveaus: von einer 30-Minuten-5K bis zu Sub-15-Athleten. Die Tabellen decken 5K-Zeiten von 15:00 bis 30:00 ab. Nutze dieselbe Struktur für eine erste 10K oder eine Marathon-Bestzeit.',

    // Misc
    loading: 'Lädt...',
    error: 'Fehler',
    save: 'Speichern',
    cancel: 'Abbrechen',
    edit: 'Bearbeiten',
    delete: 'Löschen',
  },
  fr: {
    ...appUiFr,
    // Navigation
    'nav.home': 'Accueil',
    'nav.plan': 'Mon plan',
    'nav.vdot': 'Calculateur VDOT',
    'nav.guides': 'Guides',
    'nav.main': 'Navigation principale',
    'nav.method': 'La méthode',

    // Hero
    'hero.title': 'Norwegian Singles',
    'hero.titleAccent': 'Calculateur NSA / NSM',
    'hero.subtitle':
      "Saisis n'importe quel résultat de course pour obtenir tes allures sous-seuil NSA / NSM, ton score VDOT de Jack Daniels avec les zones d'entraînement et un plan marathon de 15 semaines.",
    'hero.cta': 'Créer mon plan',
    'hero.features': 'Fonctionnalités du calculateur',

    // Form
    'form.title': 'Configure ton entraînement',
    'form.targetDistance': 'Distance cible',
    'form.time5K': 'Temps actuel 5K',
    'form.time10K': 'Temps actuel 10K',
    'form.timePlaceholder': 'mm:ss',
    'form.timeHint':
      "Saisis au moins un temps (5K ou 10K). Nous estimerons l'autre automatiquement.",
    'form.trainingDays': "Jours d'entraînement",
    'form.trainingDaysHint':
      'Nous recommandons 5-6 jours pour des résultats optimaux',
    'form.daysPerWeek': 'jours/semaine',
    'form.unit': "Unité d'allure",
    'unit.km': 'km',
    'unit.mile': 'mi',
    'form.previewThreshold': 'Sous-seuil',
    'form.previewEasy': 'Facile',
    'form.submit': 'Générer le plan',
    'form.validation.required': 'Saisis au moins un temps',
    'form.validation.format': 'Format invalide (utilise mm:ss)',

    // Distances
    'distance.5K': '5K',
    'distance.10K': '10K',
    'distance.21K': 'Semi-marathon',
    'distance.42K': 'Marathon',

    // Session types
    'session.easy': 'Facile',
    'session.threshold': 'Sous-seuil',
    'session.long': 'Sortie longue',
    'session.test': 'Test',
    'session.rest': 'Repos',
    'session.race': 'Course',

    // Paces
    'pace.threshold': 'Sous-seuil',
    'pace.easy': 'Facile',
    'pace.unit': 'min/km',
    'pace.intervals.short': "Sous-S courts (3-4')",
    'pace.intervals.medium': "Sous-S moyens (6-8')",
    'pace.intervals.long': "Sous-S longs (10-12')",

    // Plan
    'plan.title': "Ton plan d'entraînement",
    'plan.week': 'Semaine',
    'plan.block': 'Bloc',
    'plan.testWeek': 'Semaine test',
    'plan.paces': 'Tes allures',
    'plan.intervals': 'Intervalles NS',
    'plan.addRace': 'Ajouter une course',
    'plan.recalculate': 'Recalculer',

    // HR calibration, NSM rules & jargon tooltips
    'hr.groupLabel': 'Métrique de fréquence cardiaque',
    'hr.maxHr': 'FC max',
    'hr.lthr': 'LTHR',
    'hr.inputLabel': 'Fréquence cardiaque en bpm',
    'hr.clear': 'Effacer',
    'hr.rangeHint': 'Saisis 100–230 bpm',
    'hr.hrMaxShort': 'FC max',
    'hr.lthrShort': 'LTHR',
    'rules.title': 'Règles Norwegian Singles',
    'rules.recovery': '60 s de récupération debout ou en marchant',
    'rules.qualityShare': '20–25 % de volume hebdomadaire de qualité',
    'rules.easyCap': 'Footings faciles <=70 % FC max',
    'rules.easyCapLthr': 'Footings faciles <=80 % LTHR',
    'rules.weeklyMixPrefix': '2–3 séances',
    'rules.weeklyMixTerm': 'Sub-T',
    'rules.weeklyMixSuffix': '+ 1 sortie longue',
    'tooltip.wucd.label': "Détails de l'échauffement et du retour au calme",
    'tooltip.wucd.body':
      'Échauffement et retour au calme inclus : 10 min faciles avant les répétitions et 10 min faciles après.',
    'tooltip.subt.label': 'Détails du sous-seuil (Sub-T)',
    'tooltip.subt.body':
      'Sous-seuil (Sub-T) : intervalles contrôlés juste sous le seuil lactique pour finir avec de la réserve et récupérer vite.',
    'tooltip.mp.label': "Détails de l'allure marathon (MP / AM)",
    'tooltip.mp.body':
      'Allure marathon (MP / AM) : ton allure marathon estimée, utilisée pour les séances contrôlées d’affûtage et de récupération.',
    'tooltip.reverseTaper.label': "Détails de l'affûtage inversé",
    'tooltip.reverseTaper.body':
      'Affûtage inversé (reverse taper) : retour progressif au volume et à l’intensité habituels après une course pour récupérer sans perdre la forme.',

    // Tapering
    'taper.tab': 'Affûtage',
    'taper.title.10k': 'Affûtage vers le 10K (semaine de course)',
    'taper.title.recovery10k': 'Récupération après le 10K',
    'taper.title.half': 'Affûtage vers le semi (semaine de course)',
    'taper.title.recoveryHalf': 'Récupération après le semi',
    'taper.desc.easy_normal': 'Facile comme une semaine normale',
    'taper.desc.subt_normal': 'Séance sous-seuil normale',
    'taper.desc.10k_taper_thursday':
      '6–8 × 3 min @ ~allure semi, 2 dernières répét. à allure objectif 10K',
    'taper.desc.easy_shorter_30': 'Très facile, 30 % plus court que normal',
    'taper.desc.easy_shorter_40': 'Très facile, 40 % plus court que normal',
    'taper.desc.race': 'Course',
    'taper.desc.easy_shorter_20_25': 'Facile, 20–25 % plus court que normal',
    'taper.desc.3x10_mp_reduced': '3 × 10 min @ AM (intensité réduite)',
    'taper.desc.scheduled_normal_workout': 'Séance normale prévue',
    'taper.desc.normal_long_run': 'Sortie longue normale',
    'taper.desc.half_taper_thursday':
      '6–8 × 3 min @ AM, 2 dernières répét. à allure objectif semi',
    'taper.desc.easy_shorter_50': 'Très facile, 50 % plus court que normal',
    'taper.desc.easy_shorter_30_40':
      'Très facile, 30–40 % plus court que normal',
    'taper.desc.easy_or_shorter_30': 'Facile ou 30 % plus court que normal',
    'taper.desc.3x6_mp_reduced': '3 × 6 min @ AM (intensité réduite)',
    'taper.desc.long_run_or_15_shorter':
      'Sortie longue (ou 15 % plus courte si fatigue)',

    // Days
    'day.monday': 'Lundi',
    'day.tuesday': 'Mardi',
    'day.wednesday': 'Mercredi',
    'day.thursday': 'Jeudi',
    'day.friday': 'Vendredi',
    'day.saturday': 'Samedi',
    'day.sunday': 'Dimanche',
    'day.mon': 'Lun',
    'day.tue': 'Mar',
    'day.wed': 'Mer',
    'day.thu': 'Jeu',
    'day.fri': 'Ven',
    'day.sat': 'Sam',
    'day.sun': 'Dim',

    // Races
    'race.title': 'Courses',
    'race.add': 'Ajouter une course',
    'race.name': 'Nom',
    'race.date': 'Date',
    'race.type': 'Type',
    'race.typeA': 'Course A (priorité)',
    'race.typeB': 'Course B (secondaire)',
    'race.remove': 'Supprimer',

    // Intervals table
    'intervals.type': 'Type',
    'intervals.structure': 'Structure',
    'intervals.pace': 'Allure cible',
    'intervals.recovery': 'Récupération',
    'intervals.byTime': 'Par temps',
    'intervals.byDistance': 'Par distance',

    // Methodology
    'method.title': 'La Norwegian Singles Method',
    'method.principle1.title': 'La marge sous-seuil',
    'method.principle1.desc':
      'Cours les séances clés sous le seuil. Garde-les autour de 20-25 % du volume hebdomadaire.',
    'method.principle2.title': "Jamais jusqu'à l'échec",
    'method.principle2.desc':
      'Utilise des allures que tu peux répéter semaine après semaine. Termine avec de la réserve.',
    'method.principle3.title': 'Récupérations courtes',
    'method.principle3.desc':
      'Récupère environ 60 secondes pour que la séance reste fluide.',
    'method.principle4.title': 'Semaines répétables',
    'method.principle4.desc':
      'La régularité avant la variété. Répète une structure hebdomadaire solide et laisse tes allures progresser avec ton VDOT.',

    // Books / affiliate
    'books.title': 'Livres recommandés',
    'books.subtitle': 'Livres de référence sur la méthode.',
    'books.cta': 'Voir sur Amazon',
    'books.affiliate': "Liens d'affiliation",

    // Footer
    'footer.toolsGuides': 'Outils et guides',
    'footer.allGuides': 'Tous les guides et calculateurs',
    'footer.credit': "Basé sur la méthode d'entraînement Norwegian Singles",
    'footer.rights': 'Tous droits réservés.',
    'footer.disclaimer':
      "Outil de planification non officiel. Il n'a aucun lien avec les auteurs, entraîneurs ou marques mentionnés. Consulte un professionnel avant de commencer un plan.",
    'footer.dev': 'Développé par',
    'footer.support': 'Soutenir le projet',
    'footer.supportTagline':
      "Aide à financer les futures fonctions comme l'envoi à la montre, l'impression du calendrier et plus.",
    'support.floatingMessage':
      'Tu aimes ce planificateur gratuit ? Soutiens les prochaines fonctions avec un café',
    'support.floatingButton': 'Offre-moi un café',
    'support.floatingAria':
      'Tu aimes ce planificateur gratuit ? Soutiens les prochaines fonctions avec un café',

    // SEO
    'seo.title': 'Calculateur Norwegian Singles : allures et plans NSA / NSM',
    'seo.description':
      'Calculateur Norwegian Singles gratuit pour NSA / NSM. Calcule tes allures sous-seuil à partir de ton 5K ou 10K, des plans de 4.5-9h et un plan marathon.',

    // SEO Content Section
    'seo.content.h2': "Qu'est-ce que la Norwegian Singles Method ?",
    'seo.content.intro':
      "La <strong>Norwegian Singles Approach (NSA)</strong>, aussi appelée <strong>Norwegian Singles Method (NSM)</strong>, applique les principes norvégiens d'entraînement sous-seuil dans des <strong>séances uniques quotidiennes</strong> accessibles aux coureurs de tous niveaux.",
    'seo.content.doubleThreshold.title':
      'Du double seuil aux Norwegian Singles',
    'seo.content.doubleThreshold.text':
      'La <strong>méthode norvégienne</strong> originale utilise deux séances de seuil par jour, une le matin et une le soir. La plupart des coureurs ne peuvent pas tenir ce volume. NSM conserve trois éléments : intensité sous-seuil, récupérations courtes et une semaine stable.',
    'seo.content.howItWorks.title': 'Comment fonctionne la méthode',
    'seo.content.howItWorks.text':
      "Chaque semaine suit la même structure répétable : <strong>trois séances sous-seuil</strong> (mardi, jeudi, samedi) plus des footings faciles les autres jours. Les séances sous-seuil utilisent trois longueurs d'intervalle différentes :",
    'seo.content.howItWorks.rep3':
      "<strong>Intervalles de 3 minutes</strong> : proche de l'effort 15K, avec 60 secondes de récupération",
    'seo.content.howItWorks.rep6':
      "<strong>Intervalles de 6 minutes</strong> : proche de l'effort 30K, avec 60-90 s de récupération",
    'seo.content.howItWorks.rep10':
      "<strong>Intervalles de 10 minutes</strong> : proche de l'effort marathon, avec 90-120 s de récupération",
    'seo.content.howItWorks.paces':
      "Le calculateur utilise ton <strong>temps actuel sur 5K ou 10K</strong> pour fixer les cibles d'entraînement. Tu cours sous le seuil lactique et tu termines avec de la réserve.",
    'seo.content.weeklyPlans.title': 'Plans hebdomadaires : 4.5 à 9 heures',
    'seo.content.weeklyPlans.text':
      'NSM propose des plans de <strong>4.5 à 9 heures par semaine</strong>. À mesure que la forme progresse, le plan ajoute des intervalles et du temps de footing. Passe au palier suivant après plusieurs semaines confortables.',
    'seo.content.marathon.title': 'Plan marathon : programme de 15 semaines',
    'seo.content.marathon.text':
      "Pour les coureurs visant un marathon, cette app génère un <strong>plan marathon de 15 semaines</strong> avec des sorties longues progressives, des courses de préparation et des <strong>séances à allure marathon</strong> dans les dernières semaines. Saisis la date de ton marathon et l'app génère tout le compte à rebours.",
    'seo.content.whoIsItFor.title': 'Pour qui est-ce fait ?',
    'seo.content.whoIsItFor.text':
      "NSM fonctionne pour de nombreux niveaux : d'un 5K en 30 minutes aux athlètes sous les 15 minutes. Les tables couvrent des temps 5K de 15:00 à 30:00. Utilise la même structure pour un premier 10K ou un record sur marathon.",

    // Misc
    loading: 'Chargement...',
    error: 'Erreur',
    save: 'Enregistrer',
    cancel: 'Annuler',
    edit: 'Modifier',
    delete: 'Supprimer',
  },
} as const;

export type TranslationKey = keyof typeof ui.es;

/**
 * Get translation for a key in the specified locale
 */
export function t(locale: Locale, key: TranslationKey): string {
  const translations = ui[locale] as Partial<Record<TranslationKey, string>>;
  const fallback = ui[defaultLocale] as Record<TranslationKey, string>;

  return translations[key] || fallback[key] || key;
}

/**
 * Get all translations for a locale
 */
export function getTranslations(locale: Locale) {
  return ui[locale];
}

/**
 * Create a translation function bound to a locale
 */
export function useTranslations(locale: Locale) {
  return (key: TranslationKey) => t(locale, key);
}

/** Localize a weekly plan label without changing the engine's numeric input. */
export function formatWeeklyPlanLabel(label: string, locale: Locale): string {
  const numbers = new Intl.NumberFormat(locale);
  return label
    .replace('h/week', t(locale, 'plan.hoursPerWeek'))
    .replace(/\d+\.\d+/g, (value) => numbers.format(Number(value)));
}

/**
 * Get locale from URL path
 */
export function getLocaleFromPath(path: string): Locale {
  const segments = path.split('/').filter(Boolean);
  const firstSegment = segments[0] as Locale;
  return locales.includes(firstSegment) ? firstSegment : defaultLocale;
}

/**
 * Get path in another locale
 */
export function getPathInLocale(path: string, targetLocale: Locale): string {
  const currentLocale = getLocaleFromPath(path);
  if (currentLocale === targetLocale) return path;

  const segments = path.split('/').filter(Boolean);
  if (locales.includes(segments[0] as Locale)) {
    segments[0] = targetLocale;
  } else {
    segments.unshift(targetLocale);
  }

  return '/' + segments.join('/');
}
