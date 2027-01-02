# Bakken-inspired pace model

The app applies this option to regular sub-threshold and easy runs. NSM book paces remain the default. Both models use the same fitness input and race-time estimates. The Bakken model can prescribe a faster easy pace than the book model for the same runner. The conservative adjustment applies to the threshold reps.

## Reference and calculation

The implementation was derived from the displayed inputs and outputs of [Marius Bakken's public pace calculator](https://www.mariusbakken.com/vdot.html) and the existing Daniels race formula. The reference browser exposed race results for 5K, 10K, half marathon and marathon. The fixture file contains 25 browser observations covering those distances. Each row gives distance in meters, finish time, and the five fast-to-slow pairs in seconds per kilometer, in the order easy, 45 seconds to 1 minute, 1 to 3 minutes, 4 to 5 minutes, and 8 to 12 minutes. [Browser fixtures](../src/lib/__tests__/fixtures/bakken-browser.json)

Use the unrounded Daniels VDOT from the entered race. For an oxygen cost of `q`, solve `q = -4.6 + 0.182258v + 0.000104v²` for the positive velocity `v` in meters per minute. Convert it to pace with `60,000 / v`. The threshold anchor uses `q = 0.88 × VDOT`. The easy bounds use `0.65 × VDOT` and `0.59 × VDOT`. When the runner enters LT2 pace in the plan form, use that pace as the threshold anchor and the app's existing LT2-derived VDOT for the easy bounds.

Multiply **seconds per kilometer** at the threshold anchor by these factors. Applying the same percentages to speed would give different results. Keep full precision until display. Convert the pace to seconds per mile before rounding and take the reciprocal for treadmill speed. For example, the 3-minute band for 35:40 is 6:01 to 6:08 min/mi (9.8 to 10.0 mph). The reference displayed 5:60 for the fast end of easy pace at 46:00. The app displays 6:00.

| Published rep duration | Threshold pace factors | 35:40 10K, min/km |
| --- | --- | --- |
| 45 seconds to 1 minute | 0.99 to 1.01 | 3:40 to 3:44 |
| 1 to 3 minutes | 1.01 to 1.03 | 3:44 to 3:49 |
| 4 to 5 minutes | 1.03 to 1.06 | 3:49 to 3:55 |
| 8 to 12 minutes | 1.06 to 1.09 | 3:55 to 4:02 |

For the same 35:40 10K, HRmax 178 gives 107 to 125 bpm and 4:44 to 5:07 min/km for easy running. HRmax 190 gives 114 to 133 bpm with identical pace outputs. The app uses the pace output and has no HRmax input for this model. Adding a 30:00 5K alongside the 35:40 10K also left the reference on the 10K-derived targets. The app uses the race selected by the runner.

## Mapping to scheduled workouts

The reference has no individual duration input. The app chooses the nearest published duration band, favoring the longer band on ties. In the 3-to-4-minute gap the cutoff is 3:30, and in the 5-to-8-minute gap it is 6:30. Exactly 1 minute uses the 1-to-3-minute band. Outside the published span, use the nearest end band. Weekly sessions and their distance-based variants use the planned rep category. In particular, 6-minute reps use the 4-to-5-minute band, while 10-minute and 12-minute reps use the 8-to-12-minute band.

| 35:40 10K | NSM book (min/km) | Bakken-inspired (min/km) | Bakken-inspired (km/h) |
| --- | --- | --- | --- |
| 3-minute reps | 3:37 to 3:43 | 3:44 to 3:49 | 15.7 to 16.1 |
| 6-minute reps | 3:42 to 3:48 | 3:49 to 3:55 | 15.3 to 15.7 |
| 10-minute reps | 3:50 to 3:56 | 3:55 to 4:02 | 14.9 to 15.3 |
| Easy | 4:55 to 5:15 | 4:44 to 5:07 | 11.7 to 12.7 |

Distance estimates and single-value targets use the midpoint of the Bakken pace band. The easy band applies to easy runs, warm-up and cool-down. Recovery uses the easy midpoint where the format sets a target or estimates distance. FIT and Intervals.icu retain open recovery targets. Marathon-pace work and the prescribed 10K taper target keep their book targets. Scheduled custom workouts retain explicit pace targets.

## Reproduce the checks

Open the reference, leave HRmax at 178, clear all race fields, and enter one fixture result at a time. Compare the displayed pace endpoints with `pnpm test src/lib/__tests__/bakken-paces.test.ts`. For the browser flow, run `pnpm exec playwright install --only-shell chromium` and `pnpm test:e2e`. The browser tests exercise the model selector, a legacy plan edit, a shared plan in a fresh browser context, CSV download, a mocked Intervals.icu upload, and the mobile VDOT table in metric and imperial units.

The public reference does not provide mile or treadmill outputs. Those conversions were checked against the model's unrounded pace bounds. Live Intervals.icu uploads and imports on physical watches or treadmills were outside verification.

![Desktop training form and live Bakken pace preview](images/bakken-pace-preview.png)

![Mobile VDOT calculator showing Bakken road paces and treadmill speeds](images/bakken-vdot-mobile.png)
