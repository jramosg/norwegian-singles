#!/usr/bin/env node
/**
 * Fetches cookie-free Nginx `funnel`, `monetization`, and `newsletter_proxy`
 * logs from the production container (persistent journald + current docker
 * logs, deduplicated) and prints a detailed, accurate markdown (or JSON)
 * analytics report.
 *
 * Separates impressions (`monetization_impression`, `block=truelabs`,
 * `truelabs_view`) from real outbound clicks (`truelabs`, `support`,
 * `affiliate`) and newsletter events (`newsletter_confirmed`, `newsletter`,
 * `newsletter_attempt`) so CTR calculations are never inflated across channels.
 *
 * Usage:
 *   FUNNEL_SSH_HOST=user@your-server node scripts/funnel-report.mjs
 *   FUNNEL_SSH_HOST=user@your-server node scripts/funnel-report.mjs --since 30d
 *   FUNNEL_SSH_HOST=user@your-server node scripts/funnel-report.mjs --days 7 --json
 *   cat logs.txt | node scripts/funnel-report.mjs --stdin
 */

import { spawnSync } from 'node:child_process';

const DEFAULT_HOST = process.env.FUNNEL_SSH_HOST || '';
const DEFAULT_CONTAINER = process.env.FUNNEL_CONTAINER || 'norwegian-singles';
const DEFAULT_SINCE = '336h';
const DEFAULT_WINDOW_DAYS = 7;

export function normalizeSince(since) {
  const match = /^(\d+)d$/.exec(since);
  return match ? `${Number(match[1]) * 24}h` : since;
}

function parseArgs(argv) {
  const opts = {
    host: DEFAULT_HOST,
    container: DEFAULT_CONTAINER,
    since: DEFAULT_SINCE,
    days: DEFAULT_WINDOW_DAYS,
    stdin: false,
    json: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--stdin') opts.stdin = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--host' && argv[i + 1]) opts.host = argv[++i];
    else if (arg === '--container' && argv[i + 1]) opts.container = argv[++i];
    else if (arg === '--since' && argv[i + 1]) opts.since = argv[++i];
    else if (arg === '--days' && argv[i + 1]) {
      const parsed = Number(argv[++i]);
      if (Number.isFinite(parsed) && parsed > 0) opts.days = parsed;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/funnel-report.mjs [--host user@server] [--container name] [--since 14d] [--days 7] [--stdin] [--json]',
      );
      process.exit(0);
    }
  }
  return opts;
}

function safeDecode(value) {
  if (!value || value === '-') return '';
  try {
    return decodeURIComponent(value.replace(/\+/g, '%20'));
  } catch {
    return value;
  }
}

export function parseDetail(detail) {
  const map = new Map();
  if (!detail) return map;
  for (const part of detail.split(',')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) map.set(k, v);
  }
  return map;
}

export function parseKvLine(line) {
  const tokens = line.trim().split(/\s+/);
  const kind = tokens[0];
  if (
    kind !== 'funnel' &&
    kind !== 'monetization' &&
    kind !== 'newsletter_proxy'
  ) {
    return null;
  }
  const iso = tokens[1];
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;

  const fields = { kind, iso, ts, day: iso.slice(0, 10) };
  for (let i = 2; i < tokens.length; i += 1) {
    const eq = tokens[i].indexOf('=');
    if (eq === -1) continue;
    const key = tokens[i].slice(0, eq);
    const val = safeDecode(tokens[i].slice(eq + 1));
    fields[key] = val;
  }
  fields.detailMap = parseDetail(fields.detail);
  return fields;
}

const BLOCK_CHANNELS = new Map([
  ['support-card', 'support'],
  ['header-support', 'support'],
  ['footer-support', 'support'],
  ['live-preview-support', 'support'],
  ['recommendations-support', 'support'],
  ['vdot-chart-cta', 'support'],
  ['post-action-support', 'support'],
  ['recommendations', 'affiliate'],
  ['gear-strip', 'affiliate'],
  ['book-card', 'affiliate'],
  ['retest-signup', 'newsletter'],
]);

/**
 * Maps a `data-monetization-block` value to its conversion channel so shared
 * placements (`plan`, `landing`, `race-page`) never merge distinct blocks.
 */
export function blockToChannel(block) {
  return BLOCK_CHANNELS.get(block) || 'other';
}

/**
 * Classifies a parsed `monetization` log line so impressions (`truelabs_view`)
 * and newsletter events (`newsletter_confirmed`, `newsletter`,
 * `newsletter_attempt`) are never conflated with outbound clicks.
 */
export function classifyMonetization(record) {
  const type = record.type || 'unknown';
  if (type === 'truelabs_view') return 'truelabs_impression';
  if (
    type === 'newsletter' ||
    type === 'newsletter_attempt' ||
    type === 'newsletter_confirmed'
  ) {
    return 'newsletter';
  }
  return 'outbound_click';
}

