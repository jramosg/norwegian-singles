import React, { useId, useState } from 'react';
import type { Locale, PaceRange, Unit } from '../../types';
import { formatPace, KM_PER_MILE } from '../../lib/paces';

const copy: Record<
  Locale,
  {
    title: string;
    guidance: string;
    easy: string;
    fast: string;
    slow: string;
    subT: string;
    save: string;
    error: string;
    reset: string;
  }
> = {
  en: {
    title: 'Personal pace guidance',
    guidance:
      'Paces are guides. Adjust for effort and conditions. Your race estimate stays the same. Distance estimates use the midpoint of your easy range.',
    easy: 'Personal easy range',
    fast: 'Faster pace',
    slow: 'Slower pace',
    subT: 'Slow Sub-T paces by 5%',
    save: 'Save pace guidance',
    error:
      'Enter both paces as minutes:seconds, with the faster pace first. Each must be between 2:00 and 20:00 per km.',
    reset: 'Clear personal range',
  },
  es: {
    title: 'Ritmos personales',
    guidance:
      'Los ritmos son orientativos. Ajústalos según el esfuerzo y las condiciones. La estimación de carrera no cambia. Las distancias estimadas usan el punto medio del rango fácil.',
    easy: 'Rango personal de ritmo fácil',
    fast: 'Ritmo más rápido',
    slow: 'Ritmo más lento',
    subT: 'Reducir ritmos Sub-T un 5 %',
    save: 'Guardar ritmos',
    error:
      'Introduce ambos ritmos como minutos:segundos, primero el más rápido. Deben estar entre 2:00 y 20:00 por km.',
    reset: 'Borrar rango personal',
  },
  de: {
    title: 'Persönliche Tempos',
    guidance:
      'Die Tempos sind Richtwerte. Passe sie an Belastung und Bedingungen an. Deine Wettkampfschätzung bleibt gleich. Die Distanzschätzung nutzt die Mitte des lockeren Tempobereichs.',
    easy: 'Persönlicher lockerer Tempobereich',
    fast: 'Schnelleres Tempo',
    slow: 'Langsameres Tempo',
    subT: 'Sub-T-Tempo um 5 % verlangsamen',
    save: 'Tempos speichern',
    error:
      'Gib beide Tempos als Minuten:Sekunden ein, das schnellere zuerst. Sie müssen zwischen 2:00 und 20:00 pro km liegen.',
    reset: 'Persönlichen Bereich löschen',
  },
  fr: {
    title: 'Allures personnelles',
    guidance:
      "Les allures sont indicatives. Adaptez-les à l'effort et aux conditions. Votre estimation de course reste inchangée. Les distances estimées utilisent le milieu de la plage en endurance.",
    easy: 'Plage personnelle en endurance',
    fast: 'Allure la plus rapide',
    slow: 'Allure la plus lente',
    subT: 'Ralentir les allures Sub-T de 5 %',
    save: 'Enregistrer les allures',
    error:
      'Saisissez les deux allures en minutes:secondes, la plus rapide en premier. Elles doivent être entre 2:00 et 20:00 par km.',
    reset: 'Effacer la plage personnelle',
  },
  it: {
    title: 'Ritmi personali',
    guidance:
      "I ritmi sono indicativi. Adattali allo sforzo e alle condizioni. La stima di gara resta invariata. Le distanze stimate usano il centro dell'intervallo lento.",
    easy: 'Intervallo personale per la corsa lenta',
    fast: 'Ritmo più veloce',
    slow: 'Ritmo più lento',
    subT: 'Rallenta i ritmi Sub-T del 5%',
    save: 'Salva i ritmi',
    error:
      'Inserisci entrambi i ritmi come minuti:secondi, prima il più veloce. Devono essere tra 2:00 e 20:00 per km.',
    reset: "Usa l'intervallo di riferimento NSM",
  },
  'pt-BR': {
    title: 'Ritmos pessoais',
    guidance:
      'Os ritmos são orientações. Ajuste conforme o esforço e as condições. Sua estimativa de prova não muda. As distâncias estimadas usam o ponto médio da faixa leve.',
    easy: 'Faixa pessoal de ritmo leve',
    fast: 'Ritmo mais rápido',
    slow: 'Ritmo mais lento',
    subT: 'Reduzir os ritmos Sub-T em 5%',
    save: 'Salvar ritmos',
    error:
      'Informe os dois ritmos como minutos:segundos, primeiro o mais rápido. Devem estar entre 2:00 e 20:00 por km.',
    reset: 'Limpar faixa pessoal',
  },
  ko: {
    title: '개인 페이스 안내',
    guidance:
      '페이스는 참고치입니다. 노력과 환경에 맞게 조절하세요. 레이스 추정치는 바뀌지 않습니다. 거리 추정에는 이지 페이스 범위의 중간값을 사용합니다.',
    easy: '개인 이지 페이스 범위',
    fast: '빠른 페이스',
    slow: '느린 페이스',
    subT: 'Sub-T 페이스를 5% 느리게',
    save: '페이스 저장',
    error:
      '두 페이스를 분:초 형식으로 입력하세요. 빠른 페이스를 먼저 입력하고 각각 km당 2:00에서 20:00 사이로 설정하세요.',
    reset: '개인 범위 지우기',
  },
};

