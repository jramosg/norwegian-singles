# Dated plans for 5K, 10K, and half marathon

[Issue #163][issue] · Proposal for review

## Decision

Approve a **race calendar for runners already following NSM** as the first
release. It repeats the runner's current week, then adjusts training around the
race. The 5K option treats the race as a fitness check. The 10K and half marathon
options use the existing taper and recovery patterns where the runner's schedule
can accommodate them.

A priority 5K taper or a distance-specific build needs a separate training
model. If either is required for the first release, agree on who the plan is
for, how it checks starting load and recovery, and what warrants changing
volume or intensity.
The form knows weekly hours and estimated fitness. Those inputs cannot tell us
how long the runner has sustained that load or how well they recover from races.

## What the sources support

- **Base week and progression.** The app's weekly templates cite Copeland's
  book. Copeland describes being ready to race 5K through half marathon while
  training consistently. The community guide describes holding a manageable
  workload, making small increases when ready, and updating paces after a
  representative result. Keep the chosen weekly load and paces in the dated
  plan until the runner edits them. A race date does not trigger a volume ramp,
  a longer long run, faster paces, or extra race-pace sessions.
  [Weekly templates][weekly] · [Copeland's account][copeland] ·
  [Community guide on progression][progression]
- **5K.** The community guide describes a routine 5K as a replacement for a
  quality session, with easy running afterward and room to shorten it. It makes
  an allowance for freshening up before a priority race. A 5,000 m review found
  benefits from reducing volume in trained runners, with varied protocols and
  results. [PR #69][dates] introduces a specific 5K taper and recovery without
  a source for either. For the first release, schedule a routine 5K as a fitness
  check and follow it with an easy run.
  [Community guide on racing][racing] · [5,000 m review][review]
- **10K and half marathon.** The repository credits the current taper and
  recovery examples to Copeland's Tables 3.1 and 3.4 (10K) and 3.5 and 3.6
  (half). The community guide describes a lighter finish to 10K race week, an
  earlier reduction for the half, and a return to quality guided by recovery.
  Keep the book attribution on those source examples. Label the generated
  calendar **Unofficial NSM adaptation**. Moving sessions to another weekday,
  capping them at the runner's usual load, and assigning workouts to dates are
  decisions made by the app. Review the book tables before attributing any new
  prescription to them.
  [Taper templates][tapers] · [Community guide on racing][racing]

## Planner flow

1. Use the existing training form and edit dialog. Add an optional **Race goal**
   group with a goal distance and a race date. Name the 5K option **5K fitness
   check**. Keep the recent race result or threshold pace under fitness input.
   A recent 5K can set paces for a half marathon goal. Selecting a marathon
   continues to use the current build.
2. With a shorter goal, open **Race plan** in the existing plan tabs. Show the
   target and local race date, the unofficial adaptation label, and dated weeks
   using the existing plan rows. Use the labels **Usual training**, **Race week**
   and **Recovery**. Beside the 5K race date, say "This 5K replaces a hard
   workout and can help you update your training paces."
3. Keep the window small. Let the runner choose a start date for up to six weeks
   of usual training before the race week, based on the existing six-week
   export option. Race week covers D−6 through race day. Show the next easy run
   after a 5K and up to seven days of recovery for 10K and half marathon. For a
   close race, show only the remaining days when creating the plan. Save the
   selected start date so the schedule does not slide when reopened. Keep the
   undated week and taper reference available.

## Scheduling and export review

- Derive the dated rows once and pass them to the viewer and exporters. Keep
  race day fixed and resolve the adapted weekly plan by the actual local
  weekday. Apply the race changes across week boundaries. The race counts as a
  quality session. Skip a nearby hard workout if the race would leave adjacent
  hard days. Keep rest days outside the race itself and preserve separate AM/PM
  sessions where both are kept. Cap modified-session work and total minutes at
  the usual slot. Compare pre-race training minutes separately from race time.
- In a four-day week with a Saturday 5K, the race can occupy a usual rest day.
  Drop the last planned quality session before the race and keep the next run
  easy. Keep the week at four running days. For a 10K or half on Saturday,
  D−3 falls on Wednesday. If the runner swapped Wednesday to rest, keep it as
  rest. The resolver in #69 currently returns `subt_modified` before checking
  for rest.
- Make the on-screen interval count, pace, and duration match the structured
  workout. The existing 10K table describes faster final reps, while the
  structured workout uses one pace range throughout. #69's 5K text says around
  10K pace, while its workout builder uses the six-minute Sub-T pace. Resolve
  that discrepancy for any template used in the dated plan. Export the race as
  a calendar event without watch workout steps.
- Keep the existing calendar and structured-export scopes. Add a dated scope
  backed by the same day and workout data. Check Intervals.icu with fixtures.
  Its date-and-slot IDs let overlapping workout uploads update the matching
  slots, but an upsert does not remove a workout that became a rest day or
  moved. Disclose that in the sync preview. Any removal needs a separate design
  with explicit confirmation.

## Release checks

- Cover a close 5K, a Saturday 10K, and a Sunday half over a daylight-saving
  change. Include a four-day week, a nine-hour plan with doubles, custom day
  order, and both week starts. Assert the exact race date, hard-day spacing,
  training minutes, and recovery rows in the view and export data. For example,
  a 10K on March 13, 2027 has race week March 7 to 13 and recovery March 14 to
  20 in New York. The clock change on March 14 must leave those dates intact.
- In the browser, generate and edit plans on desktop and a narrow phone. Check
  keyboard operation, local date labels, and all seven languages. Reuse the
  current controls, focus styling, and theme tokens. Verify both color-scheme
  preferences and check contrast in any dark theme available at implementation.
- Download calendar and structured files in km and mi. Check race-day dates,
  workout targets, and double-session entries. Exercise mocked Intervals.icu
  sync twice and compare the payload and IDs. Round-trip a new goal through
  the edit form, a saved plan, and a shared URL. Verify old saves, `m` marathon
  links, and the original weekly, marathon, and export flows.

## Open pull requests

This proposal has no code dependency. [#69][dates] already changes the form,
`tr` / `td` URL keys, storage, taper adaptation and export. Use one date contract
and one taper resolver if it lands. Keep `m` compatibility and review the 5K
workouts separately before enabling them. [#36][preferences] and [#68][backup]
touch saved or shared inputs. [#114][volume] and [#115][editor] change the
weekly load or individual sessions. [#128][viewer] and [#140][export] change
where plan rendering and export code live. Recheck those seams when implementing.

[issue]: https://github.com/jramosg/norwegian-singles/issues/163
[weekly]: ../src/lib/training-plans.ts
[tapers]: ../src/lib/tapering.ts
[copeland]: https://www.letsrun.com/forum/flat_read.php?page=218&thread=12130781
[progression]: https://norwegiansingles.run/section2_implementing_the_method.html
[racing]: https://norwegiansingles.run/section4_individualization_considerations.html
[review]: https://scielo.pt/scielo.php?pid=S1646-107X2024000300259&script=sci_arttext
[dates]: https://github.com/jramosg/norwegian-singles/pull/69
[preferences]: https://github.com/jramosg/norwegian-singles/pull/36
[backup]: https://github.com/jramosg/norwegian-singles/pull/68
[volume]: https://github.com/jramosg/norwegian-singles/pull/114
[editor]: https://github.com/jramosg/norwegian-singles/pull/115
[viewer]: https://github.com/jramosg/norwegian-singles/pull/128
[export]: https://github.com/jramosg/norwegian-singles/pull/140
