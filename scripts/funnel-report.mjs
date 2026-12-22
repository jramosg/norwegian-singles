#!/usr/bin/env node
/**
 * Fetches cookie-free Nginx `funnel` and `monetization` stdout logs from the
 * production container over SSH and prints a detailed markdown report.
 *
 * Usage:
 *   FUNNEL_SSH_HOST=user@your-server node scripts/funnel-report.mjs
 *   FUNNEL_SSH_HOST=user@your-server node scripts/funnel-report.mjs --since 30d
 *   node scripts/funnel-report.mjs --host user@your-server --container norwegian-singles
 *   cat logs.txt | node scripts/funnel-report.mjs --stdin
 */

import { spawnSync } from 'node:child_process';

const DEFAULT_HOST = process.env.FUNNEL_SSH_HOST || '';
const DEFAULT_CONTAINER = process.env.FUNNEL_CONTAINER || 'norwegian-singles';
const DEFAULT_SINCE = '336h';

function normalizeSince(since) {
  const match = /^(\d+)d$/.exec(since);
  return match ? `${Number(match[1]) * 24}h` : since;
}

function parseArgs(argv) {
  const opts = {
    host: DEFAULT_HOST,
    container: DEFAULT_CONTAINER,
    since: DEFAULT_SINCE,
    stdin: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--stdin') opts.stdin = true;
    else if (arg === '--host' && argv[i + 1]) opts.host = argv[++i];
    else if (arg === '--container' && argv[i + 1]) opts.container = argv[++i];
    else if (arg === '--since' && argv[i + 1]) opts.since = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/funnel-report.mjs [--host user@ip] [--container name] [--since 14d] [--stdin]',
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

function parseDetail(detail) {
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

function parseKvLine(line) {
  const tokens = line.trim().split(/\s+/);
  const kind = tokens[0];
  if (kind !== 'funnel' && kind !== 'monetization') return null;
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
    `journalctl -t ${opts.container} --since "${journalSince}" --no-pager -o cat 2>/dev/null | grep -E '^(monetization|funnel) ' || true`,
    `docker logs --since ${sinceArg} ${opts.container} 2>&1 | grep -E '^(monetization|funnel) ' || true`,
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
      `SSH failed (${res.status}) connecting to ${opts.host}: ${(res.stderr || '').trim()}`,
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

function summarize(records) {
  const events = new Map();
  const byDay = new Map();
  const byLocale = new Map();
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
  const exportFormat = new Map();
  const exportScope = new Map();
  const printTab = new Map();
  const langTo = new Map();
  const impressionsByBlock = new Map();
  const impressionsByPlacement = new Map();
  const outboundByType = new Map();
  const outboundByPlacement = new Map();
  const outboundByItem = new Map();
  const outboundByPlacementType = new Map();
  const outboundDelivery = new Map();
  const outboundPaths = new Map();

  for (const r of records) {
    inc(byDay, r.day);
    inc(byLocale, r.locale || 'unknown');

    if (r.kind === 'funnel') {
      const ev = r.event || 'unknown';
      inc(events, ev);
      const d = r.detailMap;

      if (ev === 'training_form_start') {
        inc(formStartDist, d.get('raceDistance') || 'unknown');
      } else if (ev === 'training_plan_generate') {
        inc(formGenDist, d.get('raceDistance') || 'unknown');
        inc(formGenHours, d.get('weeklyHours') || 'unknown');
        inc(formGenMarathon, d.get('hasMarathonDate') || 'unknown');
        inc(formGenSeo, d.get('seoPage') || r.path || 'unknown');
      } else if (ev === 'live_preview_tab_switch') {
        const sub = d.get('subTab');
        inc(previewTabs, sub ? `${d.get('tab')}:${sub}` : d.get('tab'));
      } else if (ev === 'live_preview_unit_toggle') {
        inc(previewUnits, d.get('unit'));
      } else if (ev === 'live_preview_cta_click') {
        inc(previewCtaTabs, d.get('tab'));
      } else if (ev === 'vdot_calculate') {
        inc(vdotCalcDist, d.get('raceDistance'));
        inc(vdotCalcUnit, d.get('unit'));
      } else if (ev === 'vdot_plan_click') {
        inc(vdotPlanPlacement, d.get('placement'));
      } else if (ev === 'plan_share') {
        inc(shareMethod, d.get('method'));
      } else if (ev === 'plan_export') {
        inc(exportFormat, d.get('format'));
        inc(exportScope, d.get('scope'));
      } else if (ev === 'plan_print') {
        inc(printTab, d.get('tab'));
      } else if (ev === 'language_change') {
        inc(langTo, d.get('to'));
      } else if (ev === 'monetization_impression') {
        const block = d.get('block') || 'unknown';
        const placement = d.get('placement') || 'unknown';
        inc(impressionsByBlock, `${block} (${placement})`);
        inc(impressionsByPlacement, placement);
      }
    } else if (r.kind === 'monetization') {
      const type = r.type || 'unknown';
      const placement = r.placement || 'unknown';
      const item = r.item || 'unknown';
      inc(outboundByType, type);
      inc(outboundByPlacement, placement);
      inc(outboundByItem, `${type} · ${item} (${placement})`);
      inc(outboundByPlacementType, `${placement} · ${type}`);
      if (r.delivery) inc(outboundDelivery, `${type} · ${r.delivery}`);
      inc(outboundPaths, r.path || 'unknown');
    }
  }

  return {
    total: records.length,
    funnelTotal: records.filter((r) => r.kind === 'funnel').length,
    outboundTotal: records.filter((r) => r.kind === 'monetization').length,
    events,
    byDay,
    byLocale,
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
    exportFormat,
    exportScope,
    printTab,
    langTo,
    impressionsByBlock,
    impressionsByPlacement,
    outboundByType,
    outboundByPlacement,
    outboundByItem,
    outboundByPlacementType,
    outboundDelivery,
    outboundPaths,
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

  console.log(`# Norwegian Singles — Funnel & Monetization Report\n`);
  console.log(
    `- **Source:** ${opts.stdin ? 'stdin' : `${opts.host} (${opts.container})`}  `,
  );
  if (startedAt && startedAt !== 'unknown') {
    console.log(`- **Container started:** \`${startedAt}\`  `);
  }
  console.log(
    `- **Window requested:** \`--since ${opts.since}\` (→ \`${normalizeSince(opts.since)}\`)  `,
  );
  console.log(`- **Parsed events:** ${records.length}\n`);

  if (records.length === 0) {
    console.log(
      '_No `funnel` or `monetization` log lines found in this window._',
    );
    return;
  }

  const now = Math.max(...records.map((r) => r.ts));
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const recent = records.filter((r) => r.ts >= now - sevenDaysMs);
  const prev = records.filter(
    (r) => r.ts < now - sevenDaysMs && r.ts >= now - 2 * sevenDaysMs,
  );

  const cur = summarize(recent);
  const old = summarize(prev);

  const minDay = [...new Set(records.map((r) => r.day))].sort()[0];
  const maxDay = [...new Set(records.map((r) => r.day))].sort().at(-1);
  console.log(`- **Log coverage:** ${minDay} → ${maxDay}\n`);

  console.log(`## 1. Overview (last 7d vs previous 7d)\n`);
  printTable(
    ['Metric', 'Last 7d', 'Prev 7d', 'Delta'],
    [
      [
        'Total logged events',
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
        'Outbound clicks (`monetization`)',
        cur.outboundTotal,
        old.outboundTotal,
        delta(cur.outboundTotal, old.outboundTotal),
      ],
      [
        '`training_form_start`',
        cur.events.get('training_form_start') || 0,
        old.events.get('training_form_start') || 0,
        delta(
          cur.events.get('training_form_start') || 0,
          old.events.get('training_form_start') || 0,
        ),
      ],
      [
        '`training_plan_generate`',
        cur.events.get('training_plan_generate') || 0,
        old.events.get('training_plan_generate') || 0,
        delta(
          cur.events.get('training_plan_generate') || 0,
          old.events.get('training_plan_generate') || 0,
        ),
      ],
      [
        'Form → Plan rate',
        pct(
          cur.events.get('training_plan_generate') || 0,
          cur.events.get('training_form_start') || 0,
        ),
        pct(
          old.events.get('training_plan_generate') || 0,
          old.events.get('training_form_start') || 0,
        ),
        '—',
      ],
      [
        '`live_preview_compute`',
        cur.events.get('live_preview_compute') || 0,
        old.events.get('live_preview_compute') || 0,
        delta(
          cur.events.get('live_preview_compute') || 0,
          old.events.get('live_preview_compute') || 0,
        ),
      ],
      [
        '`live_preview_cta_click`',
        cur.events.get('live_preview_cta_click') || 0,
        old.events.get('live_preview_cta_click') || 0,
        delta(
          cur.events.get('live_preview_cta_click') || 0,
          old.events.get('live_preview_cta_click') || 0,
        ),
      ],
      [
        '`vdot_calculate`',
        cur.events.get('vdot_calculate') || 0,
        old.events.get('vdot_calculate') || 0,
        delta(
          cur.events.get('vdot_calculate') || 0,
          old.events.get('vdot_calculate') || 0,
        ),
      ],
      [
        '`vdot_plan_click`',
        cur.events.get('vdot_plan_click') || 0,
        old.events.get('vdot_plan_click') || 0,
        delta(
          cur.events.get('vdot_plan_click') || 0,
          old.events.get('vdot_plan_click') || 0,
        ),
      ],
      [
        '`monetization_impression`',
        cur.events.get('monetization_impression') || 0,
        old.events.get('monetization_impression') || 0,
        delta(
          cur.events.get('monetization_impression') || 0,
          old.events.get('monetization_impression') || 0,
        ),
      ],
    ],
  );

  console.log(`## 2. Daily Event Volume\n`);
  const all = summarize(records);
  printTable(
    ['Date', 'Events'],
    [...all.byDay.entries()].sort().map(([d, c]) => [d, c]),
  );

  console.log(`## 3. All Funnel Events (last 7d)\n`);
  printTable(
    ['Event', 'Count'],
    sortedEntries(cur.events, 30).map(([k, v]) => [`\`${k}\``, v]),
  );

  console.log(`## 4. Core Plan Funnel Breakdown (last 7d)\n`);
  console.log(`### By race distance\n`);
  const allDists = new Set([
    ...cur.formStartDist.keys(),
    ...cur.formGenDist.keys(),
  ]);
  printTable(
    ['Distance', 'Starts', 'Generated', 'Rate'],
    [...allDists]
      .sort(
        (a, b) => (cur.formGenDist.get(b) || 0) - (cur.formGenDist.get(a) || 0),
      )
      .map((d) => {
        const s = cur.formStartDist.get(d) || 0;
        const g = cur.formGenDist.get(d) || 0;
        return [d, s, g, pct(g, s)];
      }),
  );

  console.log(`### By weekly hours\n`);
  printTable(
    ['Weekly Hours', 'Generated'],
    sortedEntries(cur.formGenHours).map(([k, v]) => [k, v]),
  );

  console.log(`### Marathon date & Top SEO entry pages\n`);
  printTable(
    ['hasMarathonDate', 'Generated'],
    sortedEntries(cur.formGenMarathon).map(([k, v]) => [k, v]),
  );
  printTable(
    ['Entry page (`seoPage`)', 'Generated'],
    sortedEntries(cur.formGenSeo, 15).map(([k, v]) => [`\`${k}\``, v]),
  );

  console.log(`## 5. Live Preview & VDOT Funnels (last 7d)\n`);
  const lpCompute = cur.events.get('live_preview_compute') || 0;
  const lpCta = cur.events.get('live_preview_cta_click') || 0;
  console.log(
    `- Live preview compute → CTA click: **${lpCta} / ${lpCompute}** (${pct(lpCta, lpCompute)})`,
  );
  const vCalc = cur.events.get('vdot_calculate') || 0;
  const vExpand = cur.events.get('vdot_chart_expand') || 0;
  const vPlan = cur.events.get('vdot_plan_click') || 0;
  console.log(
    `- VDOT calculate → chart expand: **${vExpand} / ${vCalc}** (${pct(vExpand, vCalc)}) | → plan click: **${vPlan} / ${vCalc}** (${pct(vPlan, vCalc)})\n`,
  );
  printTable(
    ['Live preview tabs', 'Switches'],
    sortedEntries(cur.previewTabs).map(([k, v]) => [k, v]),
  );
  printTable(
    ['VDOT plan click placement', 'Clicks'],
    sortedEntries(cur.vdotPlanPlacement).map(([k, v]) => [k, v]),
  );

  console.log(`## 6. Sharing, Exports & Print (last 7d)\n`);
  printTable(
    ['Share method', 'Count'],
    sortedEntries(cur.shareMethod).map(([k, v]) => [k, v]),
  );
  printTable(
    ['Export format', 'Count'],
    sortedEntries(cur.exportFormat).map(([k, v]) => [k, v]),
  );
  printTable(
    ['Export scope', 'Count'],
    sortedEntries(cur.exportScope).map(([k, v]) => [k, v]),
  );
  printTable(
    ['Print tab', 'Count'],
    sortedEntries(cur.printTab).map(([k, v]) => [k, v]),
  );
  printTable(
    ['Language switch target', 'Count'],
    sortedEntries(cur.langTo).map(([k, v]) => [k, v]),
  );

  console.log(`## 7. Monetization Impressions, Clicks & CTR (last 7d)\n`);
  printTable(
    ['Outbound type', 'Clicks'],
    sortedEntries(cur.outboundByType).map(([k, v]) => [k, v]),
  );

  console.log(`### CTR by placement\n`);
  const allPlacements = new Set([
    ...cur.impressionsByPlacement.keys(),
    ...cur.outboundByPlacement.keys(),
  ]);
  printTable(
    ['Placement', 'Impressions', 'Clicks', 'CTR'],
    [...allPlacements]
      .sort(
        (a, b) =>
          (cur.outboundByPlacement.get(b) || 0) -
            (cur.outboundByPlacement.get(a) || 0) ||
          (cur.impressionsByPlacement.get(b) || 0) -
            (cur.impressionsByPlacement.get(a) || 0),
      )
      .map((p) => {
        const imps = cur.impressionsByPlacement.get(p) || 0;
        const clicks = cur.outboundByPlacement.get(p) || 0;
        return [`\`${p}\``, imps, clicks, pct(clicks, imps)];
      }),
  );

  console.log(`### Impressions by block\n`);
  printTable(
    ['Block (placement)', 'Impressions'],
    sortedEntries(cur.impressionsByBlock, 20).map(([k, v]) => [k, v]),
  );

  console.log(`### Outbound clicks by item\n`);
  printTable(
    ['Type · Item (placement)', 'Clicks'],
    sortedEntries(cur.outboundByItem, 25).map(([k, v]) => [k, v]),
  );

  console.log(`### Newsletter / Outbound delivery\n`);
  printTable(
    ['Type · Delivery', 'Count'],
    sortedEntries(cur.outboundDelivery).map(([k, v]) => [k, v]),
  );

  console.log(`### Top outbound paths\n`);
  printTable(
    ['Path', 'Clicks'],
    sortedEntries(cur.outboundPaths, 15).map(([k, v]) => [`\`${k}\``, v]),
  );

  console.log(`## 8. Locale Breakdown (last 7d)\n`);
  printTable(
    ['Locale', 'All events'],
    sortedEntries(cur.byLocale).map(([k, v]) => [k, v]),
  );
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
