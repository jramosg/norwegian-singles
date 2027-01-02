import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { locales } from '../ui';
import {
  getLivePreviewCopy,
  getPlanErrorBoundaryCopy,
  getPlanViewerCopy,
  getSessionOverrideCopy,
  getShareCardCopy,
  getTrainingFormCopy,
  getTrueLabsCopy,
  getWorkoutBuilderCopy,
  getWorkoutExportCopy,
} from '../island-copy';
import type { Locale } from '../../types';

const REPO_ROOT = resolve(import.meta.dirname, '../../..');

const FORBIDDEN_CLIENT_I18N_MODULES = [
  'src/i18n/ui.ts',
  'src/i18n/app-ui.ts',
  'src/i18n/training-form-errors.ts',
  'src/i18n/marathon-build.ts',
  'src/i18n/vdot-page.ts',
  'src/i18n/workouts.ts',
  'src/i18n/builder.ts',
  'src/i18n/session-overrides.ts',
  'src/i18n/island-copy.ts',
];

const REACT_ISLAND_ENTRIES = [
  'src/components/react/TrainingForm.tsx',
  'src/components/react/LivePreview.tsx',
  'src/components/react/PlanViewer.tsx',
  'src/components/react/SessionInlineEditor.tsx',
  'src/components/react/TrueLabsCard.tsx',
  'src/components/react/CalendarExport.tsx',
  'src/components/react/PlanErrorBoundary.tsx',
  'src/components/react/VdotCalculator.tsx',
  'src/components/react/WorkoutBuilder.tsx',
  'src/components/react/WorkoutControls.tsx',
  'src/components/react/WorkoutLibrary.tsx',
  'src/components/react/PacePercent.tsx',
  'src/components/react/PaceModelField.tsx',
];

/**
 * Distinctive phrases from each of the 7 supported locales across the
 * dictionaries that previously leaked into client island bundles.
 */
const LOCALE_MARKERS: Record<Locale, readonly string[]> = {
  en: [
    'Open full 7-day plan & exports',
    'Delete your saved plan and start over?',
    'HRV & readiness',
    'Enter between 4.5 and 9 hours per week.',
    '15-Week Marathon Build',
  ],
  es: [
    'Abrir plan de 7 días y descargas',
    '¿Borrar el plan guardado y empezar de nuevo?',
    'HRV y recuperación diaria',
    'Introduce entre 4.5 y 9 horas por semana.',
    'Plan de maratón de 15 semanas',
  ],
  ko: [
    '전체 7일 플랜 및 내보내기 열기',
    '저장된 계획을 삭제하고 처음부터 시작할까요?',
    'HRV 및 데일리 컨디션',
    '주당 4.5~9시간 사이로 입력하세요.',
    '15주 마라톤 빌드',
  ],
  de: [
    'Kompletten 7-Tage-Plan & Exporte öffnen',
    'Gespeicherten Plan löschen und neu beginnen?',
    'HRV & Tagesform',
    'Gib zwischen 4,5 und 9 Stunden pro Woche ein.',
    '15-Wochen-Marathonaufbau',
  ],
  fr: [
    'Ouvrir le plan 7 jours et exports',
    'Supprimer le plan enregistré et recommencer ?',
    'VFC et état de forme',
    'Indique entre 4,5 et 9 heures par semaine.',
    'Préparation marathon 15 semaines',
  ],
  it: [
    'Apri il piano 7 giorni ed esportazioni',
    'Eliminare il piano salvato e ricominciare?',
    'HRV e stato di recupero',
    'Inserisci tra 4,5 e 9 ore a settimana.',
    'Preparazione maratona di 15 settimane',
  ],
  'pt-BR': [
    'Abrir plano de 7 dias e exportações',
    'Excluir o plano salvo e recomeçar?',
    'HRV e prontidão diária',
    'Informe entre 4,5 e 9 horas por semana.',
    'Preparação de maratona de 15 semanas',
  ],
};