function fetchLogs(opts) {
  if (opts.stdin) {
    const res = spawnSync('cat', [], {
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
      stdio: ['inherit', 'pipe', 'pipe'],
    });
    if (res.status !== 0) {
      throw new Error(`Failed reading stdin: ${res.stderr}`);
    }
    return res.stdout;
  }

  if (!opts.host) {
    throw new Error(
      'Missing SSH host. Set FUNNEL_SSH_HOST=user@your-server or pass --host user@your-server (or use --stdin).',
    );
  }

  const sinceArg = normalizeSince(opts.since);
  const hoursMatch = /^(\d+)h$/.exec(sinceArg);
  const journalSince = hoursMatch ? `${hoursMatch[1]} hours ago` : sinceArg;
  const remoteCmd = [
    `echo "__STARTED_AT__ $(docker inspect -f '{{.State.StartedAt}}' ${opts.container} 2>/dev/null || echo unknown)"`,
    `journalctl -t ${opts.container} --since "${journalSince}" --no-pager -o cat 2>/dev/null | grep -E '^(monetization|funnel|newsletter_proxy) ' || true`,
    `docker logs --since ${sinceArg} ${opts.container} 2>&1 | grep -E '^(monetization|funnel|newsletter_proxy) ' || true`,
  ].join('; ');
  const res = spawnSync(
    'ssh',
    ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', opts.host, remoteCmd],
    {
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
    },
  );
  if (res.status !== 0) {
    throw new Error(
      `SSH failed (${res.status}) connecting to SSH host: ${(res.stderr || '').trim()}`,
    );
  }
  return res.stdout;
}

function inc(map, key, by = 1) {
  const k = key || '(empty)';
  map.set(k, (map.get(k) || 0) + by);
}

