import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('race input, pace preview, saved plan, share, download and sync use one pace model', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/en/');
  await expect(
    page.locator('astro-island[component-url*="TrainingForm"]'),
  ).not.toHaveAttribute('ssr');
  await page.getByLabel('Race distance', { exact: true }).selectOption('10K');
  await page.getByLabel('Recent race time', { exact: true }).fill('35:40');
  const model = page.getByLabel('Training pace model');
  const preview = page.locator('.tf-output-panel');
  await expect(model).toHaveValue('nsm');
  await expect(preview).toContainText('3:37–3:43');
  await model.selectOption('bakken');
  await expect(preview).toContainText('3:44–3:49');
  await expect(preview).toContainText('15.7–16.1 km/h');
  await expect(preview).toContainText('4:44–5:07');

  await page.getByRole('button', { name: 'Generate plan' }).click();
  await expect(page).toHaveURL(/pm=bakken/);
  await expect(page.locator('.pv-5k-val')).toHaveText('17:11');
  await expect(page.locator('.pv')).toContainText('3:44–3:49');
  await page.getByRole('button', { name: 'Share plan' }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('pm=bakken');
  const sharedUrl = await page.evaluate(() => navigator.clipboard.readText());
  const recipient = await context.browser().newPage();
  try {
    await recipient.goto(sharedUrl);
    await expect(recipient.locator('.pv')).toContainText('3:44–3:49');
    await expect(
      recipient.locator('[data-shared-preview-banner]'),
    ).toBeVisible();
    await recipient.locator('[data-shared-personalize]').click();
    await recipient.getByRole('button', { name: 'Update plan' }).click();
    await recipient.goto('/en/plan/');
    await expect(recipient).toHaveURL(/pm=bakken/);
    await expect(recipient.locator('.pv')).toContainText('3:44–3:49');
  } finally {
    await recipient.close();
  }

  await page.getByText('Add to calendar', { exact: true }).click();
  await page.getByText('Other formats', { exact: true }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Spreadsheet (CSV)' }).click();
  const csv = await readFile(await (await downloaded).path(), 'utf8');
  expect(csv).toContain('3:44–3:49 min/km');
  expect(csv).toContain('4:44–5:07 min/km');

  const syncUrl =
    'https://intervals.icu/api/v1/athlete/0/events/bulk?upsert=true';
  await page.route(syncUrl, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        },
      });
      return;
    }
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: request.postDataJSON(),
    });
  });
  const syncRequest = page.waitForRequest(
    (request) => request.url() === syncUrl && request.method() === 'POST',
  );
  await page.getByLabel('Personal API key').fill('browser-fixture-key');
  await page.getByRole('button', { name: 'Sync 7 workouts' }).click();
  const events = (await syncRequest).postDataJSON();
  expect(events).toHaveLength(7);
  expect(events[5].description).toContain('3:44-3:49/km Pace intensity=active');
  expect(events[5].description).toContain('4:44-5:07/km Pace intensity=warmup');
  await expect(page.getByText(/Synced 7 workouts/)).toBeVisible();
});

test('changing a legacy plan model preserves the race input and 5K estimate', async ({
  page,
}) => {
  await page.goto('/en/plan/?t10=35%3A40&h=6&u=km');
  const estimate = page.locator('.pv-5k-val');
  await expect(estimate).toHaveText('17:11');
  await page.getByRole('button', { name: 'Edit inputs' }).click();
  await page.getByLabel('Training pace model').selectOption('bakken');
  await page.getByRole('button', { name: 'Update plan' }).click();
  const params = new URL(page.url()).searchParams;
  expect(params.get('t10')).toBe('35:40');
  expect(params.get('pm')).toBe('bakken');
  await expect(estimate).toHaveText('17:11');
  await expect(page.locator('.pv')).toContainText('3:44–3:49');
});

test('VDOT fitness stays fixed while the training pace table and plan link change', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/vdot-calculator/?d=10K&t=35%3A40&u=km');
  const score = page.locator('.vc-score');
  const targets = page.getByRole('region', { name: 'Norwegian Singles' });
  const model = targets.getByLabel('Training pace model');
  await expect(score).toContainText('59.4');
  await expect(model).toHaveValue('nsm');
  await expect(targets.getByRole('row', { name: /^3 min/ })).toContainText(
    '3:37–3:43',
  );
  await model.selectOption('bakken');
  await expect(score).toContainText('59.4');
  for (const [label, pace, speed] of [
    ['3 min', '3:44–3:49', '15.7–16.1'],
    ['6 min', '3:49–3:55', '15.3–15.7'],
    ['10 min', '3:55–4:02', '14.9–15.3'],
    ['Easy run', '4:44–5:07', '11.7–12.7'],
  ]) {
    const row = targets.getByRole('row', { name: new RegExp(`^${label} `) });
    await expect(row).toContainText(pace);
    await expect(row).toContainText(speed);
  }
  await expect(page.locator('[data-vdot-plan-link]')).toHaveAttribute(
    'href',
    /pm=bakken/,
  );
  await page.getByRole('button', { name: 'mi', exact: true }).click();
  await expect(targets.getByRole('row', { name: /^3 min/ })).toContainText(
    '6:01–6:08',
  );
  await expect(targets.getByRole('row', { name: /^3 min/ })).toContainText(
    '9.8–10.0',
  );
  await page.reload();
  await expect(model).toHaveValue('bakken');
  await expect(score).toContainText('59.4');
});
