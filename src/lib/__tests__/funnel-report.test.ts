import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  blockToChannel,
  buildInsights,
  buildJsonSummary,
  classifyMonetization,
  normalizeSince,
  parseKvLine,
  summarize,
} from '../../../scripts/funnel-report.mjs';

const SCRIPT_PATH = fileURLToPath(
  new URL('../../../scripts/funnel-report.mjs', import.meta.url),
);

function runReportCli(input: string, args: string[] = ['--stdin']) {
  const res = spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    input,
    encoding: 'utf8',
  });
  expect(res.status, res.stderr).toBe(0);
  return res.stdout;
}

describe('funnel-report', () => {
  it('converts day durations to Docker-compatible hours', () => {
    expect(normalizeSince('14d')).toBe('336h');
    expect(normalizeSince('7d')).toBe('168h');
    expect(normalizeSince('48h')).toBe('48h');
  });

  it('decodes funnel, monetization, and newsletter_proxy log lines', () => {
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

    const confirmed = parseKvLine(
      'monetization 2026-12-22T08:03:16+00:00 type=newsletter_confirmed placement=plan item=retest-reminder locale=en path=%2Fen%2Fplan%2F delivery=verified',
    );
    expect(confirmed).not.toBeNull();
    expect(classifyMonetization(confirmed)).toBe('newsletter');

    const proxy = parseKvLine(
      'newsletter_proxy 2026-12-22T08:03:17+00:00 method=POST status=429 upstream_status=-',
    ) as {
      kind: string;
      method?: string;
      status?: string;
      upstream_status?: string;
    } | null;
    expect(proxy).not.toBeNull();
    expect(proxy?.kind).toBe('newsletter_proxy');
    expect(proxy?.method).toBe('POST');
    expect(proxy?.status).toBe('429');
    expect(proxy?.upstream_status).toBe('');
  });

  it('maps monetization blocks to their conversion channels', () => {
    expect(blockToChannel('support-card')).toBe('support');
    expect(blockToChannel('header-support')).toBe('support');
    expect(blockToChannel('footer-support')).toBe('support');
    expect(blockToChannel('live-preview-support')).toBe('support');
    expect(blockToChannel('recommendations-support')).toBe('support');
    expect(blockToChannel('vdot-chart-cta')).toBe('support');
    expect(blockToChannel('recommendations')).toBe('affiliate');
    expect(blockToChannel('gear-strip')).toBe('affiliate');
    expect(blockToChannel('book-card')).toBe('affiliate');
    expect(blockToChannel('retest-signup')).toBe('newsletter');
    expect(blockToChannel('future-block')).toBe('other');
  });

  it('separates legacy truelabs_view impressions from real outbound clicks and newsletter events', () => {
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
    // TrueLabs clicks are excluded from support|plan Block CTR so CTR stays 1/1 (100%), not 2/1 (200%).
    expect(summary.impressionsByChannelPlacement.get('support|plan')).toBe(1);
    expect(summary.outboundClicksByChannelPlacement.get('support|plan')).toBe(
      1,
    );
  });

  it('parses post-PR #92 9-line sample via CLI --stdin --json without dropping or misclassifying records', () => {
    const sample = [
      'funnel 2026-12-22T08:00:00+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dsupport-card%2Cplacement%3Dplan',
      'funnel 2026-12-22T08:00:01+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dretest-signup%2Cplacement%3Dplan',
      'funnel 2026-12-22T08:00:02+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dtruelabs%2Cplacement%3Dplan%2Citem%3Dtruehrv',
      'funnel 2026-12-22T08:00:03+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dtruelabs%2Cplacement%3Dplan%2Citem%3Dtruealpha1',
      'monetization 2026-12-22T08:00:04+00:00 type=truelabs placement=plan item=truehrv locale=en path=- delivery=-',
      'monetization 2026-12-22T08:00:05+00:00 type=support placement=plan item=buy-me-a-coffee locale=en path=%2Fen%2Fplan%2F delivery=-',
      'monetization 2026-12-22T08:00:06+00:00 type=newsletter_confirmed placement=plan item=retest-reminder locale=en path=%2Fen%2Fplan%2F delivery=verified',
      'newsletter_proxy 2026-12-22T08:00:07+00:00 method=POST status=200 upstream_status=200',
      'newsletter_proxy 2026-12-22T08:00:08+00:00 method=POST status=429 upstream_status=-',
    ].join('\n');

    const json = JSON.parse(runReportCli(sample, ['--stdin', '--json']));

    expect(json.parsedEvents).toBe(9);
    expect(json.current.truelabsImpressions).toBe(2);
    expect(json.current.monetizationImpressions).toBe(2);
    expect(json.current.newsletterImpressions).toBe(1);
    expect(json.current.newsletter).toBe(1);
    expect(json.current.newsletterProxyTotal).toBe(2);
    expect(json.current.newsletterProxyRateLimited).toBe(1);
    expect(json.current.newsletterProxyUpstreamErrors).toBe(0);
    expect(json.current.newsletterProxyByStatus).toEqual({
      '200': 1,
      '429': 1,
    });
    expect(json.current.newsletterProxyByUpstreamStatus).toEqual({
      '200': 1,
      '-': 1,
    });
    expect(json.current.outboundClicks).toBe(2);
    expect(json.current.outboundClicksByType).toEqual({
      truelabs: 1,
      support: 1,
    });
    expect(
      json.current.outboundClicksByType.newsletter_confirmed,
    ).toBeUndefined();
    expect(json.current.truelabsViewsByKey).toEqual({
      'plan|truehrv': 1,
      'plan|truealpha1': 1,
    });
    expect(json.current.truelabsClicksByKey).toEqual({
      'plan|truehrv': 1,
    });
    expect(json.current.impressionsByChannelPlacement).toEqual({
      'support|plan': 1,
    });
    expect(json.current.outboundClicksByChannelPlacement).toEqual({
      'support|plan': 1,
    });
    expect(json.insights.some((line: string) => line.includes('429'))).toBe(
      true,
    );
  });

  it('aggregates legacy and post-PR #92 TrueLabs and newsletter events consistently in one window', () => {
    const lines = [
      'monetization 2026-12-20T08:00:00+00:00 type=truelabs_view placement=plan item=truehrv locale=en path=- delivery=-',
      'funnel 2026-12-22T08:00:00+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dtruelabs%2Cplacement%3Dplan%2Citem%3Dtruehrv',
      'monetization 2026-12-20T08:01:00+00:00 type=newsletter placement=plan item=retest-signup locale=en path=%2Fen%2Fplan%2F delivery=jsonp',
      'monetization 2026-12-22T08:01:00+00:00 type=newsletter_confirmed placement=plan item=retest-reminder locale=en path=%2Fen%2Fplan%2F delivery=verified',
    ];
    const records = lines.map(parseKvLine).filter(Boolean);
    const summary = summarize(records);

    expect(summary.truelabsImpressionTotal).toBe(2);
    expect(summary.truelabsViewsByKey.get('plan|truehrv')).toBe(2);
    expect(summary.monetizationImpressionTotal).toBe(0);
    expect(summary.newsletterTotal).toBe(2);
    expect(summary.newsletterByDelivery.get('jsonp')).toBe(1);
    expect(summary.newsletterByDelivery.get('verified')).toBe(1);
    expect(summary.outboundClickTotal).toBe(0);
  });

  it('separates support, affiliate, and newsletter channels on shared placements in Section 7', () => {
    const lines = [
      // Shared placement=plan
      'funnel 2026-12-22T08:00:00+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dsupport-card%2Cplacement%3Dplan',
      'funnel 2026-12-22T08:00:01+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Drecommendations%2Cplacement%3Dplan',
      'funnel 2026-12-22T08:00:02+00:00 event=monetization_impression locale=en path=%2Fen%2Fplan%2F detail=block%3Dretest-signup%2Cplacement%3Dplan',
      'monetization 2026-12-22T08:00:03+00:00 type=support placement=plan item=buy-me-a-coffee locale=en path=%2Fen%2Fplan%2F delivery=-',
      'monetization 2026-12-22T08:00:04+00:00 type=affiliate placement=plan item=coros-pace4 locale=en path=%2Fen%2Fplan%2F delivery=-',
      'monetization 2026-12-22T08:00:05+00:00 type=newsletter_confirmed placement=plan item=retest-reminder locale=en path=%2Fen%2Fplan%2F delivery=verified',
      // Shared placement=landing
      'funnel 2026-12-22T08:01:00+00:00 event=monetization_impression locale=en path=%2Fen%2F detail=block%3Dsupport-card%2Cplacement%3Dlanding',
      'funnel 2026-12-22T08:01:01+00:00 event=monetization_impression locale=en path=%2Fen%2F detail=block%3Drecommendations%2Cplacement%3Dlanding',
      'monetization 2026-12-22T08:01:02+00:00 type=affiliate placement=landing item=nsm locale=en path=%2Fen%2F delivery=-',
      // Shared placement=race-page
      'funnel 2026-12-22T08:02:00+00:00 event=monetization_impression locale=en path=%2Fen%2F5k-training-plan%2F detail=block%3Dsupport-card%2Cplacement%3Drace-page',
      'funnel 2026-12-22T08:02:01+00:00 event=monetization_impression locale=en path=%2Fen%2F5k-training-plan%2F detail=block%3Drecommendations%2Cplacement%3Drace-page',
      'monetization 2026-12-22T08:02:02+00:00 type=support placement=race-page item=buy-me-a-coffee locale=en path=%2Fen%2F5k-training-plan%2F delivery=-',
    ];

    const markdown = runReportCli(lines.join('\n'), ['--stdin']);

    expect(markdown).toContain('| `support` | `plan` | 1 | 1 | 100.0% |');
    expect(markdown).toContain('| `affiliate` | `plan` | 1 | 1 | 100.0% |');
    expect(markdown).toContain('| `affiliate` | `landing` | 1 | 1 | 100.0% |');
    expect(markdown).toContain('| `support` | `landing` | 1 | 0 | 0.0% |');
    expect(markdown).toContain('| `support` | `race-page` | 1 | 1 | 100.0% |');
    expect(markdown).toContain('| `affiliate` | `race-page` | 1 | 0 | 0.0% |');
    // Newsletter conversion is reported in its own table
    expect(markdown).toContain(
      '### Newsletter conversion (`newsletter` signups ÷ `retest-signup` impressions)',
    );
    expect(markdown).toContain('| `plan` | 1 | 1 | 100.0% |');
  });

  it('excludes retest-signup placements from outbound zero-click warnings and flags 5xx proxy errors', () => {
    const newsletterPlacements = [
      'vdot-results-retest',
      'race-seo',
      'homepage',
      'seo-article',
    ];
    const lines: string[] = [];
    for (const placement of newsletterPlacements) {
      for (let i = 0; i < 25; i += 1) {
        lines.push(
          `funnel 2026-12-22T08:00:${String(i).padStart(2, '0')}+00:00 event=monetization_impression locale=en path=%2Fen%2F detail=block%3Dretest-signup%2Cplacement%3D${placement}`,
        );
      }
    }
    // Add an outbound block with >= 20 impressions and 0 clicks to confirm warnings still work for outbound blocks
    for (let i = 0; i < 20; i += 1) {
      lines.push(
        `funnel 2026-12-22T09:00:${String(i).padStart(2, '0')}+00:00 event=monetization_impression locale=en path=%2Fen%2F detail=block%3Dsupport-card%2Cplacement%3Dlanding`,
      );
    }
    lines.push(
      'newsletter_proxy 2026-12-22T09:05:00+00:00 method=POST status=502 upstream_status=502',
    );

    const records = lines.map(parseKvLine).filter(Boolean);
    const summary = summarize(records);
    const insights = buildInsights(summary);

    for (const placement of newsletterPlacements) {
      expect(insights.some((msg: string) => msg.includes(placement))).toBe(
        false,
      );
    }
    expect(
      insights.some(
        (msg: string) =>
          msg.includes('`support`') &&
          msg.includes('`landing`') &&
          msg.includes('0 clicks'),
      ),
    ).toBe(true);
    expect(
      insights.some(
        (msg: string) => msg.includes('5xx') && msg.includes('**1**'),
      ),
    ).toBe(true);
    expect(summary.newsletterProxyUpstreamErrors).toBe(1);
  });

  it('tracks plan_share_image counts by weeklyHours in summarize, JSON, and Section 6', () => {
    const lines = [
      'funnel 2026-12-22T08:00:00+00:00 event=plan_share_image locale=en path=%2Fen%2Fplan%2F detail=weeklyHours%3D6',
      'funnel 2026-12-22T08:01:00+00:00 event=plan_share_image locale=es path=%2Fes%2Fplan%2F detail=weeklyHours%3D6',
      'funnel 2026-12-22T08:02:00+00:00 event=plan_share_image locale=fr path=%2Ffr%2Fplan%2F detail=weeklyHours%3D8',
    ];
    const records = lines.map(parseKvLine).filter(Boolean);
    const summary = summarize(records);
    expect(summary.shareImageTotal).toBe(3);
    expect(summary.shareImageHours.get('6')).toBe(2);
    expect(summary.shareImageHours.get('8')).toBe(1);

    const json = buildJsonSummary(
      records,
      { stdin: true, container: 'norwegian-singles', since: '14d', days: 7 },
      '',
    );
    expect(json.current.planShareImageTotal).toBe(3);
    expect(json.current.planShareImageByWeeklyHours).toEqual({
      '6': 2,
      '8': 1,
    });
    expect(json.current.events.plan_share_image).toBe(3);

    const markdown = runReportCli(lines.join('\n'), ['--stdin']);
    expect(markdown).toContain('| Plan image share (`weeklyHours`) | Count |');
    expect(markdown).toContain('| `6` | 2 |');
    expect(markdown).toContain('| `8` | 1 |');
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
      summary.impressionsByChannelPlacement.get('truelabs|plan'),
    ).toBeUndefined();
    expect(summary.truelabsViewsByKey.get('plan|truehrv')).toBe(2);
    expect(summary.truelabsViewsByKey.get('plan|truealpha1')).toBe(1);
    expect(summary.truelabsClicksByKey.get('plan|truehrv')).toBe(1);
    expect(summary.byDay.get('2026-12-22')?.impressions).toBe(4);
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
    expect(json.insights.some((msg: string) => msg.includes('`5xx`'))).toBe(
      true,
    );
    expect(
      json.insights.some((msg: string) => msg.includes('HTTP `429`')),
    ).toBe(true);
  });
});