function parsePace(value: string, unit: Unit): number | null {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return (
    (Number(match[1]) * 60 + Number(match[2])) /
    (unit === 'mile' ? KM_PER_MILE : 1)
  );
}

export default function PersonalPaces({
  locale,
  unit,
  range,
  slow,
  onSave,
}: {
  locale: Locale;
  unit: Unit;
  range?: PaceRange;
  slow?: 5;
  onSave: (range: PaceRange | undefined, slow: 5 | undefined) => void;
}) {
  const text = copy[locale];
  const id = useId();
  const [fast, setFast] = useState(
    range ? formatPace(range.minSecPerKm, unit) : '',
  );
  const [slower, setSlower] = useState(
    range ? formatPace(range.maxSecPerKm, unit) : '',
  );
  const [adjust, setAdjust] = useState(slow === 5);
  const [error, setError] = useState(false);
  return (
    <section className="personal-paces" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>{text.title}</h3>
      <p>{text.guidance}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const min = parsePace(fast, unit);
          const max = parsePace(slower, unit);
          if (
            (fast || slower) &&
            (min === null ||
              max === null ||
              min < 120 ||
              max > 1200 ||
              min > max)
          ) {
            setError(true);
            return;
          }
          setError(false);
          onSave(
            min !== null && max !== null
              ? { minSecPerKm: min, maxSecPerKm: max }
              : undefined,
            adjust ? 5 : undefined,
          );
        }}
      >
        <fieldset>
          <legend>
            {text.easy} ({unit === 'km' ? 'min/km' : 'min/mi'})
          </legend>
          <div className="personal-paces-fields">
            <label>
              {text.fast}
              <input
                inputMode="numeric"
                placeholder={unit === 'km' ? '6:00' : '9:40'}
                value={fast}
                onChange={(e) => setFast(e.target.value)}
                aria-invalid={error}
                aria-describedby={error ? `${id}-error` : undefined}
              />
            </label>
            <label>
              {text.slow}
              <input
                inputMode="numeric"
                placeholder={unit === 'km' ? '6:30' : '10:30'}
                value={slower}
                onChange={(e) => setSlower(e.target.value)}
                aria-invalid={error}
                aria-describedby={error ? `${id}-error` : undefined}
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => {
              setFast('');
              setSlower('');
              setError(false);
            }}
          >
            {text.reset}
          </button>
        </fieldset>
        {error && (
          <p id={`${id}-error`} role="alert">
            {text.error}
          </p>
        )}
        <label className="personal-paces-check">
          <input
            type="checkbox"
            checked={adjust}
            onChange={(e) => setAdjust(e.target.checked)}
          />{' '}
          {text.subT}
        </label>
        <button type="submit">{text.save}</button>
      </form>
      <style>{`
      .personal-paces { padding: var(--space-4); background: var(--color-surface, white); border: 1px solid var(--color-border, #ddd); border-radius: 12px; }
      .personal-paces h3 { margin: 0 0 8px; font-size: 1rem; }
      .personal-paces p { margin: 0 0 16px; }
      .personal-paces fieldset { border: 0; padding: 0; margin: 0 0 16px; }
      .personal-paces legend { font-weight: 600; margin-bottom: 8px; }
      .personal-paces-fields { display: flex; flex-wrap: wrap; gap: 12px; }
      .personal-paces-fields label { display: grid; gap: 4px; }
      .personal-paces-fields input { width: 9em; max-width: 100%; padding: 8px; border: 1px solid currentColor; border-radius: 6px; color: inherit; background: transparent; }
      .personal-paces button { padding: 8px 14px; margin-top: 8px; cursor: pointer; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-surface); color: var(--color-text-primary); font: inherit; }
      .personal-paces button[type=submit] { background: var(--color-text-primary); color: var(--color-surface); font-weight: 600; }
      .personal-paces button:hover { border-color: var(--color-text-primary); }
      .personal-paces :is(button, input):focus-visible { outline: 2px solid var(--color-text-primary); outline-offset: 2px; }
      @media print { .personal-paces { display: none; } }
      .personal-paces-check { display: block; }
    `}</style>
    </section>
  );
}
