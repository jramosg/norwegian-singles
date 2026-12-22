import { describe, expect, it } from 'vitest';
import {
  buildBlockCtrRows,
  buildInsights,
  buildJsonSummary,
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

  it('classifies newsletter_confirmed separately from legacy attempts without inflating outbound clicks', () => {
    const confirmed = parseKvLine(
      'monetization 2026-12-22T08:10:00+00:00 type=newsletter_confirmed placement=plan item=retest-reminder locale=en path=%2Fen%2Fplan%2F delivery=verified',
    );
    expect(confirmed).not.toBeNull();
    expect(classifyMonetization(confirmed)).toBe('newsletter');

    const lines = [
      'monetization 2026-12-22T08:10:00+00:00 type=newsletter_confirmed placement=plan item=retest-reminder locale=en path=%2Fen%2Fplan%2F delivery=verified',
      'monetization 2026-12-22T08:10:01+00:00 type=newsletter_confirmed placement=vdot-results-retest item=retest-reminder locale=en path=%2Fen%2Fvdot%2F delivery=verified',
      'monetization 2026-12-22T08:10:02+00:00 type=newsletter placement=plan item=retest-signup locale=en path=%2Fen%2Fplan%2F delivery=jsonp',
      'monetization 2026-12-22T08:10:03+00:00 type=newsletter_attempt placement=plan item=retest-signup locale=en path=%2Fen%2Fplan%2F delivery=jsonp',
      'monetization 2026-12-22T08:10:04+00:00 type=support placement=plan item=buy-me-a-coffee locale=en path=%2Fen%2Fplan%2F delivery=-',
    ];
    const records = lines.map(parseKvLine).filter(Boolean);
    const summary = summarize(records);

    expect(summary.outboundClickTotal).toBe(1);
    expect(summary.newsletterTotal).toBe(4);
    expect(summary.newsletterConfirmedTotal).toBe(2);
    expect(summary.newsletterAttemptTotal).toBe(2);
    expect(summary.newsletterByDelivery.get('verified')).toBe(2);
    expect(summary.newsletterByDelivery.get('jsonp')).toBe(2);
    expect(
      summary.outboundClicksByType.get('newsletter_confirmed'),
    ).toBeUndefined();

    const json = buildJsonSummary(
      records,
      { stdin: true, container: 'norwegian-singles', since: '14d', days: 7 },
      null,
    );
    expect(json.current.outboundClicks).toBe(1);
    expect(json.current.newsletter).toBe(4);
    expect(json.current.newsletterConfirmed).toBe(2);
    expect(json.current.newsletterAttempts).toBe(2);
  });

  it('routes /events/funnel block=truelabs impressions into TrueLabs totals alongside legacy truelabs_view', () => {
    const lines = [
      'funnel 2026-12-22T08:15:00+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dtruelabs%2Cplacement%3Dplan%2Citem%3Dtruehrv',
      'funnel 2026-12-22T08:15:01+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dtruelabs%2Cplacement%3Dplan%2Citem%3Dtruealpha1',
      'monetization 2026-12-22T08:15:02+00:00 type=truelabs_view placement=plan item=truehrv locale=en path=- delivery=-',
      'funnel 2026-12-22T08:15:03+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dsupport-card%2Cplacement%3Dplan',
      'monetization 2026-12-22T08:15:04+00:00 type=truelabs placement=plan item=truehrv locale=en path=%2Fen%2Fplan%2F delivery=-',
    ];
    const records = lines.map(parseKvLine).filter(Boolean);
    const summary = summarize(records);

    expect(summary.truelabsImpressionTotal).toBe(3);
    expect(summary.monetizationImpressionTotal).toBe(1);
    expect(summary.impressionsByPlacement.get('plan')).toBe(1);
    expect(
      summary.impressionsByBlockPlacement.get('truelabs|plan'),
    ).toBeUndefined();
    expect(summary.truelabsViewsByKey.get('plan|truehrv')).toBe(2);
    expect(summary.truelabsViewsByKey.get('plan|truealpha1')).toBe(1);
    expect(summary.truelabsClicksByKey.get('plan|truehrv')).toBe(1);
    expect(summary.byDay.get('2026-12-22')?.impressions).toBe(4);
  });

  it('isolates Block CTR by (block, placement) and pairs retest-signup with newsletter counts', () => {
    const lines = [
      // Shared placement "plan" with three distinct blocks
      'funnel 2026-12-22T08:20:00+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dsupport-card%2Cplacement%3Dplan',
      'funnel 2026-12-22T08:20:01+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dsupport-card%2Cplacement%3Dplan',
      'funnel 2026-12-22T08:20:02+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Drecommendations%2Cplacement%3Dplan',
      'funnel 2026-12-22T08:20:03+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dretest-signup%2Cplacement%3Dplan',
      'funnel 2026-12-22T08:20:04+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dretest-signup%2Cplacement%3Dplan',
      // Only support clicked once, newsletter confirmed once, 0 affiliate clicks
      'monetization 2026-12-22T08:20:05+00:00 type=support placement=plan item=buy-me-a-coffee locale=en path=%2Fen%2Fplan%2F delivery=-',
      'monetization 2026-12-22T08:20:06+00:00 type=newsletter_confirmed placement=plan item=retest-reminder locale=en path=%2Fen%2Fplan%2F delivery=verified',
    ];
    const records = lines.map(parseKvLine).filter(Boolean);
    const summary = summarize(records);
    const rows = buildBlockCtrRows(summary);

    const supportRow = rows.find(
      (r: { block: string; placement: string }) =>
        r.block === 'support-card' && r.placement === 'plan',
    );
    const recRow = rows.find(
      (r: { block: string; placement: string }) =>
        r.block === 'recommendations' && r.placement === 'plan',
    );
    const retestRow = rows.find(
      (r: { block: string; placement: string }) =>
        r.block === 'retest-signup' && r.placement === 'plan',
    );

    expect(supportRow).toEqual({
      block: 'support-card',
      placement: 'plan',
      conversionType: 'support',
      impressions: 2,
      conversions: 1,
    });
    expect(recRow).toEqual({
      block: 'recommendations',
      placement: 'plan',
      conversionType: 'affiliate',
      impressions: 1,
      conversions: 0,
    });
    expect(retestRow).toEqual({
      block: 'retest-signup',
      placement: 'plan',
      conversionType: 'newsletter',
      impressions: 2,
      conversions: 1,
    });
  });

  it('evaluates zero-conversion warnings per (block, placement) and excludes retest-signup', () => {
    const lines: string[] = [];
    for (let i = 0; i < 20; i += 1) {
      const sec = String(i).padStart(2, '0');
      // retest-signup has 20 impressions and 0 outbound clicks -> must NOT warn
      lines.push(
        `funnel 2026-12-22T09:00:${sec}+00:00 event=monetization_impression locale=en path=%2Fen%2Fvdot%2F detail=block%3Dretest-signup%2Cplacement%3Dvdot-results-retest`,
      );
      // recommendations at plan has 20 impressions and 0 affiliate clicks -> MUST warn even though support-card at plan has clicks
      lines.push(
        `funnel 2026-12-22T09:01:${sec}+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Drecommendations%2Cplacement%3Dplan`,
      );
      lines.push(
        `funnel 2026-12-22T09:02:${sec}+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dsupport-card%2Cplacement%3Dplan`,
      );
    }
    lines.push(
      'monetization 2026-12-22T09:03:00+00:00 type=support placement=plan item=buy-me-a-coffee locale=en path=%2Fen%2Fplan%2F delivery=-',
    );

    const records = lines.map(parseKvLine).filter(Boolean);
    const summary = summarize(records);
    const insights = buildInsights(summary);

    expect(
      insights.some(
        (msg: string) =>
          msg.includes('recommendations') && msg.includes('plan'),
      ),
    ).toBe(true);
    expect(insights.some((msg: string) => msg.includes('support-card'))).toBe(
      false,
    );
    expect(
      insights.some((msg: string) => msg.includes('vdot-results-retest')),
    ).toBe(false);
    expect(insights.some((msg: string) => msg.includes('retest-signup'))).toBe(
      false,
    );
  });

  it('parses and aggregates newsletter_proxy logs without skewing localeStats, funnelTotal, or outboundClickTotal', () => {
    const lines = [
      'funnel 2026-12-22T10:00:00+00:00 event=training_plan_generate locale=en path=%2Fen%2Fplan%2F detail=raceDistance%3D5k',
      'newsletter_proxy 2026-12-22T10:00:01+00:00 method=POST status=200 upstream_status=200',
      'newsletter_proxy 2026-12-22T10:00:02+00:00 method=POST status=200 upstream_status=200',
      'newsletter_proxy 2026-12-22T10:00:03+00:00 method=POST status=429 upstream_status=-',
      'newsletter_proxy 2026-12-22T10:00:04+00:00 method=POST status=502 upstream_status=502',
    ];
    const records = lines.map(parseKvLine).filter(Boolean);
    expect(records).toHaveLength(5);

    const summary = summarize(records);
    expect(summary.funnelTotal).toBe(1);
    expect(summary.outboundClickTotal).toBe(0);
    expect(summary.localeStats.get('en')?.total).toBe(1);
    expect(summary.localeStats.get('unknown')).toBeUndefined();

    expect(summary.newsletterProxy.total).toBe(4);
    expect(summary.newsletterProxy.ok2xx).toBe(2);
    expect(summary.newsletterProxy.rateLimited429).toBe(1);
    expect(summary.newsletterProxy.error5xx).toBe(1);
    expect(summary.newsletterProxy.acceptanceRate).toBeCloseTo(0.5);
    expect(summary.newsletterProxy.byStatus.get('200')).toBe(2);
    expect(summary.newsletterProxy.byStatus.get('429')).toBe(1);
    expect(summary.newsletterProxy.byStatus.get('502')).toBe(1);
    expect(summary.newsletterProxy.byUpstreamStatus.get('200')).toBe(2);
    expect(summary.newsletterProxy.byUpstreamStatus.get('-')).toBe(1);
    expect(summary.newsletterProxy.byUpstreamStatus.get('502')).toBe(1);

    const json = buildJsonSummary(
      records,
      { stdin: true, container: 'norwegian-singles', since: '14d', days: 7 },
      null,
    );
    expect(json.current.newsletterProxy.total).toBe(4);
    expect(json.current.newsletterProxy.ok2xx).toBe(2);
    expect(json.current.newsletterProxy.rateLimited429).toBe(1);
    expect(json.current.newsletterProxy.error5xx).toBe(1);
    expect(json.current.newsletterProxy.acceptanceRate).toBeCloseTo(0.5);
    expect(json.insights.some((msg: string) => msg.includes('5xx error'))).toBe(
      true,
    );
    expect(json.insights.some((msg: string) => msg.includes('HTTP 429'))).toBe(
      true,
    );
  });
});
