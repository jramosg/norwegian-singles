# Cycling alongside a running plan

Issue: https://github.com/jramosg/norwegian-singles/issues/164

## Decision needed

The feedback asks whether cycling can be integrated, but does not describe a
schedule. Before implementing, collect examples from runners who cycle: a week
with days, durations and effort, whether rides recur, and whether a ride replaces
a run. Ask how they use rest days, marathon builds and Intervals.icu. In
particular, decide whether adding a ride to a rest day should be allowed and how
it should be described. The planner cannot infer recovery from duration alone.

## Current workaround

A runner can change run frequency and reorder the running week, then schedule
rides separately in a calendar or Intervals.icu. This keeps bike time out of
running mileage and running targets. The planner does not show the rides or
combined time, assess their recovery impact, or export them. A day labelled
rest in the planner is a rest from the plan, not necessarily a rest day after
a ride is added elsewhere.

## Candidate first version

After validating the examples, consider optional manual rides alongside the
running schedule. The runner supplies a day, duration and free-text description;
the app does not generate workouts, prescribe effort, replace runs, or adjust
running sessions. Allow multiple activities per day without changing the existing
running day or its order. Make clear that the runner is responsible for recovery.
Treat this as a proposal, not a training recommendation.

Show running time and cycling time separately, with an explicitly labelled sum
of scheduled time. Keep running distance and running quality-volume calculations
unchanged. Do not calculate cycling distance, power, intensity, or load from
running VDOT or pace. If cycling load is later recorded, keep it sport-specific
and do not add unlike load measures together.

Decide the recurrence model before building: a weekly ride could repeat in the
weekly plan, but automatically repeating it through a dated marathon build,
taper or race day may be inappropriate. Decide whether rides belong to shared
links and which export scopes include them. Specify editing, deletion, duplicate
rides and the treatment of existing saved plans before choosing a storage format.
An absent ride collection must retain the current behavior of old plans and URLs.

## Implementation boundaries

- `WeeklyPlan.days` currently contains one running or rest entry per day. Keep
  manually entered rides separate from this model and from running adaptation.
- `SavedPlan` stores inputs and paces; `storage.ts` validates saved inputs and
  `plan-url.ts` encodes shared state. Any new persisted data needs validation,
  migration behavior and a deliberate sharing policy.
- `workout-export.ts` builds weekly, taper and marathon schedules. Its Intervals
  payload currently hard-codes `Run`, and its IDs use date and slot order. A
  ride must never be serialized as a run. Verify the destination's supported ride
  payload and use stable sport-specific IDs so adding, editing or deleting a
  ride cannot overwrite a run or change its existing ID. Define deletion and
  re-sync behavior explicitly; an upsert alone does not remove old events.
- Decide per format whether manual rides are included. Calendar and CSV can
  represent unstructured entries once designed; Intervals text and sync need a
  verified sport-aware representation. FIT and ZWO currently produce structured
  running workouts, so omit rides until a valid cycling representation exists
  and tell the runner what is omitted. Preserve running-only output and IDs.
- Localize all copy in the seven supported languages. Use the existing visual
  system and keyboard controls, and check mobile, desktop and both color themes.

## Acceptance checks for an implementation

1. Collect representative schedules and record the decisions above, including
   rest days, repetition, race weeks and export scope.
2. Add, edit and delete rides next to a run and on an otherwise empty day.
   Reload and share as specified. Existing saved plans, units, running totals,
   pace targets and running-only exports must remain unchanged.
3. Check separate running and cycling time, combined time, multiple rides and
   invalid input. No cycling field may consume a running pace or VDOT target.
4. Exercise each export through its UI. Inspect calendar and CSV entries, workout
   files and omission notices. Test Intervals payloads and mocked sync for sport,
   dates, repeat sync, ID collisions, edits and deletion policy. Do not use live
   user data. Check overlapping weekly and marathon scopes.
5. Test keyboard operation, narrow and wide layouts, light and dark themes, and
   all locales with representative data. Include screenshots in the implementation
   PR and state any external integration that could not be verified.

## Related work

Open PR #115 changes workout editing, storage, URLs and exports. Open PR #110
changes calendar export dates and export code. Neither is a prerequisite for
this discovery document; an implementation must reconcile their final designs
if they merge. Other plan-view and localization refactors may also affect the
implementation.
