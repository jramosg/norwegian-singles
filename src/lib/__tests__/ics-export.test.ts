import { describe, expect, it } from 'vitest';
import { createPlan } from '../plan-generator';
import { getPlanByHours } from '../training-plans';
import {
  escapeIcsText,
  foldIcsLine,
  generateMarathonBuildIcs,
  generateWeeklyPlanIcs,
  getNextMonday,
} from '../ics-export';
import { formatPace } from '../paces';

const FIXED_STAMP = new Date('2026-05-01T12:00:00Z');
const MONDAY = new Date(2026, 4, 4); // Monday, May 4, 2026

function unfoldIcs(ics: string): string {
  return ics.replace(/\r\n /g, '');
}

describe('ics-export utilities', () => {
  it('escapes commas, semicolons, backslashes, and newlines per RFC 5545', () => {
    expect(escapeIcsText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne');
  });

  it('folds lines longer than 75 UTF-8 octets cleanly', () => {
    const longLine = `DESCRIPTION:${'Sub-threshold pace '.repeat(10)}`;
    const folded = foldIcsLine(longLine);
    const encoder = new TextEncoder();
    for (const segment of folded.split('\r\n')) {
      expect(encoder.encode(segment).length).toBeLessThanOrEqual(75);
    }
    expect(unfoldIcs(folded)).toBe(longLine);
  });

  it('computes the next Monday (or same day if already Monday)', () => {
    expect(getNextMonday(new Date(2026, 4, 4)).getDay()).toBe(1); // Mon -> Mon
    expect(getNextMonday(new Date(2026, 4, 4)).getDate()).toBe(4);
    expect(getNextMonday(new Date(2026, 4, 5)).getDate()).toBe(11); // Tue -> next Mon
    expect(getNextMonday(new Date(2026, 4, 10)).getDate()).toBe(11); // Sun -> next Mon
  });
});

describe('generateWeeklyPlanIcs', () => {
  const plan = createPlan({ time5K: '20:00', weeklyHours: 6, unit: 'km' });

  it('produces valid RFC 5545 VCALENDAR with CRLF endings and <= 75 octet lines (km)', () => {
    const weekly = getPlanByHours(6);
    const ics = generateWeeklyPlanIcs(weekly, plan.paces, 'km', {
      startDate: MONDAY,
      dtStamp: FIXED_STAMP,
    });

    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');

    const encoder = new TextEncoder();
    for (const line of ics.split('\r\n')) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }

    const unfolded = unfoldIcs(ics);
    const events = unfolded.match(/BEGIN:VEVENT/g) ?? [];
    expect(events).toHaveLength(7); // 6h plan has 7 active days
    expect(unfolded).toContain('DTSTART;VALUE=DATE:20260504');
    expect(unfolded).toContain('DTEND;VALUE=DATE:20260505');
    expect(unfolded).toContain('RRULE:FREQ=WEEKLY;COUNT=6');

    expect(unfolded).toContain(
      `${formatPace(plan.paces.rep10min, 'km')} min/km`,
    );
    expect(unfolded).toContain(
      `${formatPace(plan.paces.rep6min, 'km')} min/km`,
    );
    expect(unfolded).toContain(
      `${formatPace(plan.paces.rep3min, 'km')} min/km`,
    );
    expect(unfolded).toContain(`${formatPace(plan.paces.easy, 'km')} min/km`);
  });

  it('formats paces in min/mi when mile unit is selected', () => {
    const weekly = getPlanByHours(6);
    const ics = generateWeeklyPlanIcs(weekly, plan.paces, 'mile', {
      startDate: MONDAY,
      dtStamp: FIXED_STAMP,
    });
    const unfolded = unfoldIcs(ics);

    expect(unfolded).toContain(
      `${formatPace(plan.paces.rep10min, 'mile')} min/mi`,
    );
    expect(unfolded).toContain(
      `${formatPace(plan.paces.rep6min, 'mile')} min/mi`,
    );
    expect(unfolded).toContain(
      `${formatPace(plan.paces.rep3min, 'mile')} min/mi`,
    );
    expect(unfolded).toContain(`${formatPace(plan.paces.easy, 'mile')} min/mi`);
    expect(unfolded).not.toContain('min/km');
  });

  it('skips rest days on the 4.5h plan and formats double days on the 9h plan', () => {
    const plan45 = getPlanByHours(4.5);
    const ics45 = unfoldIcs(
      generateWeeklyPlanIcs(plan45, plan.paces, 'km', {
        startDate: MONDAY,
        dtStamp: FIXED_STAMP,
      }),
    );
    expect(ics45.match(/BEGIN:VEVENT/g)).toHaveLength(6); // Monday is rest

    const plan9 = getPlanByHours(9);
    const ics9 = unfoldIcs(
      generateWeeklyPlanIcs(plan9, plan.paces, 'km', {
        startDate: MONDAY,
        dtStamp: FIXED_STAMP,
      }),
    );
    expect(ics9.match(/BEGIN:VEVENT/g)).toHaveLength(7);
    expect(ics9).toContain('Double Easy Run');
  });
});

describe('generateMarathonBuildIcs', () => {
  const plan = createPlan({
    time5K: '19:30',
    weeklyHours: 7,
    unit: 'km',
    marathonDate: '2026-10-18',
  });

  it('exports all 15 weeks (105 dated sessions) ending on marathon race day in km', () => {
    const ics = generateMarathonBuildIcs('2026-10-18', plan.paces, 'km', {
      dtStamp: FIXED_STAMP,
    });
    const unfolded = unfoldIcs(ics);

    expect(unfolded.match(/BEGIN:VEVENT/g)).toHaveLength(105);
    expect(unfolded).toContain('W1 Easy Run');
    expect(unfolded).toContain('W15 Race: Marathon');
    expect(unfolded).toContain(
      `${formatPace(plan.paces.marathonPace, 'km')} min/km`,
    );
    expect(unfolded).toContain(
      `${formatPace(plan.paces.rep10min, 'km')} min/km`,
    );
  });

  it('exports marathon build paces in min/mi when mile unit is selected', () => {
    const ics = generateMarathonBuildIcs('2026-10-18', plan.paces, 'mile', {
      dtStamp: FIXED_STAMP,
    });
    const unfolded = unfoldIcs(ics);

    expect(unfolded).toContain(
      `${formatPace(plan.paces.marathonPace, 'mile')} min/mi`,
    );
    expect(unfolded).toContain(`${formatPace(plan.paces.easy, 'mile')} min/mi`);
    expect(unfolded).not.toContain('min/km');
  });
});
