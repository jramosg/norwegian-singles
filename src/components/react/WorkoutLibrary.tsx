import type { DaySession } from '../../lib/training-plans';
import { computeSessionVolume } from '../../lib/weekly-volume';
import PacePercent from './PacePercent';
import {
  referencePaces,
  planReference,
  adaptWorkout,
  percentPace,
} from '../../lib/pace-percent';
import { parseBlocks } from '../../lib/workout-shorthand';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { workoutText } from '../../i18n/workouts';
import { sessionOverrideText } from '../../i18n/session-overrides';
import { useTranslations } from '../../i18n/ui';
import {
  CURATED_WORKOUT_TEMPLATES,
  type TemplateCategory,
} from '../../lib/workout-templates';
import {
  validWorkout,
  workoutVolume,
  type Workout,
  type Segment,
  type Block,
} from '../../lib/custom-workouts';
import { buildCustomWorkout } from '../../lib/workout-export';
import { formatEstimatedDistance } from '../../lib/weekly-volume';
import { formatPace, KM_PER_MILE } from '../../lib/paces';
import type { Locale, TrainingPaces, Unit, UserInput } from '../../types';
import './WorkoutLibrary.css';

export function duration(minutes: number) {
  const sec = Math.round(minutes * 60);
  return (
    Math.floor(sec / 60) + ' min' + (sec % 60 ? ' ' + (sec % 60) + ' s' : '')
  );
}

interface Props {
  input: UserInput;
  vdot?: number;
  locale: Locale;
  unit: Unit;
  paces: TrainingPaces;
  workouts: Workout[];
  initialDraft?: Workout;
  date?: string;
  session?: DaySession;
  renderExport?: (workout: Workout) => React.ReactNode;
  save: (items: Workout[]) => boolean;
  disabled?: boolean;
  apply?: (w: Workout) => boolean;
  close?: () => void;
}