function findMatchedLocales(source: string): Locale[] {
  const matched: Locale[] = [];
  for (const locale of locales) {
    if (LOCALE_MARKERS[locale].some((marker) => source.includes(marker))) {
      matched.push(locale);
    }
  }
  return matched;
}

describe('client bundle i18n isolation', () => {
  it.each(REACT_ISLAND_ENTRIES)(
    '%s bundles without importing multi-locale i18n modules or leaking locale dictionaries',
    async (entryRelPath) => {
      const result = await build({
        absWorkingDir: REPO_ROOT,
        entryPoints: [entryRelPath],
        bundle: true,
        write: false,
        format: 'esm',
        metafile: true,
        jsx: 'automatic',
        loader: { '.css': 'empty' },
        external: [
          'react',
          'react-dom',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
        ],
      });

      const inputs = Object.keys(result.metafile.inputs).map((p) =>
        p.replace(/\\/g, '/'),
      );
      for (const forbidden of FORBIDDEN_CLIENT_I18N_MODULES) {
        expect(
          inputs,
          `${entryRelPath} must not pull ${forbidden} into the client bundle`,
        ).not.toContain(forbidden);
      }

      const bundleCode = result.outputFiles.map((f) => f.text).join('\n');
      const matchedLocales = findMatchedLocales(bundleCode);
      expect(
        matchedLocales,
        `${entryRelPath} leaked strings from locales: ${matchedLocales.join(', ')}`,
      ).toEqual([]);
    },
  );

  it('ensures built dist/_astro client chunks contain zero multi-locale dictionaries when dist exists', () => {
    const astroDir = join(REPO_ROOT, 'dist', '_astro');
    if (!existsSync(astroDir)) {
      return;
    }

    const jsFiles = readdirSync(astroDir).filter((file) =>
      file.endsWith('.js'),
    );
    expect(jsFiles.length).toBeGreaterThan(0);

    for (const file of jsFiles) {
      const code = readFileSync(join(astroDir, file), 'utf8');
      const matchedLocales = findMatchedLocales(code);
      expect(
        matchedLocales,
        `dist/_astro/${file} contains strings from locales: ${matchedLocales.join(', ')}`,
      ).toEqual([]);
    }
  });
});

describe('single-locale island copy builders', () => {
  it.each(locales)(
    'produces strictly JSON-serializable single-locale copy props for %s',
    (locale) => {
      const payloads = [
        getTrueLabsCopy(locale),
        getPlanErrorBoundaryCopy(locale),
        getShareCardCopy(locale),
        getLivePreviewCopy(locale),
        getTrainingFormCopy(locale),
        getTrainingFormCopy(locale, { compact: true }),
        getWorkoutExportCopy(locale),
        getWorkoutBuilderCopy(locale),
        getSessionOverrideCopy(locale),
        getPlanViewerCopy(locale),
      ];

      for (const payload of payloads) {
        expect(JSON.parse(JSON.stringify(payload))).toEqual(payload);
      }
    },
  );

  it('falls back to English copy when given an unknown locale', () => {
    const unknownLocale = 'xx' as Locale;
    expect(getTrueLabsCopy(unknownLocale)).toEqual(getTrueLabsCopy('en'));
    expect(getPlanErrorBoundaryCopy(unknownLocale)).toEqual(
      getPlanErrorBoundaryCopy('en'),
    );
    expect(getShareCardCopy(unknownLocale)).toEqual(getShareCardCopy('en'));
    expect(getLivePreviewCopy(unknownLocale)).toEqual(getLivePreviewCopy('en'));
    expect(getTrainingFormCopy(unknownLocale)).toEqual(
      getTrainingFormCopy('en'),
    );
    expect(getWorkoutExportCopy(unknownLocale)).toEqual(
      getWorkoutExportCopy('en'),
    );
    expect(getWorkoutBuilderCopy(unknownLocale)).toEqual(
      getWorkoutBuilderCopy('en'),
    );
    expect(getSessionOverrideCopy(unknownLocale)).toEqual(
      getSessionOverrideCopy('en'),
    );
    expect(getPlanViewerCopy(unknownLocale)).toEqual(getPlanViewerCopy('en'));
  });
});