function sortedEntries(map, limit = 15) {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

function pct(num, den) {
  if (!den) return '—';
  return `${((num / den) * 100).toFixed(1)}%`;
}

function delta(cur, prev) {
  if (!prev) return cur ? `+${cur} (new)` : '0';
  const diff = cur - prev;
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff} (${sign}${(((cur - prev) / prev) * 100).toFixed(0)}%)`;
}

function printTable(headers, rows) {
  if (rows.length === 0) {
    console.log('_No events in this window._\n');
    return;
  }
  console.log(`| ${headers.join(' | ')} |`);
  console.log(`| ${headers.map(() => '---').join(' | ')} |`);
  for (const r of rows) {
    console.log(`| ${r.join(' | ')} |`);
  }
  console.log('');
}

function getOrCreate(map, key, factory) {
  if (!map.has(key)) map.set(key, factory());
  return map.get(key);
}

export function summarize(records) {
  const events = new Map();
  const byDay = new Map();
  const localeStats = new Map();
  const formStartDist = new Map();
  const formGenDist = new Map();
  const formGenHours = new Map();
  const formGenMarathon = new Map();
  const formGenSeo = new Map();
  const previewTabs = new Map();
  const previewUnits = new Map();
  const previewCtaTabs = new Map();
  const vdotCalcDist = new Map();
  const vdotCalcUnit = new Map();
  const vdotPlanPlacement = new Map();
  const shareMethod = new Map();
  const shareImageHours = new Map();
  const exportFormat = new Map();
  const exportScope = new Map();
  const exportUnit = new Map();
  const printTab = new Map();
  const langTo = new Map();
  const planRevisitByAgeBucket = new Map();
  const planRevisitByLocale = new Map();
  const planEditByType = new Map();
  const planEditByLocale = new Map();
  const resumeBannerByAction = new Map();
  const resumeBannerByLocale = new Map();
  const retestBannerByAction = new Map();
  const retestBannerByLocale = new Map();

  // Strictly separated monetization tracking
  const impressionsByBlock = new Map();
  const impressionsByPlacement = new Map();
  const impressionsByChannelPlacement = new Map(); // "channel|placement" (outbound blocks only)
  const newsletterImpressionsByPlacement = new Map();
  const truelabsViewsByKey = new Map(); // "placement|item"
  const truelabsClicksByKey = new Map(); // "placement|item"
  const outboundClicksByType = new Map();
  const outboundClicksByPlacement = new Map();
  const outboundClicksByChannelPlacement = new Map(); // "channel|placement" (non-truelabs outbound)
  const outboundClicksByItem = new Map();
  const outboundPaths = new Map();
  const newsletterByDelivery = new Map();
  const newsletterByPlacement = new Map();
  const newsletterProxyByStatus = new Map();
  const newsletterProxyByUpstreamStatus = new Map();

  let funnelTotal = 0;
  let shareImageTotal = 0;
  let planRevisitTotal = 0;
  let planEditTotal = 0;
  let resumeBannerClickTotal = 0;
  let retestBannerActionTotal = 0;
  let monetizationImpressionTotal = 0;
  let newsletterImpressionTotal = 0;
  let truelabsImpressionTotal = 0;
  let outboundClickTotal = 0;
  let newsletterTotal = 0;
  let newsletterProxyTotal = 0;
  let newsletterProxyRateLimited = 0;
  let newsletterProxyUpstreamErrors = 0;
  let missingOutboundPathCount = 0;

  const is5xxStatus = (val) =>
    Boolean(val) &&
    String(val)
      .split(',')
      .some((part) => /^5\d\d$/.test(part.trim()));

  for (const r of records) {
    const dayRow = getOrCreate(byDay, r.day, () => ({
      total: 0,
      funnel: 0,
      impressions: 0,
      clicks: 0,
      newsletter: 0,
      newsletterProxy: 0,
      plans: 0,
      vdot: 0,
    }));
    dayRow.total += 1;

    if (r.kind === 'newsletter_proxy') {
      newsletterProxyTotal += 1;
      dayRow.newsletterProxy += 1;
      const status = r.status || 'unknown';
      const upstreamStatus = r.upstream_status || '-';
      inc(newsletterProxyByStatus, status);
      inc(newsletterProxyByUpstreamStatus, upstreamStatus);
      if (status === '429') newsletterProxyRateLimited += 1;
      if (is5xxStatus(status) || is5xxStatus(upstreamStatus)) {
        newsletterProxyUpstreamErrors += 1;
      }
      continue;
    }

    const loc = r.locale || 'unknown';
    const locRow = getOrCreate(localeStats, loc, () => ({
      total: 0,
      formStarts: 0,
      plans: 0,
      previewComputes: 0,
      vdotCalcs: 0,
      clicks: 0,
      newsletter: 0,
      planRevisits: 0,
      planEdits: 0,
      resumeBannerClicks: 0,
      retestBannerActions: 0,
    }));
    locRow.total += 1;

    if (r.kind === 'funnel') {
      funnelTotal += 1;
      dayRow.funnel += 1;
      const ev = r.event || 'unknown';
      inc(events, ev);
      const d = r.detailMap;

      if (ev === 'training_form_start') {
        locRow.formStarts += 1;
        inc(formStartDist, d.get('raceDistance') || 'unknown');
      } else if (ev === 'training_plan_generate') {
        dayRow.plans += 1;
        locRow.plans += 1;
        inc(formGenDist, d.get('raceDistance') || 'unknown');
        inc(formGenHours, d.get('weeklyHours') || 'unknown');
        inc(formGenMarathon, d.get('hasMarathonDate') || 'unknown');
        inc(formGenSeo, d.get('seoPage') || r.path || 'unknown');
      } else if (ev === 'live_preview_compute') {
        locRow.previewComputes += 1;
      } else if (ev === 'live_preview_tab_switch') {
        const sub = d.get('subTab');
        inc(previewTabs, sub ? `${d.get('tab')}:${sub}` : d.get('tab'));
      } else if (ev === 'live_preview_unit_toggle') {
        inc(previewUnits, d.get('unit'));
      } else if (ev === 'live_preview_cta_click') {
        inc(previewCtaTabs, d.get('tab'));
      } else if (ev === 'vdot_calculate') {
        dayRow.vdot += 1;
        locRow.vdotCalcs += 1;
        inc(vdotCalcDist, d.get('raceDistance'));
        inc(vdotCalcUnit, d.get('unit'));
      } else if (ev === 'vdot_plan_click') {
        inc(vdotPlanPlacement, d.get('placement'));
      } else if (ev === 'plan_share') {
        inc(shareMethod, d.get('method'));
      } else if (ev === 'plan_share_image') {
        shareImageTotal += 1;
        inc(shareImageHours, d.get('weeklyHours') || 'unknown');
      } else if (ev === 'plan_export') {
        inc(exportFormat, d.get('format'));
        inc(exportScope, d.get('scope'));
        inc(exportUnit, d.get('unit'));
      } else if (ev === 'plan_print') {
        inc(printTab, d.get('tab'));
      } else if (ev === 'plan_revisit') {
        planRevisitTotal += 1;
        locRow.planRevisits += 1;
        inc(planRevisitByAgeBucket, d.get('ageDaysBucket') || 'unknown');
        inc(planRevisitByLocale, loc);
      } else if (ev === 'plan_edit') {
        planEditTotal += 1;
        locRow.planEdits += 1;
        inc(planEditByType, d.get('editType') || 'unknown');
        inc(planEditByLocale, loc);
      } else if (ev === 'resume_banner_click') {
        resumeBannerClickTotal += 1;
        locRow.resumeBannerClicks += 1;
        inc(resumeBannerByAction, d.get('action') || 'unknown');
        inc(resumeBannerByLocale, loc);
      } else if (ev === 'retest_banner_action') {
        retestBannerActionTotal += 1;
        locRow.retestBannerActions += 1;
        inc(retestBannerByAction, d.get('action') || 'unknown');
        inc(retestBannerByLocale, loc);
      } else if (ev === 'language_change') {
        inc(langTo, d.get('to'));
      } else if (ev === 'monetization_impression') {
        dayRow.impressions += 1;
        const block = d.get('block') || 'unknown';
        const placement = d.get('placement') || 'unknown';
        if (block === 'truelabs') {
          const item = d.get('item') || 'unknown';
          truelabsImpressionTotal += 1;
          inc(truelabsViewsByKey, `${placement}|${item}`);
        } else {
          monetizationImpressionTotal += 1;
          inc(impressionsByBlock, `${block} (${placement})`);
          inc(impressionsByPlacement, placement);
          const channel = blockToChannel(block);
          if (channel === 'newsletter') {
            newsletterImpressionTotal += 1;
            inc(newsletterImpressionsByPlacement, placement);
          } else {
            inc(impressionsByChannelPlacement, `${channel}|${placement}`);
          }
        }
      }
    } else if (r.kind === 'monetization') {
      const category = classifyMonetization(r);
      const type = r.type || 'unknown';
      const placement = r.placement || 'unknown';
      const item = r.item || 'unknown';

      if (category === 'truelabs_impression') {
        truelabsImpressionTotal += 1;
        dayRow.impressions += 1;
        inc(truelabsViewsByKey, `${placement}|${item}`);
      } else if (category === 'newsletter') {
        newsletterTotal += 1;
        dayRow.newsletter += 1;
        locRow.newsletter += 1;
        inc(newsletterByDelivery, r.delivery || 'unknown');
        inc(newsletterByPlacement, placement);
      } else {
        outboundClickTotal += 1;
        dayRow.clicks += 1;
        locRow.clicks += 1;
        inc(outboundClicksByType, type);
        inc(outboundClicksByPlacement, placement);
        inc(outboundClicksByItem, `${type} · ${item} (${placement})`);
        if (type === 'truelabs') {
          inc(truelabsClicksByKey, `${placement}|${item}`);
        } else {
          inc(outboundClicksByChannelPlacement, `${type}|${placement}`);
        }
        if (r.path) inc(outboundPaths, r.path);
        else missingOutboundPathCount += 1;
      }
    }
  }

  return {
    total: records.length,
    funnelTotal,
    shareImageTotal,
    planRevisitTotal,
    planEditTotal,
    resumeBannerClickTotal,
    retestBannerActionTotal,
    monetizationImpressionTotal,
    newsletterImpressionTotal,
    truelabsImpressionTotal,
    totalImpressions: monetizationImpressionTotal + truelabsImpressionTotal,
    outboundClickTotal,
    newsletterTotal,
    newsletterProxyTotal,
    newsletterProxyRateLimited,
    newsletterProxyUpstreamErrors,
    missingOutboundPathCount,
    events,
    byDay,
    localeStats,
    formStartDist,
    formGenDist,
    formGenHours,
    formGenMarathon,
    formGenSeo,
    previewTabs,
    previewUnits,
    previewCtaTabs,
    vdotCalcDist,
    vdotCalcUnit,
    vdotPlanPlacement,
    shareMethod,
    shareImageHours,
    exportFormat,
    exportScope,
    exportUnit,
    printTab,
    langTo,
    planRevisitByAgeBucket,
    planRevisitByLocale,
    planEditByType,
    planEditByLocale,
    resumeBannerByAction,
    resumeBannerByLocale,
    retestBannerByAction,
    retestBannerByLocale,
    impressionsByBlock,
    impressionsByPlacement,
    impressionsByChannelPlacement,
    newsletterImpressionsByPlacement,
    truelabsViewsByKey,
    truelabsClicksByKey,
    outboundClicksByType,
    outboundClicksByPlacement,
    outboundClicksByChannelPlacement,
    outboundClicksByItem,
    outboundPaths,
    newsletterByDelivery,
    newsletterByPlacement,
    newsletterProxyByStatus,
    newsletterProxyByUpstreamStatus,
  };
}

export function buildInsights(cur) {
  const insights = [];
  const formStarts = cur.events.get('training_form_start') || 0;
  const plans = cur.events.get('training_plan_generate') || 0;
  if (formStarts >= 10) {
    const rate = (plans / formStarts) * 100;
    if (rate < 40) {
      insights.push(
        `Low Form → Plan completion rate (**${rate.toFixed(1)}%** across ${formStarts} starts). Check validation friction or live-preview satisfaction.`,
      );
    } else if (rate >= 70) {
      insights.push(
        `Strong Form → Plan completion rate (**${rate.toFixed(1)}%**, ${plans}/${formStarts}).`,
      );
    }
  }

  const lpCompute = cur.events.get('live_preview_compute') || 0;
  const lpCta = cur.events.get('live_preview_cta_click') || 0;
  if (lpCompute >= 10) {
    insights.push(
      `Live Preview CTA CTR: **${pct(lpCta, lpCompute)}** (${lpCta}/${lpCompute} computes).`,
    );
  }

  if (cur.truelabsImpressionTotal >= 10) {
    const tlClicks = cur.outboundClicksByType.get('truelabs') || 0;
    insights.push(
      `TrueLabs card CTR: **${pct(tlClicks, cur.truelabsImpressionTotal)}** (${tlClicks} clicks / ${cur.truelabsImpressionTotal} app-link views).`,
    );
  }

  for (const [key, imps] of cur.impressionsByChannelPlacement.entries()) {
    const clicks = cur.outboundClicksByChannelPlacement.get(key) || 0;
    if (imps >= 20 && clicks === 0) {
      const [channel, placement] = key.split('|');
      insights.push(
        `Channel \`${channel}\` on placement \`${placement}\` has **${imps} impressions** and **0 clicks** — candidate for copy/position review.`,
      );
    }
  }

  if (cur.newsletterProxyRateLimited > 0) {
    insights.push(
      `Newsletter proxy rate-limited **${cur.newsletterProxyRateLimited}** request(s) with HTTP \`429\` (out of ${cur.newsletterProxyTotal} proxy requests).`,
    );
  }

  if (cur.newsletterProxyUpstreamErrors > 0) {
    insights.push(
      `Newsletter proxy recorded **${cur.newsletterProxyUpstreamErrors}** upstream \`5xx\` error(s) (out of ${cur.newsletterProxyTotal} proxy requests).`,
    );
  }

  if (cur.total < 50) {
    insights.push(
      `Small sample size (**${cur.total} events** in window) — treat conversion percentages as directional until volume grows.`,
    );
  }

  if (cur.missingOutboundPathCount > 0) {
    insights.push(
      `${cur.missingOutboundPathCount} outbound click(s) did not include a \`path\` query param (expected for components that omit \`path\`, e.g. TrueLabs).`,
    );
  }

  return insights;
}

