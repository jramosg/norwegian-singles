import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { createPlan } from '../../../lib/plan-generator';
import { buildAdaptedWeeklyPlan } from '../../../lib/training-plans';
import { parseBlocks } from '../../../lib/workout-shorthand';
import {
  scheduleWorkout,
  buildIntervalsIcuEvents,
  generateIcs,
} from '../../../lib/workout-export';
import {
  getPlanViewerCopy,
  getWorkoutBuilderCopy,
  getWorkoutExportCopy,
} from '../../../i18n/island-copy';
import PlanViewer from '../PlanViewer';
import WorkoutLibrary from '../WorkoutLibrary';

const plan = createPlan({
  unit: 'km',
  weeklyHours: 6,
  raceDistance: '5K',
  raceTime: '21:11',
  workoutSettings: { warmup: { minutes: 25 }, cooldown: { minutes: 15 } },
});
const { input, paces } = plan;
const workout = {
  name: 'Track',
  warmup: 10,
  cooldown: 5,
  blocks: parseBlocks('2x15x45-15;2min', paces, 'km')!,
};

it('compares a replacement with the same personalized duration as the Tuesday card', () => {
  const session = buildAdaptedWeeklyPlan(6, {}).days[1];
  const card = renderToStaticMarkup(
    createElement(PlanViewer, {
      locale: 'en',
      copy: getPlanViewerCopy('en'),
      initialPlan: plan,
    }),
  );
  const preview = renderToStaticMarkup(
    createElement(WorkoutLibrary, {
      locale: 'en',
      copy: getWorkoutBuilderCopy('en'),
      input,
      paces,
      unit: 'km',
      session,
      workouts: [workout],
      save: () => true,
    }),
  );
  expect(card).toContain('73 min total');
  expect(preview).toContain('Planned 73 min · −26 min');
});

it('exports one Wednesday workout without replacing the plan event for that date', () => {
  const copy = getWorkoutExportCopy('en');
  const session = scheduleWorkout(workout, paces, 'km', copy, '2027-01-13');
  const events = buildIntervalsIcuEvents([session], { unit: 'km' });
  expect(events).toHaveLength(1);
  expect(events[0].start_date_local).toBe('2027-01-13T00:00:00');
  const planEvent = buildIntervalsIcuEvents(
    [{ ...session, standalone: false }],
    { unit: 'km' },
  )[0];
  expect(events[0].external_id).not.toBe(planEvent.external_id);
  expect(
    buildIntervalsIcuEvents([{ ...session, title: 'Edited' }], {
      unit: 'km',
    })[0].external_id,
  ).toBe(events[0].external_id);
  expect(generateIcs([session], { unit: 'km', copy, scope: '1w' })).toContain(
    '20270113',
  );
});
