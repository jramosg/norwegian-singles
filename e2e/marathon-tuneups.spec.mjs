import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const MARATHON_URL =
  '/en/plan/?d=5K&rt=20%3A00&h=8&u=km&m=2027-10-17&mw=15&tab=marathon';

test('default book tune-ups, skip all, moved half marathon, reload, and dated exports', async ({
  page,
}) => {
  await page.goto(MARATHON_URL);
  const root = page.locator('.mb-root');
  await expect(root).toBeVisible();

  // Default 15-week build shows 4 optional book tune-up races
  await expect(root.locator('.mbt-heading')).toHaveText(
    'Optional tune-up races',
  );
  await expect(root.locator('.mbt-status')).toHaveText(
    'Book schedule · 4 races',
  );
  await expect(root.locator('.mbt-chip')).toHaveCount(4);

  // Skip all tune-ups -> URL gets mt=none, Week 13 restores Tuesday Sub-T, persists on reload
  await root.getByRole('button', { name: 'Skip all' }).click();
  await expect(page).toHaveURL(/mt=none/);
  await expect(root.locator('.mbt-status')).toHaveText(
    'Skipped · regular training',
  );
  const week13 = root.locator('.mb-week').nth(12);
  await expect(week13).toContainText('6×1.6K');

  await page.reload();
  await expect(root.locator('.mbt-status')).toHaveText(
    'Skipped · regular training',
  );

  // Open editor and add a Half Marathon 6 weeks before marathon (2027-09-05, Week 9 Sunday)
  await root.getByRole('button', { name: 'Add race' }).click();
  await root.getByLabel('Distance', { exact: true }).selectOption('21K');
  await root.getByLabel('Race date', { exact: true }).fill('2027-09-05');
  await root.locator('.mbt-add-btn').click();

  await expect(page).toHaveURL(/mt=2027-09-05%3A21k/);
  await expect(root.locator('.mbt-status')).toHaveText('1 custom race');
  // Week 9 becomes Half Marathon Tune-up, Week 10 Tue becomes easy recovery
  await expect(root.locator('.mb-week').nth(8)).toContainText(
    'Half Marathon Tune-up',
  );
  await expect(root.locator('.mb-week').nth(9)).not.toContainText('4×3K');

  // Add a second race 4 weeks earlier (10K on 2027-08-08, Week 5 Sunday) -> zero warnings
  await root.getByLabel('Distance', { exact: true }).selectOption('10K');
  await root.getByLabel('Race date', { exact: true }).fill('2027-08-08');
  await root.locator('.mbt-add-btn').click();
  await expect(root.locator('.mbt-status')).toHaveText('2 custom races');
  await expect(root.locator('.pv-recovery-warning')).toHaveCount(0);

  // Timed adaptation works alongside custom tune-ups
  await root.getByLabel('Timed adaptation').check();
  await expect(page).toHaveURL(/mwork=time/);
  await expect(root.locator('.mb-week').nth(12)).toContainText('6×6m');

  // Add a race 3 days before marathon -> triggers taper spacing warning while keeping Marathon
  await root.getByLabel('Distance', { exact: true }).selectOption('5K');
  await root.getByLabel('Race date', { exact: true }).fill('2027-10-14');
  await root.locator('.mbt-add-btn').click();
  await expect(root.locator('.pv-recovery-warning')).toContainText(
    'disrupts your taper',
  );
  await expect(root.locator('.mb-week').nth(14)).toContainText('Marathon');

  // Remove the late race so export verifies clean 2-race custom plan
  await root.getByRole('button', { name: /Remove 5K/ }).click();
  await expect(root.locator('.pv-recovery-warning')).toHaveCount(0);

  // Verify ICS and CSV exports reflect the custom tune-up dates
  await page.getByText('Add to calendar', { exact: true }).click();
  const icsDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download calendar/i }).click();
  const ics = await readFile(await (await icsDownload).path(), 'utf8');
  expect(ics).toContain('DTSTART;VALUE=DATE:20270905');
  expect(ics).toContain('DTSTART;VALUE=DATE:20270808');
  expect(ics).toContain('Half Marathon');
  expect(ics).not.toContain('Parkrun');

  await page.getByText('Other formats', { exact: true }).click();
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Spreadsheet (CSV)' }).click();
  const csv = await readFile(await (await csvDownload).path(), 'utf8');
  expect(csv).toContain('2027-09-05');
  expect(csv).toContain('2027-08-08');
});

test('three-week abridged plan skips phantom recovery by default and honors explicit prior race', async ({
  page,
}) => {
  // 3-week build ending 2027-10-17 starts Monday 2027-09-27.
  await page.goto(
    '/en/plan/?d=5K&rt=20%3A00&h=8&u=km&m=2027-10-17&mw=3&tab=marathon',
  );
  const root = page.locator('.mb-root');
  await expect(root.locator('.mb-week')).toHaveCount(3);
  await expect(root.locator('.mbt-status')).toHaveText(
    'No tune-up races in this build',
  );
  // Week 1 (Book Week 13) Tuesday is regular Sub-T (6x1.6K), not recovery
  const week1 = root.locator('.mb-week').first();
  await expect(week1).toContainText('6×1.6K');

  // Add an explicit prior Half Marathon on Sunday 2027-09-26 (1 day before Week 1)
  await root.getByRole('button', { name: 'Add race' }).click();
  await root.getByLabel('Distance', { exact: true }).selectOption('21K');
  await root.getByLabel('Race date', { exact: true }).fill('2027-09-26');
  await root.locator('.mbt-add-btn').click();

  await expect(root.locator('.mbt-timing--prior')).toContainText(
    'Prior race · Week 1 recovery',
  );
  // Week 1 Tuesday converts from 6x1.6K Sub-T to easy recovery while preserving 5x5K* and 10K*
  await expect(week1).not.toContainText('6×1.6K');
  await expect(week1).toContainText('5×5K*');
  await expect(week1).toContainText('10K*');
});