export function buildJsonSummary(records, opts, startedAt) {
  const now = records.length ? Math.max(...records.map((r) => r.ts)) : 0;
  const windowMs = opts.days * 24 * 60 * 60 * 1000;
  const recent = records.filter((r) => r.ts >= now - windowMs);
  const prev = records.filter(
    (r) => r.ts < now - windowMs && r.ts >= now - 2 * windowMs,
  );
  const cur = summarize(recent);
  const old = summarize(prev);
  const mapToObj = (m) => Object.fromEntries(m.entries());

  return {
    source: opts.stdin ? 'stdin' : opts.container,
    startedAt: startedAt || null,
    since: opts.since,
    windowDays: opts.days,
    parsedEvents: records.length,
    current: {
      total: cur.total,
      funnelTotal: cur.funnelTotal,
      planShareImageTotal: cur.shareImageTotal,
      planRevisitTotal: cur.planRevisitTotal,
      planEditTotal: cur.planEditTotal,
      resumeBannerClickTotal: cur.resumeBannerClickTotal,
      retestBannerActionTotal: cur.retestBannerActionTotal,
      monetizationImpressions: cur.monetizationImpressionTotal,
      newsletterImpressions: cur.newsletterImpressionTotal,
      truelabsImpressions: cur.truelabsImpressionTotal,
      outboundClicks: cur.outboundClickTotal,
      newsletter: cur.newsletterTotal,
      newsletterProxyTotal: cur.newsletterProxyTotal,
      newsletterProxyRateLimited: cur.newsletterProxyRateLimited,
      newsletterProxyUpstreamErrors: cur.newsletterProxyUpstreamErrors,
      events: mapToObj(cur.events),
      planShareImageByWeeklyHours: mapToObj(cur.shareImageHours),
      planRevisitByAgeBucket: mapToObj(cur.planRevisitByAgeBucket),
      planRevisitByLocale: mapToObj(cur.planRevisitByLocale),
      planEditByType: mapToObj(cur.planEditByType),
      planEditByLocale: mapToObj(cur.planEditByLocale),
      resumeBannerByAction: mapToObj(cur.resumeBannerByAction),
      resumeBannerByLocale: mapToObj(cur.resumeBannerByLocale),
      retestBannerByAction: mapToObj(cur.retestBannerByAction),
      retestBannerByLocale: mapToObj(cur.retestBannerByLocale),
      outboundClicksByType: mapToObj(cur.outboundClicksByType),
      outboundClicksByPlacement: mapToObj(cur.outboundClicksByPlacement),
      outboundClicksByChannelPlacement: mapToObj(
        cur.outboundClicksByChannelPlacement,
      ),
      impressionsByPlacement: mapToObj(cur.impressionsByPlacement),
      impressionsByChannelPlacement: mapToObj(
        cur.impressionsByChannelPlacement,
      ),
      newsletterImpressionsByPlacement: mapToObj(
        cur.newsletterImpressionsByPlacement,
      ),
      newsletterByPlacement: mapToObj(cur.newsletterByPlacement),
      newsletterByDelivery: mapToObj(cur.newsletterByDelivery),
      newsletterProxyByStatus: mapToObj(cur.newsletterProxyByStatus),
      newsletterProxyByUpstreamStatus: mapToObj(
        cur.newsletterProxyByUpstreamStatus,
      ),
      truelabsViewsByKey: mapToObj(cur.truelabsViewsByKey),
      truelabsClicksByKey: mapToObj(cur.truelabsClicksByKey),
    },
    previous: {
      total: old.total,
      funnelTotal: old.funnelTotal,
      planShareImageTotal: old.shareImageTotal,
      planRevisitTotal: old.planRevisitTotal,
      planEditTotal: old.planEditTotal,
      resumeBannerClickTotal: old.resumeBannerClickTotal,
      retestBannerActionTotal: old.retestBannerActionTotal,
      monetizationImpressions: old.monetizationImpressionTotal,
      newsletterImpressions: old.newsletterImpressionTotal,
      truelabsImpressions: old.truelabsImpressionTotal,
      outboundClicks: old.outboundClickTotal,
      newsletter: old.newsletterTotal,
      newsletterProxyTotal: old.newsletterProxyTotal,
      newsletterProxyRateLimited: old.newsletterProxyRateLimited,
      newsletterProxyUpstreamErrors: old.newsletterProxyUpstreamErrors,
    },
    insights: buildInsights(cur),
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const raw = fetchLogs(opts);
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const startedLine = lines.find((l) => l.startsWith('__STARTED_AT__ '));
  const startedAt = startedLine
    ? startedLine.slice('__STARTED_AT__ '.length)
    : '';
  const seen = new Set();
  const records = [];
  for (const line of lines) {
    const parsed = parseKvLine(line);
    if (!parsed) continue;
    if (seen.has(line)) continue;
    seen.add(line);
    records.push(parsed);
  }

  if (opts.json) {
    console.log(
      JSON.stringify(buildJsonSummary(records, opts, startedAt), null, 2),
    );
    return;
  }

  console.log(`# Norwegian Singles — Funnel & Monetization Report\n`);
  console.log(
    `- **Source:** ${opts.stdin ? 'stdin' : `SSH (${opts.container})`}`,
  );
  if (startedAt && startedAt !== 'unknown') {
    console.log(`- **Container started:** \`${startedAt}\``);
  }
  console.log(
    `- **Window requested:** \`--since ${opts.since}\` (→ \`${normalizeSince(opts.since)}\`, comparing last ${opts.days}d vs prev ${opts.days}d)`,
  );
  console.log(`- **Unique parsed events:** ${records.length}\n`);

  if (records.length === 0) {
    console.log(
      '_No `funnel`, `monetization`, or `newsletter_proxy` log lines found in this window._',
    );
    return;
  }

  const now = Math.max(...records.map((r) => r.ts));
  const windowMs = opts.days * 24 * 60 * 60 * 1000;
  const recent = records.filter((r) => r.ts >= now - windowMs);
  const prev = records.filter(
    (r) => r.ts < now - windowMs && r.ts >= now - 2 * windowMs,
  );

  const cur = summarize(recent);
  const old = summarize(prev);
  const all = summarize(records);

  const days = [...new Set(records.map((r) => r.day))].sort();
  console.log(`- **Log coverage:** ${days[0]} → ${days.at(-1)}\n`);

  const curTlClicks = cur.outboundClicksByType.get('truelabs') || 0;
  const oldTlClicks = old.outboundClicksByType.get('truelabs') || 0;

  console.log(
    `## 1. Executive Summary (last ${opts.days}d vs prev ${opts.days}d)\n`,
  );
  printTable(
    ['Metric', `Last ${opts.days}d`, `Prev ${opts.days}d`, 'Delta'],
    [
      [
        'Total unique events',
        cur.total,
        old.total,
        delta(cur.total, old.total),
      ],
      [
        'Funnel events',
        cur.funnelTotal,
        old.funnelTotal,
        delta(cur.funnelTotal, old.funnelTotal),
      ],
      [
        'Block impressions (`monetization_impression`)',
        cur.monetizationImpressionTotal,
        old.monetizationImpressionTotal,
        delta(cur.monetizationImpressionTotal, old.monetizationImpressionTotal),
      ],
      [
        'TrueLabs app-link views (`block=truelabs` / `truelabs_view`)',
        cur.truelabsImpressionTotal,
        old.truelabsImpressionTotal,
        delta(cur.truelabsImpressionTotal, old.truelabsImpressionTotal),
      ],
      [
        'Real outbound clicks (`support` / `affiliate` / `truelabs`)',
        cur.outboundClickTotal,
        old.outboundClickTotal,
        delta(cur.outboundClickTotal, old.outboundClickTotal),
      ],
      [
        'Newsletter signups (`newsletter_confirmed` / legacy)',
        cur.newsletterTotal,
        old.newsletterTotal,
        delta(cur.newsletterTotal, old.newsletterTotal),
      ],
      [
        'Newsletter conversion (signups / `retest-signup` impressions)',
        `${cur.newsletterTotal} / ${cur.newsletterImpressionTotal} (${pct(cur.newsletterTotal, cur.newsletterImpressionTotal)})`,
        `${old.newsletterTotal} / ${old.newsletterImpressionTotal} (${pct(old.newsletterTotal, old.newsletterImpressionTotal)})`,
        '—',
      ],
      [
        'Newsletter proxy requests (`429` / `5xx`)',
        `${cur.newsletterProxyTotal} (${cur.newsletterProxyRateLimited} / ${cur.newsletterProxyUpstreamErrors})`,
        `${old.newsletterProxyTotal} (${old.newsletterProxyRateLimited} / ${old.newsletterProxyUpstreamErrors})`,
        delta(cur.newsletterProxyTotal, old.newsletterProxyTotal),
      ],
      [
        '`training_form_start` → `training_plan_generate`',
        `${cur.events.get('training_form_start') || 0} → ${cur.events.get('training_plan_generate') || 0} (${pct(cur.events.get('training_plan_generate') || 0, cur.events.get('training_form_start') || 0)})`,
        `${old.events.get('training_form_start') || 0} → ${old.events.get('training_plan_generate') || 0} (${pct(old.events.get('training_plan_generate') || 0, old.events.get('training_form_start') || 0)})`,
        '—',
      ],
      [
        '`live_preview_compute` → `live_preview_cta_click`',
        `${cur.events.get('live_preview_compute') || 0} → ${cur.events.get('live_preview_cta_click') || 0} (${pct(cur.events.get('live_preview_cta_click') || 0, cur.events.get('live_preview_compute') || 0)})`,
        `${old.events.get('live_preview_compute') || 0} → ${old.events.get('live_preview_cta_click') || 0} (${pct(old.events.get('live_preview_cta_click') || 0, old.events.get('live_preview_compute') || 0)})`,
        '—',
      ],
      [
        '`vdot_calculate` → `vdot_plan_click`',
        `${cur.events.get('vdot_calculate') || 0} → ${cur.events.get('vdot_plan_click') || 0} (${pct(cur.events.get('vdot_plan_click') || 0, cur.events.get('vdot_calculate') || 0)})`,
        `${old.events.get('vdot_calculate') || 0} → ${old.events.get('vdot_plan_click') || 0} (${pct(old.events.get('vdot_plan_click') || 0, old.events.get('vdot_calculate') || 0)})`,
        '—',
      ],
      [
        'TrueLabs CTR (`truelabs` clicks / views)',
        `${curTlClicks} / ${cur.truelabsImpressionTotal} (${pct(curTlClicks, cur.truelabsImpressionTotal)})`,
        `${oldTlClicks} / ${old.truelabsImpressionTotal} (${pct(oldTlClicks, old.truelabsImpressionTotal)})`,
        '—',
      ],
      [
        'Returning-plan opens (`plan_revisit`)',
        cur.planRevisitTotal,
        old.planRevisitTotal,
        delta(cur.planRevisitTotal, old.planRevisitTotal),
      ],
      [
        'Plan edits (`plan_edit`)',
        cur.planEditTotal,
        old.planEditTotal,
        delta(cur.planEditTotal, old.planEditTotal),
      ],
      [
        'Resume-banner clicks (`resume_banner_click`)',
        cur.resumeBannerClickTotal,
        old.resumeBannerClickTotal,
        delta(cur.resumeBannerClickTotal, old.resumeBannerClickTotal),
      ],
      [
        '6-week retest actions (`retest_banner_action`)',
        cur.retestBannerActionTotal,
        old.retestBannerActionTotal,
        delta(cur.retestBannerActionTotal, old.retestBannerActionTotal),
      ],
    ],
  );

  const insights = buildInsights(cur);
  if (insights.length > 0) {
    console.log(`## 2. Key Observations\n`);
    for (const item of insights) console.log(`- ${item}`);
    console.log('');
  }

  console.log(`## 3. Daily Trend\n`);
  printTable(
    [
      'Date',
      'Total',
      'Funnel',
      'Impressions',
      'Clicks',
      'Newsletter',
      'Plans',
      'VDOT Calcs',
    ],
    [...all.byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, row]) => [
        d,
        row.total,
        row.funnel,
        row.impressions,
        row.clicks,
        row.newsletter,
        row.plans,
        row.vdot,
      ]),
  );

  console.log(`## 4. Core Plan Funnel (last ${opts.days}d)\n`);
  const allDists = new Set([
    ...cur.formStartDist.keys(),
    ...cur.formGenDist.keys(),
  ]);
  printTable(
    ['Distance', 'Starts', 'Generated', 'Rate'],
    [...allDists]
      .sort(
        (a, b) =>
          (cur.formGenDist.get(b) || 0) - (cur.formGenDist.get(a) || 0) ||
          (cur.formStartDist.get(b) || 0) - (cur.formStartDist.get(a) || 0),
      )
      .map((d) => {
        const s = cur.formStartDist.get(d) || 0;
        const g = cur.formGenDist.get(d) || 0;
        return [d, s, g, pct(g, s)];
      }),
  );

  printTable(
    ['Weekly hours', 'Plans generated'],
    sortedEntries(cur.formGenHours).map(([k, v]) => [k, v]),
  );
  printTable(
    ['hasMarathonDate', 'Plans generated'],
    sortedEntries(cur.formGenMarathon).map(([k, v]) => [k, v]),
  );
  printTable(
    ['Entry page (`seoPage`)', 'Plans generated'],
    sortedEntries(cur.formGenSeo, 15).map(([k, v]) => [`\`${k}\``, v]),
  );

  console.log(`## 5. Live Preview & VDOT Funnels (last ${opts.days}d)\n`);
  const lpCompute = cur.events.get('live_preview_compute') || 0;
  const lpCta = cur.events.get('live_preview_cta_click') || 0;
  const vCalc = cur.events.get('vdot_calculate') || 0;
  const vExpand = cur.events.get('vdot_chart_expand') || 0;
  const vPlan = cur.events.get('vdot_plan_click') || 0;
  console.log(
    `- Live preview compute → CTA click: **${lpCta} / ${lpCompute}** (${pct(lpCta, lpCompute)})`,
  );
  console.log(
    `- VDOT calculate → chart expand: **${vExpand} / ${vCalc}** (${pct(vExpand, vCalc)}) | → plan click: **${vPlan} / ${vCalc}** (${pct(vPlan, vCalc)})\n`,
  );
  printTable(
    ['Live preview tab', 'Switches'],
    sortedEntries(cur.previewTabs).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Live preview unit toggle', 'Count'],
    sortedEntries(cur.previewUnits).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['VDOT plan click placement', 'Clicks'],
    sortedEntries(cur.vdotPlanPlacement).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['VDOT calculation distance', 'Count'],
    sortedEntries(cur.vdotCalcDist).map(([k, v]) => [k, v]),
  );

  console.log(`## 6. Engagement, Exports & Retention (last ${opts.days}d)\n`);
  printTable(
    ['Share method', 'Count'],
    sortedEntries(cur.shareMethod).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Plan image share (`weeklyHours`)', 'Count'],
    sortedEntries(cur.shareImageHours).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Export format', 'Count'],
    sortedEntries(cur.exportFormat).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Export scope', 'Count'],
    sortedEntries(cur.exportScope).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Print tab', 'Count'],
    sortedEntries(cur.printTab).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Language switch target', 'Count'],
    sortedEntries(cur.langTo).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Plan revisit (`ageDaysBucket`)', 'Count'],
    sortedEntries(cur.planRevisitByAgeBucket).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Plan edit (`editType`)', 'Count'],
    sortedEntries(cur.planEditByType).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Resume banner (`action`)', 'Count'],
    sortedEntries(cur.resumeBannerByAction).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['6-week retest banner (`action`)', 'Count'],
    sortedEntries(cur.retestBannerByAction).map(([k, v]) => [`\`${k}\``, v]),
  );

  console.log(`## 7. Monetization & Accurate CTR (last ${opts.days}d)\n`);
  console.log(
    `### TrueLabs app CTR (\`truelabs\` clicks ÷ \`block=truelabs\` / \`truelabs_view\`)\n`,
  );
  const allTlKeys = new Set([
    ...cur.truelabsViewsByKey.keys(),
    ...cur.truelabsClicksByKey.keys(),
  ]);
  printTable(
    ['Placement', 'App (`item`)', 'Views', 'Clicks', 'CTR'],
    [...allTlKeys]
      .sort(
        (a, b) =>
          (cur.truelabsClicksByKey.get(b) || 0) -
            (cur.truelabsClicksByKey.get(a) || 0) ||
          (cur.truelabsViewsByKey.get(b) || 0) -
            (cur.truelabsViewsByKey.get(a) || 0),
      )
      .map((key) => {
        const [placement, item] = key.split('|');
        const views = cur.truelabsViewsByKey.get(key) || 0;
        const clicks = cur.truelabsClicksByKey.get(key) || 0;
        return [
          `\`${placement}\``,
          `\`${item}\``,
          views,
          clicks,
          pct(clicks, views),
        ];
      }),
  );

  console.log(
    `### Block CTR by channel & placement (real outbound clicks ÷ \`monetization_impression\`)\n`,
  );
  const allChannelPlacements = new Set([
    ...cur.impressionsByChannelPlacement.keys(),
    ...cur.outboundClicksByChannelPlacement.keys(),
  ]);
  printTable(
    ['Channel', 'Placement', 'Block impressions', 'Outbound clicks', 'CTR'],
    [...allChannelPlacements]
      .sort(
        (a, b) =>
          (cur.outboundClicksByChannelPlacement.get(b) || 0) -
            (cur.outboundClicksByChannelPlacement.get(a) || 0) ||
          (cur.impressionsByChannelPlacement.get(b) || 0) -
            (cur.impressionsByChannelPlacement.get(a) || 0) ||
          a.localeCompare(b),
      )
      .map((key) => {
        const [channel, placement] = key.split('|');
        const imps = cur.impressionsByChannelPlacement.get(key) || 0;
        const clicks = cur.outboundClicksByChannelPlacement.get(key) || 0;
        return [
          `\`${channel}\``,
          `\`${placement}\``,
          imps,
          clicks,
          pct(clicks, imps),
        ];
      }),
  );

  console.log(`### Impressions by block\n`);
  printTable(
    ['Block (placement)', 'Impressions'],
    sortedEntries(cur.impressionsByBlock, 20).map(([k, v]) => [k, v]),
  );

  console.log(`### Real outbound clicks by type & item\n`);
  printTable(
    ['Type', 'Clicks'],
    sortedEntries(cur.outboundClicksByType).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Type · Item (placement)', 'Clicks'],
    sortedEntries(cur.outboundClicksByItem, 25).map(([k, v]) => [k, v]),
  );

  console.log(
    `### Newsletter conversion (\`newsletter\` signups ÷ \`retest-signup\` impressions)\n`,
  );
  const allNewsletterPlacements = new Set([
    ...cur.newsletterImpressionsByPlacement.keys(),
    ...cur.newsletterByPlacement.keys(),
  ]);
  printTable(
    ['Placement', 'Block impressions', 'Signups', 'Conversion rate'],
    [...allNewsletterPlacements]
      .sort(
        (a, b) =>
          (cur.newsletterByPlacement.get(b) || 0) -
            (cur.newsletterByPlacement.get(a) || 0) ||
          (cur.newsletterImpressionsByPlacement.get(b) || 0) -
            (cur.newsletterImpressionsByPlacement.get(a) || 0),
      )
      .map((placement) => {
        const imps = cur.newsletterImpressionsByPlacement.get(placement) || 0;
        const signups = cur.newsletterByPlacement.get(placement) || 0;
        return [`\`${placement}\``, imps, signups, pct(signups, imps)];
      }),
  );
  printTable(
    ['Delivery', 'Count'],
    sortedEntries(cur.newsletterByDelivery).map(([k, v]) => [`\`${k}\``, v]),
  );

  console.log(`### Newsletter proxy health (\`/api/newsletter/subscribe\`)\n`);
  console.log(
    `- Total proxy requests: **${cur.newsletterProxyTotal}** | Rate-limited (\`429\`): **${cur.newsletterProxyRateLimited}** | Upstream errors (\`5xx\`): **${cur.newsletterProxyUpstreamErrors}**\n`,
  );
  printTable(
    ['HTTP status', 'Count'],
    sortedEntries(cur.newsletterProxyByStatus).map(([k, v]) => [`\`${k}\``, v]),
  );
  printTable(
    ['Upstream status', 'Count'],
    sortedEntries(cur.newsletterProxyByUpstreamStatus).map(([k, v]) => [
      `\`${k}\``,
      v,
    ]),
  );

  console.log(`### Top outbound click paths\n`);
  printTable(
    ['Path', 'Clicks'],
    sortedEntries(cur.outboundPaths, 15).map(([k, v]) => [`\`${k}\``, v]),
  );

  console.log(`## 8. Locale Funnel Matrix (last ${opts.days}d)\n`);
  printTable(
    [
      'Locale',
      'Events',
      'Form starts',
      'Plans',
      'Preview calcs',
      'VDOT calcs',
      'Revisits',
      'Edits',
      'Resume clicks',
      'Retest actions',
      'Clicks',
      'Newsletter',
    ],
    [...cur.localeStats.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .map(([loc, row]) => [
        `\`${loc}\``,
        row.total,
        row.formStarts,
        row.plans,
        row.previewComputes,
        row.vdotCalcs,
        row.planRevisits,
        row.planEdits,
        row.resumeBannerClicks,
        row.retestBannerActions,
        row.clicks,
        row.newsletter,
      ]),
  );
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === `file://${process.argv[1]}`;

if (isMain) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
