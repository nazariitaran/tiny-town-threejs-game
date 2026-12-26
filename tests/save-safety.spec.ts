/** Towns saved by other releases: an older one is upgraded, an unreadable one is never lost, and their players hear of the new look. */
import { mkdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { LEGACY_SAVE_STORAGE_KEY, SAVE_STORAGE_KEY, SETTINGS_STORAGE_KEY, UNREADABLE_SAVE_STORAGE_KEY } from '../src/game/config';
import type { SavedTown } from '../src/town/types';
import { byId, clickFootprint, clickStart, diagnostics, expectDiagnostics, openTitle, selectTool, startBuilding, trackErrors, UI_TEST_IDS as ids } from './helpers';

const OUT = 'artifacts/save-safety';
const NOTICE = /new look.*Menu → Graphics → Style/;
const OLD_SETTINGS = JSON.stringify({ muted: false, grid: true });

/** A version 5 town with one cottage, on `ground`. */
const oldTown = (ground = 'field'): string =>
  JSON.stringify({
    version: 5, size: 'small', width: 64, depth: 64, ground: [[ground, 64 * 64]], edges: [], nextObjectId: 2, name: 'Oldham',
    objects: ground === 'field' ? [{ id: 1, kind: 'cottage', anchor: { x: 30, z: 20 }, rotation: 0, variant: 0 }] : [],
  });

/** Fills the storage before the game's scripts run, then opens the title without a look in the URL. */
async function openWith(page: Page, stored: Record<string, string>): Promise<void> {
  await page.goto('/robots.txt');
  await page.evaluate((entries) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, stored);
  await openTitle(page, '/');
}

const item = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

test('an older save continues, and stays where a release that needs it would look', async ({ page }) => {
  const errors = trackErrors(page);
  const old = oldTown();
  await openWith(page, { [LEGACY_SAVE_STORAGE_KEY]: old });
  await expect(byId(page, ids.unreadableSave)).toBeHidden();
  await clickStart(page);
  await expectDiagnostics(page, { objects: 1, town: { homes: 1 } }, 'the old town');
  await selectTool(page, 'cottage');
  await clickFootprint(page, 'cottage', { x: 22, z: 20 });
  await expect.poll(async () => (JSON.parse((await item(page, SAVE_STORAGE_KEY)) ?? 'null') as SavedTown | null)?.objects.length).toBe(2);
  expect(await item(page, LEGACY_SAVE_STORAGE_KEY)).toBe(old);

  await openTitle(page, '/');
  await clickStart(page);
  await expectDiagnostics(page, { objects: 2, town: { homes: 2 } }, 'the upgraded town');
  errors.expectNone();
});

test('a save that cannot be read is explained, can be downloaded, and survives a new town', async ({ page }) => {
  const errors = trackErrors(page);
  const newer = oldTown().replace('"version":5', '"version":99');
  await openWith(page, { [SAVE_STORAGE_KEY]: newer });
  const note = byId(page, ids.unreadableSave);
  await expect(note).toContainText('saved by a newer version of Tiny Town');
  await expect(byId(page, ids.start)).toHaveText('Start building');
  await page.waitForTimeout(800); // the title's entrance
  await page.screenshot({ path: `${OUT}/unreadable.png` });
  const [download] = await Promise.all([page.waitForEvent('download'), byId(page, ids.unreadableDownload).click()]);
  expect(download.suggestedFilename()).toBe('my-last-town.tinytown.json');
  expect(readFileSync(await download.path(), 'utf8')).toBe(newer);

  await startBuilding(page);
  expect(await item(page, SAVE_STORAGE_KEY)).toBeNull();
  expect(await item(page, UNREADABLE_SAVE_STORAGE_KEY)).toBe(newer);

  await openWith(page, { [SAVE_STORAGE_KEY]: '{"version":5,"si' });
  await expect(note).toContainText('damaged or too old');
  errors.expectNone();
});

test('a player who opens a town file from before the new look is told about it; an up-to-date file says nothing', async ({ page }) => {
  const errors = trackErrors(page);
  const hint = byId(page, ids.hint);
  for (const [version, expected] of [[5, NOTICE], [6, /Pick something below/]] as const) {
    await openWith(page, { [SETTINGS_STORAGE_KEY]: OLD_SETTINGS });
    const buffer = Buffer.from(oldTown().replace('"version":5', `"version":${version}`));
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), byId(page, ids.titleOpenFile).click()]);
    await chooser.setFiles({ name: 'oldham.tinytown.json', mimeType: 'application/json', buffer });
    await byId(page, ids.fileConfirmOpen).click();
    await expectDiagnostics(page, { objects: 1 }, `the version ${version} file`);
    await expect(hint).toHaveText(expected);
  }
  errors.expectNone();
});

test('the robot can say there is no room while the new-look notice is up, and the notice comes back', async ({ page }) => {
  test.setTimeout(45_000);
  const errors = trackErrors(page);
  await openWith(page, { [LEGACY_SAVE_STORAGE_KEY]: oldTown('pond'), [SETTINGS_STORAGE_KEY]: OLD_SETTINGS });
  await clickStart(page);
  const hint = byId(page, ids.hint);
  await expect(hint).toHaveText(NOTICE);
  await byId(page, ids.robot).click();
  await expect(hint).toHaveText(/No room for the robot/, { timeout: 15_000 });
  await selectTool(page, 'road');
  await expect(hint).toHaveText(/No room for the robot/);
  await expect(hint).toHaveText(NOTICE, { timeout: 6_000 });
  await expect(hint).toHaveClass(/is-visible/);
  expect((await diagnostics(page)).phase).toBe('building');
  errors.expectNone();
});
