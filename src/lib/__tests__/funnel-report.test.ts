import { describe, expect, it } from 'vitest';
import {
  classifyMonetization,
  normalizeSince,
  parseKvLine,
  summarize,
} from '../../../scripts/funnel-report.mjs';

describe('funnel-report', () => {
  it('converts day durations to Docker-compatible hours', () => {
    expect(normalizeSince('14d')).toBe('336h');
    expect(normalizeSince('7d')).toBe('168h');
    expect(normalizeSince('48h')).toBe('48h');
  });

  it('decodes funnel and monetization log lines', () => {
    const funnel = parseKvLine(
      'funnel 2026-12-22T08:03:14+00:00 event=monetization_impression locale=fr path=%2Ffr%2Fplan%2F detail=block%3Dgear-strip%2Cplacement%3Dplan-strip',
    ) as {
      kind: string;
      path?: string;
      detailMap: Map<string, string>;
    } | null;
    expect(funnel).not.toBeNull();
    expect(funnel?.kind).toBe('funnel');
    expect(funnel?.path).toBe('/fr/plan/');
    expect(funnel?.detailMap.get('block')).toBe('gear-strip');
    expect(funnel?.detailMap.get('placement')).toBe('plan-strip');

    const view = parseKvLine(
      'monetization 2026-12-22T08:03:15+00:00 type=truelabs_view placement=plan item=truehrv locale=fr path=- delivery=-',
    );
    expect(view).not.toBeNull();
    expect(classifyMonetization(view)).toBe('truelabs_impression');
  });

  it('separates truelabs_view impressions from real outbound clicks and newsletter events', () => {
    const lines = [
      'funnel 2026-12-22T08:00:00+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dsupport-card%2Cplacement%3Dplan',
      'monetization 2026-12-22T08:00:01+00:00 type=truelabs_view placement=plan item=truehrv locale=en path=- delivery=-',
      'monetization 2026-12-22T08:00:02+00:00 type=truelabs_view placement=plan item=truealpha1 locale=en path=- delivery=-',
      'monetization 2026-12-22T08:00:03+00:00 type=truelabs placement=plan item=truehrv locale=en path=- delivery=-',
      'monetization 2026-12-22T08:00:04+00:00 type=support placement=plan item=buy-me-a-coffee locale=en path=%2Fen%2Fplan%2F delivery=-',
      'monetization 2026-12-22T08:00:05+00:00 type=newsletter placement=plan item=retest-signup locale=en path=%2Fen%2Fplan%2F delivery=jsonp',
    ];
    const records = lines.map(parseKvLine).filter(Boolean);
    const summary = summarize(records);

    expect(summary.monetizationImpressionTotal).toBe(1);
    expect(summary.truelabsImpressionTotal).toBe(2);
    expect(summary.outboundClickTotal).toBe(2);
    expect(summary.newsletterTotal).toBe(1);
    expect(summary.truelabsViewsByKey.get('plan|truehrv')).toBe(1);
    expect(summary.truelabsClicksByKey.get('plan|truehrv')).toBe(1);
    expect(summary.outboundClicksByType.get('support')).toBe(1);
    expect(summary.outboundClicksByType.get('truelabs')).toBe(1);
    expect(summary.outboundClicksByType.get('truelabs_view')).toBeUndefined();
    expect(summary.newsletterByDelivery.get('jsonp')).toBe(1);
  });
});
