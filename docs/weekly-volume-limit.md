# Weekly volume limit

The weekly planner uses the discrete schedules in Copeland's book, from 4.5
through 9 hours. Nine hours is the largest implemented template, not a claim
that the method prohibits more training. The input chooses the nearest template;
actual duration varies with workout estimates and running-day adaptations.
Removing days removes easy runs rather than redistributing their time.

The dated marathon build is a separate, approximately 8-hour book schedule.
Weekly hours do not scale it. The build adjusts long runs for estimated finish
time up to three hours and removes weekday easy runs for fewer running days.
Race weeks, taper, workout spacing and pinned races constrain additional volume.

A higher input limit alone would select the same nine-hour template. New tiers
would need an explicit prescription for easy mileage and doubles, adaptations
for four to seven running days, and validation of estimates, marathon weeks,
sharing, saved plans, exports and sync. The current templates do not establish
how to allocate that extra time. No additional sub-threshold work is prescribed
here. PR #114 proposes a broader set of tiers and a distance input; it requires
separate review of those prescriptions and interactions.