export default function WorkoutLibrary({
  locale,
  unit,
  paces,
  vdot,
  workouts: templates,
  initialDraft,
  input,
  date,
  session,
  disabled,
  renderExport,
  save,
  apply,
  close,
}: Props) {
  const original =
    session &&
    computeSessionVolume(session, paces, input.workoutSettings).totalMinutes;
  const values = referencePaces(paces, input, vdot);
  const workouts = templates.map((w) => adaptWorkout(w, values));
  const t = useTranslations(locale),
    c = workoutText[locale],
    sc = sessionOverrideText[locale];
  const inline = useRef<HTMLElement>(null);

  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<number | null>(
    initialDraft ? -1 : workouts.length ? null : null,
  );
  const [libraryTab, setLibraryTab] = useState<'mine' | 'templates'>(
    workouts.length ? 'mine' : 'templates',
  );
  const [templateCat, setTemplateCat] = useState<
    | 'all'
    | 'subT'
    | Exclude<TemplateCategory, 'subTShort' | 'subTMedium' | 'subTLong'>
  >('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    CURATED_WORKOUT_TEMPLATES[0].id,
  );
  const previousEditing = useRef(editing);
  const [revision, setRevision] = useState(0);
  const [selected, select] = useState(0);
  const [error, setError] = useState(false);
  const fast: Segment = {
    amount: 60,
    measure: 's',
    pace: paces.fiveKSeconds / 5,
    kind: 'work',
  };
  const easy: Segment = {
    amount: 30,
    measure: 's',
    pace: paces.easy,
    kind: 'recovery',
  };
  const block: Block = {
    sets: 1,
    reps: 10,
    steps: [fast, easy],
    gap: { ...easy, amount: 2, measure: 'min' },
  };
  const initial: Workout = {
    name: '',
    warmup: 10,
    cooldown: 5,
    blocks: [block],
  };
  const [storedDraft, setDraft] = useState<Workout | undefined>(initialDraft);
  const draft = adaptWorkout(storedDraft ?? initial, values);
  const [search, setSearch] = useState('');
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [quick, setQuick] = useState('');
  const [past, setPast] = useState<Block[][]>([]);
  const parsed = quick.trim()
    ? parseBlocks(quick.trim(), paces, unit, values)
    : null;
  const filteredTemplates = CURATED_WORKOUT_TEMPLATES.filter((tpl) => {
    const catMatch =
      templateCat === 'all'
        ? true
        : templateCat === 'subT'
          ? tpl.category === 'subTShort' ||
            tpl.category === 'subTMedium' ||
            tpl.category === 'subTLong'
          : tpl.category === templateCat;
    if (!catMatch) return false;
    const q = search.trim().toLocaleLowerCase(locale);
    if (!q) return true;
    return (
      tpl.name[locale].toLocaleLowerCase(locale).includes(q) ||
      tpl.purpose[locale].toLocaleLowerCase(locale).includes(q) ||
      tpl.effort[locale].toLocaleLowerCase(locale).includes(q)
    );
  });
  const activeTemplate =
    filteredTemplates.find((tpl) => tpl.id === selectedTemplateId) ??
    filteredTemplates[0];
  const activeTemplateWorkout = activeTemplate
    ? activeTemplate.build(paces, unit, input.workoutSettings)
    : undefined;
  function arrange(blocks: Block[], undo = false) {
    setPast(undo ? past.slice(0, -1) : [...past.slice(-19), draft.blocks]);
    setDraft({ ...draft, blocks });
    setRevision((r) => r + 1);
    setQuick('');
  }
  function move(index: number, offset: number) {
    const blocks = draft.blocks.slice();
    blocks.splice(index + offset, 0, ...blocks.splice(index, 1));
    arrange(blocks);
  }
  function updateBlock(i: number, patch: Partial<Block>) {
    setDraft({
      ...draft,
      blocks: draft.blocks.map((b, j) => (i === j ? { ...b, ...patch } : b)),
    });
  }
  const w =
    editing === null
      ? libraryTab === 'templates'
        ? activeTemplateWorkout
        : workouts[selected]
      : parsed
        ? { ...draft, blocks: parsed }
        : draft;
  const interactive =
    editing !== null && !quick.trim() && draft.blocks.length > 1;
  const v =
    w && validWorkout({ ...w, name: 'preview' })
      ? workoutVolume(w, paces)
      : null;
  useLayoutEffect(() => {
    const trigger = document.activeElement;
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    return () => {
      el.close();
      if (trigger instanceof HTMLElement)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (inline.current && previousEditing.current === editing) return;
    previousEditing.current = editing;
    (dialog.current ?? inline.current)
      ?.querySelector<HTMLElement>(
        'input:checked,input[type=text],button[data-new]',
      )
      ?.focus();
  }, [editing]);
  function editList() {
    setQuick('');
    setEditing(null);
  }
  function edit(index: number) {
    setQuick('');
    setPast([]);
    setEditing(index);
    setDraft(workouts[index]);
  }
  function number(
    key: 'warmup' | 'cooldown',
    label: string,
    min: number,
    max: number,
    step = 1,
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          required
          min={min}
          max={max}
          step={step}
          value={Number.isNaN(draft[key]) ? '' : draft[key]}
          onChange={(e) =>
            setDraft({ ...draft, [key]: e.target.valueAsNumber })
          }
        />
      </label>
    );
  }
  function persist(items: Workout[], index: number) {
    if (!save(items)) {
      setError(true);
      return;
    }
    setQuick('');
    setSearch('');
    select(index);
    setEditing(renderExport && !items.length ? -1 : null);
    if (!items.length) setDraft(undefined);
    setError(false);
  }
  const content = (
    <>
      <h2 id="wl-title">
        {editing === null
          ? c.library
          : editing < 0
            ? c.create
            : c.edit + ' · ' + c.custom}
      </h2>
      <p>{date ? c.only + ' ' + date : c.local}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (editing === null) {
            if (w && apply && !apply(w)) setError(true);
            return;
          }
          if (quick.trim()) {
            if (parsed) arrange(parsed);
            return;
          }
          const item = { ...draft, name: draft.name.trim() };
          if (disabled || !validWorkout(item)) return;
          if (editing < 0) persist([item, ...workouts], 0);
          else
            persist(
              workouts.map((x, i) => (i === editing ? item : x)),
              editing,
            );
        }}
      >
        {editing === null ? (
          <>
            <div className="wl-tabs" role="tablist" aria-label={c.library}>
              <button
                type="button"
                role="tab"
                aria-selected={libraryTab === 'mine'}
                className={libraryTab === 'mine' ? 'is-active' : ''}
                onClick={() => {
                  setLibraryTab('mine');
                  setSearch('');
                }}
              >
                {sc.tabMyWorkouts} ({workouts.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={libraryTab === 'templates'}
                className={libraryTab === 'templates' ? 'is-active' : ''}
                onClick={() => {
                  setLibraryTab('templates');
                  setSearch('');
                }}
              >
                {sc.tabTemplates} ({CURATED_WORKOUT_TEMPLATES.length})
              </button>
            </div>

            {libraryTab === 'mine' ? (
              <>
                {workouts.length > 3 && (
                  <input
                    type="search"
                    aria-label={c.search}
                    placeholder={c.search}
                    value={search}
                    onChange={(e) => {
                      const q = e.target.value;
                      setSearch(q);
                      select(
                        workouts.findIndex((x) =>
                          x.name
                            .toLocaleLowerCase(locale)
                            .includes(q.toLocaleLowerCase(locale)),
                        ),
                      );
                    }}
                  />
                )}
                <div className="wl-list">
                  {workouts.map((x, i) => (
                    <label
                      key={i}
                      hidden={
                        !x.name
                          .toLocaleLowerCase(locale)
                          .includes(search.toLocaleLowerCase(locale))
                      }
                    >
                      <input
                        type="radio"
                        name="workout"
                        checked={selected === i}
                        onChange={() => select(i)}
                      />
                      <span>
                        <strong>{x.name}</strong>
                        <br />
                        {buildCustomWorkout(x, paces, unit, locale).notes}
                      </span>
                    </label>
                  ))}
                </div>
                <div className="wl-row">
                  <button type="button" data-new onClick={() => edit(-1)}>
                    {c.create}
                  </button>
                  {w && (
                    <button
                      type="button"
                      onClick={() => {
                        edit(-1);
                        setDraft({ ...w, name: w.name.slice(0, 55) + ' (2)' });
                      }}
                    >
                      {c.duplicate}
                    </button>
                  )}
                  {w && (
                    <button type="button" onClick={() => edit(selected)}>
                      {c.edit}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="wl-template-note">{sc.templateCopyNote}</p>
                <input
                  type="search"
                  aria-label={c.search}
                  placeholder={c.search}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div
                  className="wl-cat-pills"
                  role="group"
                  aria-label={sc.tabTemplates}
                >
                  {(
                    [
                      ['all', sc.catAll],
                      ['subT', sc.catSubT],
                      ['xSession', sc.catXSession],
                      ['vo2max', sc.catVo2max],
                      ['hills', sc.catHills],
                      ['fartlek', sc.catFartlek],
                      ['progression', sc.catProgression],
                    ] as const
                  ).map(([catKey, catLabel]) => (
                    <button
                      key={catKey}
                      type="button"
                      aria-pressed={templateCat === catKey}
                      className={templateCat === catKey ? 'is-active' : ''}
                      onClick={() => setTemplateCat(catKey)}
                    >
                      {catLabel}
                    </button>
                  ))}
                </div>
                <div className="wl-list">
                  {filteredTemplates.length === 0 ? (
                    <p>{sc.noTemplatesMatch}</p>
                  ) : (
                    filteredTemplates.map((tpl) => {
                      const built = tpl.build(
                        paces,
                        unit,
                        input.workoutSettings,
                      );
                      const vol = workoutVolume(built, paces);
                      const checked = activeTemplate?.id === tpl.id;
                      return (
                        <label key={tpl.id}>
                          <input
                            type="radio"
                            name="curated-template"
                            checked={checked}
                            onChange={() => setSelectedTemplateId(tpl.id)}
                          />
                          <span>
                            <strong>{tpl.name[locale]}</strong> ·{' '}
                            {duration(vol.totalMinutes)} ·{' '}
                            {formatEstimatedDistance(
                              vol.distanceKm,
                              unit,
                              locale,
                            )}
                            <br />
                            <small>
                              {tpl.purpose[locale]} · {tpl.effort[locale]}
                            </small>
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
                <div className="wl-row">
                  <button type="button" data-new onClick={() => edit(-1)}>
                    {c.create}
                  </button>
                  {activeTemplateWorkout && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuick('');
                        setPast([]);
                        setDraft(structuredClone(activeTemplateWorkout));
                        setEditing(-1);
                      }}
                    >
                      {sc.customizeTemplate}
                    </button>
                  )}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <label>
              {c.name}
              <input
                type="text"
                required
                maxLength={60}
                pattern="[^=+@\x2d\s].*"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            <div className="wl-quick">
              <label>
                {c.quick}
                <textarea
                  rows={2}
                  maxLength={1024}
                  placeholder="2x15x45-15 + 4x1200-800"
                  value={quick}
                  onChange={(e) => setQuick(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      if (parsed) arrange(parsed);
                    }
                  }}
                />
              </label>
              {quick.trim() ? (
                <>
                  <div role="status">
                    {parsed
                      ? buildCustomWorkout(
                          { ...draft, blocks: parsed, warmup: 0, cooldown: 0 },
                          paces,
                          unit,
                          locale,
                        ).notes
                      : c.invalid + ' · 4x1200m@3:45-800m@5:00'}
                  </div>
                  <div className="wl-row">
                    <button type="button" onClick={() => setQuick('')}>
                      {t('schedule.cancelSwap')}
                    </button>
                    <button
                      type="button"
                      disabled={!parsed}
                      onClick={() => parsed && arrange(parsed)}
                    >
                      {c.replaceAll}
                    </button>
                  </div>
                </>
              ) : (
                <div className="wl-examples">
                  {[
                    '2x15x45-15;2min',
                    '4x1200m@4:10>3:40-800m@Z2',
                    '4x1.25mi@95%5K',
                  ].map((example) => (
                    <button
                      type="button"
                      key={example}
                      onClick={() => setQuick(example)}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {!quick.trim() && (
              <>
                {draft.blocks.map((b, i) => {
                  function step(s: Segment, k: number) {
                    const gap = k === -1;
                    function change(patch: Partial<Segment>) {
                      const next = { ...s, ...patch };
                      updateBlock(
                        i,
                        gap
                          ? { gap: next }
                          : {
                              steps: b.steps.map((x, j) =>
                                j === k ? next : x,
                              ),
                            },
                      );
                    }
                    function paceField(key: 'pace' | 'endPace') {
                      return (
                        <label className="wl-pace">
                          <input
                            required
                            aria-label={
                              (key === 'pace' ? c.pace : c.last) +
                              ' ' +
                              (gap ? c.between : k + 1)
                            }
                            defaultValue={formatPace(s[key] ?? s.pace, unit)}
                            placeholder="mm:ss"
                            aria-invalid={
                              !((s[key] ?? 0) >= 90 && (s[key] ?? 0) <= 1200)
                            }
                            onChange={(e) => {
                              const value = e.target.value;
                              const [m, sec] = value.split(':').map(Number);
                              change({
                                [key]: /^\d{1,2}:[0-5]\d$/.test(value)
                                  ? (m * 60 + sec) /
                                    (unit === 'mile' ? KM_PER_MILE : 1)
                                  : 0,
                              });
                            }}
                          />
                          <span>/{unit === 'mile' ? 'mi' : 'km'}</span>
                        </label>
                      );
                    }
                    return (
                      <div key={k} className="wl-step">
                        {gap ? (
                          <strong>{c.between}</strong>
                        ) : (
                          <select
                            aria-label={c.addStep + ' ' + (k + 1)}
                            value={s.kind}
                            onChange={(e) =>
                              change({
                                kind: e.target.value as Segment['kind'],
                              })
                            }
                          >
                            <option value="work">{c.work}</option>
                            <option value="recovery">{c.rest}</option>
                          </select>
                        )}
                        <div className="wl-pair">
                          <input
                            type="number"
                            aria-label={
                              s.measure === 's' || s.measure === 'min'
                                ? t('schedule.subTTime')
                                : t('schedule.subTDistance')
                            }
                            required
                            min={gap ? 0 : s.measure === 'mi' ? 0.01 : 1}
                            step={s.measure === 'mi' ? 0.01 : 1}
                            value={s.amount || (gap && s.amount === 0 ? 0 : '')}
                            onChange={(e) =>
                              change({ amount: e.target.valueAsNumber })
                            }
                          />
                          <select
                            aria-label={
                              t('schedule.subTTime') +
                              ' / ' +
                              t('schedule.subTDistance')
                            }
                            value={s.measure}
                            onChange={(e) => {
                              const measure = e.target
                                .value as Segment['measure'];
                              change({
                                measure,
                                amount: { s: 45, min: 1, m: 400, mi: 1 }[
                                  measure
                                ],
                              });
                            }}
                          >
                            <optgroup label={t('schedule.subTTime')}>
                              <option value="s">
                                {t('schedule.subTTime')} · s
                              </option>
                              <option value="min">
                                {t('schedule.subTTime')} · min
                              </option>
                            </optgroup>
                            <optgroup label={t('schedule.subTDistance')}>
                              <option value="m">
                                {t('schedule.subTDistance')} · m
                              </option>
                              <option value="mi">
                                {t('schedule.subTDistance')} · mi
                              </option>
                            </optgroup>
                          </select>
                        </div>
                        {s.relative ? (
                          <strong>
                            {formatPace(s.pace, unit)}/
                            {unit === 'mile' ? 'mi' : 'km'}
                          </strong>
                        ) : (
                          paceField('pace')
                        )}
                        {!gap && b.steps.length > 1 && (
                          <button
                            type="button"
                            aria-label={c.remove + ' ' + (k + 1)}
                            onClick={() => {
                              updateBlock(i, {
                                steps: b.steps.filter((_, j) => j !== k),
                              });
                              setRevision((r) => r + 1);
                            }}
                          >
                            <svg width="14" height="14" aria-hidden="true">
                              <path
                                stroke="currentColor"
                                strokeWidth="2"
                                d="M2 2l10 10M12 2L2 12"
                              />
                            </svg>
                          </button>
                        )}
                        <div className="wl-target">
                          <select
                            aria-label={
                              c.target + ' ' + (gap ? c.between : k + 1)
                            }
                            value={
                              s.relative
                                ? 'percent'
                                : s.hrZone
                                  ? 'hr'
                                  : s.endPace !== undefined
                                    ? 'progression'
                                    : 'pace'
                            }
                            onChange={(e) =>
                              change({
                                relative:
                                  e.target.value === 'percent'
                                    ? { reference: '5K', percent: 95 }
                                    : undefined,
                                pace:
                                  e.target.value === 'percent'
                                    ? percentPace(values['5K'], 95)
                                    : s.pace,
                                hrZone: e.target.value === 'hr' ? 2 : undefined,
                                endPace:
                                  e.target.value === 'progression'
                                    ? s.pace
                                    : undefined,
                              })
                            }
                          >
                            <option value="pace">{c.pace}</option>
                            {!gap && b.reps > 1 && (
                              <option value="progression">
                                {c.progression}
                              </option>
                            )}
                            <option value="percent">% · Canova</option>
                            <option value="hr">{c.hr}</option>
                          </select>
                          {s.relative && (
                            <PacePercent
                              locale={locale}
                              unit={unit}
                              values={values}
                              estimated={
                                s.relative.reference !== planReference(input)
                              }
                              target={s.relative}
                              onChange={(relative, pace) =>
                                change({ relative, pace })
                              }
                            />
                          )}
                          {s.hrZone && (
                            <>
                              <select
                                aria-label={c.hr}
                                value={s.hrZone}
                                onChange={(e) =>
                                  change({ hrZone: Number(e.target.value) })
                                }
                              >
                                {[1, 2, 3, 4, 5].map((z) => (
                                  <option key={z} value={z}>
                                    Z{z}
                                  </option>
                                ))}
                              </select>
                              <small>{c.estimate}</small>
                            </>
                          )}
                          {s.endPace !== undefined && (
                            <>
                              <small>{c.last}</small>
                              {paceField('endPace')}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <fieldset
                      key={
                        unit +
                        (storedDraft ? '' : paces.fiveKSeconds.toString()) +
                        revision +
                        '-' +
                        i
                      }
                    >
                      <legend>
                        {c.block} {i + 1}
                      </legend>
                      <div className="wl-grid">
                        {(['sets', 'reps'] as const).map((key) => (
                          <label key={key}>
                            {c[key]}
                            <input
                              type="number"
                              required
                              min={1}
                              max={key === 'sets' ? 20 : 100}
                              value={b[key] || ''}
                              onChange={(e) =>
                                updateBlock(i, {
                                  [key]: e.target.valueAsNumber,
                                  ...(key === 'reps' &&
                                  e.target.valueAsNumber === 1
                                    ? {
                                        steps: b.steps.map((s) => ({
                                          ...s,
                                          endPace: undefined,
                                        })),
                                      }
                                    : {}),
                                })
                              }
                            />
                          </label>
                        ))}
                      </div>
                      {b.steps.map(step)}
                      {b.sets > 1 && step(b.gap, -1)}
                      <div className="wl-row">
                        <button
                          type="button"
                          disabled={b.steps.length >= 20}
                          onClick={() =>
                            updateBlock(i, { steps: [...b.steps, fast] })
                          }
                        >
                          {c.addStep}
                        </button>
                        <button
                          type="button"
                          disabled={draft.blocks.length >= 20}
                          onClick={() =>
                            arrange([
                              ...draft.blocks.slice(0, i + 1),
                              b,
                              ...draft.blocks.slice(i + 1),
                            ])
                          }
                        >
                          {c.duplicate}
                        </button>
                        {i > 0 && (
                          <button type="button" onClick={() => move(i, -1)}>
                            {c.up}
                          </button>
                        )}
                        {i < draft.blocks.length - 1 && (
                          <button type="button" onClick={() => move(i, 1)}>
                            {c.down}
                          </button>
                        )}
                        {draft.blocks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              arrange(draft.blocks.filter((_, j) => i !== j));
                            }}
                          >
                            {c.remove} · {c.block} {i + 1}
                          </button>
                        )}
                      </div>
                    </fieldset>
                  );
                })}
                <button
                  type="button"
                  disabled={draft.blocks.length >= 20}
                  onClick={() => arrange([...draft.blocks, block])}
                >
                  {c.addBlock}
                </button>
              </>
            )}
            <div className="wl-grid">
              {number('warmup', t('plan.stepWarmup') + ' (min)', 0, 90)}
              {number('cooldown', t('plan.stepCooldown') + ' (min)', 0, 90)}
            </div>
          </>
        )}
        <footer>
          <div className="wl-tools">
            {interactive && <small>{c.drag}</small>}
            {editing !== null && !quick.trim() && past.length > 0 && (
              <button
                type="button"
                onClick={() => arrange(past[past.length - 1], true)}
              >
                {t('schedule.undo')} · {c.block}
              </button>
            )}
          </div>
          {w && v && (!quick.trim() || parsed) && (
            <div className="wl-preview" aria-live="polite">
              <div
                className="wl-plot"
                aria-hidden="true"
                data-edit={interactive}
                onPointerDown={(e) => {
                  if (!interactive) return;
                  const index = (e.target as HTMLElement).closest<HTMLElement>(
                    '[data-block]',
                  )?.dataset.block;
                  if (index === undefined) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ from: Number(index), to: Number(index) });
                }}
                onPointerMove={(e) => {
                  if (!drag) return;
                  const index = document
                    .elementFromPoint(e.clientX, e.clientY)
                    ?.closest<HTMLElement>('[data-block]')?.dataset.block;
                  if (index !== undefined && Number(index) !== drag.to)
                    setDrag({ ...drag, to: Number(index) });
                }}
                onPointerUp={() => {
                  if (drag && drag.from !== drag.to)
                    move(drag.from, drag.to - drag.from);
                  setDrag(null);
                }}
                onLostPointerCapture={() => setDrag(null)}
              >
                <i style={{ flex: w.warmup * 60 }} />
                {v.groups.map((g, j) => (
                  <span
                    key={j}
                    data-block={g.blockIndex}
                    data-from={drag?.from === g.blockIndex}
                    data-to={drag?.to === g.blockIndex}
                    style={{
                      flex: g.reps * g.steps.reduce((n, s) => n + s.seconds, 0),
                    }}
                  >
                    {Array.from({ length: g.reps }, (_, r) =>
                      g.steps.map((s, k) => {
                        const Bar = s.kind === 'work' ? 'b' : 'i';
                        return (
                          <Bar
                            key={r + '-' + k}
                            style={{
                              flex: s.seconds,
                              height:
                                Math.min(100, (65 * paces.easy) / s.pace) + '%',
                            }}
                          />
                        );
                      }),
                    )}
                  </span>
                ))}
                <i style={{ flex: w.cooldown * 60 }} />
              </div>
              <strong>
                {duration(v.totalMinutes)} ·{' '}
                {formatEstimatedDistance(v.distanceKm, unit, locale)}
              </strong>
              {original !== undefined && (
                <span className="wl-comparison">
                  <br />
                  {c.planned} {duration(original)} ·{' '}
                  {v.totalMinutes >= original ? '+' : '−'}
                  {duration(Math.abs(v.totalMinutes - original))}
                </span>
              )}
            </div>
          )}
          {error && <p role="alert">{c.error}</p>}
          {!quick.trim() && (
            <div className="wl-row">
              {editing !== null && editing >= 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (
                      confirm(c.remove + ' "' + workouts[editing].name + '"?')
                    )
                      persist(
                        workouts.filter((_, i) => i !== editing),
                        0,
                      );
                  }}
                >
                  {c.remove}
                </button>
              )}
              {(!renderExport || editing !== null) && (
                <button
                  type="button"
                  onClick={() => (editing !== null ? editList() : close?.())}
                >
                  {t('schedule.cancelSwap')}
                </button>
              )}
              {(editing !== null || (date && w)) && (
                <button className="btn btn-primary" disabled={!v || disabled}>
                  {editing === null ? c.apply : c.save}
                </button>
              )}
            </div>
          )}
        </footer>
      </form>
    </>
  );
  if (renderExport)
    return (
      <>
        <section ref={inline} className="wl" aria-labelledby="wl-title">
          {content}
        </section>
        {editing === null && w && v && renderExport(w)}
      </>
    );
  return (
    <dialog
      className="wl"
      ref={dialog}
      onCancel={close}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close?.();
        }
      }}
      aria-labelledby="wl-title"
    >
      {content}
    </dialog>
  );
}
