/** Robot mode through real input. `placeRobot` and `applyState` are setup. */
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { applyState, byId, diagnostics, gotoTitle, trackErrors, UI_TEST_IDS, waitFrames } from './helpers';

const OUT = 'artifacts/robot';
const robot = async (page: Page) => (await diagnostics(page)).robot!;
const phase = async (page: Page) => (await diagnostics(page)).phase;
const town = async (page: Page) => {
  const { objects, render, history, town: stats } = await diagnostics(page);
  return { objects, tiles: render.groundTiles, edges: render.edges, undo: history.undoDepth, stats };
};
const drive = async (page: Page) => {
  await byId(page, UI_TEST_IDS.robot).click();
  await expect.poll(() => phase(page), { timeout: 15_000 }).toBe('robot');
};
const hold = async (page: Page, keys: string[], until: () => Promise<boolean>) => {
  for (const key of keys) await page.keyboard.down(key);
  await expect.poll(until, { timeout: 10_000, intervals: [50] }).toBe(true);
  for (const key of keys) await page.keyboard.up(key);
};

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

test('drives, jumps, boosts and goes back to building where the player left off', async ({ page }, info) => {
  const errors = trackErrors(page);
  const fetched: string[] = [];
  page.on('request', (request) => fetched.push(request.url()));
  await gotoTitle(page);
  await applyState(page, 'sample-town');
  const before = { camera: (await diagnostics(page)).camera, town: await town(page) };
  expect(fetched.filter((url) => /assets\/robot\/|\/robot\/RobotMode/.test(url)), 'nothing of the robot loads before it is asked for').toEqual([]);

  await drive(page);
  await expect(byId(page, UI_TEST_IDS.dock)).toBeHidden();
  await expect(byId(page, UI_TEST_IDS.undo)).toBeHidden();
  await expect(byId(page, UI_TEST_IDS.robotLeave)).toBeVisible();
  await expect(byId(page, UI_TEST_IDS.robotBoost)).toBeVisible();

  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.placeRobot(-10, -12, Math.PI / 2));
  await waitFrames(page, 10);
  expect((await robot(page)).phase).toBe('ground');
  await hold(page, ['KeyW'], async () => (await robot(page)).x > -9.4);
  await hold(page, ['ArrowUp', 'Shift'], async () => (await robot(page)).fuel < 0.8);
  expect(Number(await byId(page, UI_TEST_IDS.robotBoost).getAttribute('aria-valuenow'))).toBeLessThan(90);
  await page.screenshot({ path: `${OUT}/${info.project.name}-drive.png` });
  await hold(page, ['Space'], async () => (await robot(page)).y > 0.05);
  await expect.poll(async () => (await robot(page)).phase).toBe('ground');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('b');

  await page.keyboard.press('Escape');
  expect(await phase(page)).toBe('building');
  await expect(byId(page, UI_TEST_IDS.dock)).toBeVisible();
  await expect(byId(page, UI_TEST_IDS.robotLeave)).toBeHidden();
  await waitFrames(page);
  const after = await diagnostics(page);
  for (const key of Object.keys(before.camera) as Array<keyof typeof before.camera>) expect(after.camera[key]).toBeCloseTo(before.camera[key], 3);
  expect(await town(page)).toEqual(before.town);
  expect(after.robot).toBeNull();
  expect(after.tool).toBeNull();
  errors.expectNone();
});

test('drives through bushes, flowers and a hedge, and shakes the tree it runs into', async ({ page }) => {
  const errors = trackErrors(page);
  await gotoTitle(page);
  const row = ['bush', 'bush', 'tulips', 'pine'];
  const objects = row.map((kind, i) => ({ id: i + 1, kind, anchor: { x: 30, z: 24 + i }, rotation: 0, variant: 0 }));
  await page.evaluate(
    (placed) => window.__THREE_GAME_TEST_HOOKS__!.loadTown({ version: 6, size: 'small', width: 64, depth: 64, ground: [['field', 64 * 64]], objects: placed, edges: [{ kind: 'hedge', edge: { x: 30, z: 23, side: 'n' } }], nextObjectId: 5 }),
    objects,
  );
  await drive(page);
  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.placeRobot(-0.75, -4.4, 0));
  await hold(page, ['KeyW'], async () => (await robot(page)).bumps > 0);
  const { z, rustles, bumps, shaken } = await robot(page);
  expect(z).toBeGreaterThan(-2.6);
  expect(rustles).toBeGreaterThan(2);
  expect(bumps).toBe(1);
  expect(shaken).toBe(1);
  errors.expectNone();
});

test('drives through a swing and sends its seats flying', async ({ page }) => {
  const errors = trackErrors(page);
  await gotoTitle(page);
  await page.evaluate(() =>
    window.__THREE_GAME_TEST_HOOKS__!.loadTown({
      version: 6, size: 'small', width: 64, depth: 64, ground: [['field', 64 * 64]], edges: [], nextObjectId: 2,
      objects: [{ id: 1, kind: 'swing', anchor: { x: 31, z: 31 }, rotation: 0, variant: 0 }],
    }),
  );
  await drive(page);
  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.placeRobot(0, -1.8, 0));
  await hold(page, ['KeyW'], async () => (await robot(page)).z > 0.3);
  const { bumps, swung } = await robot(page);
  expect(swung).toBeGreaterThan(0);
  expect(bumps).toBe(0);
  errors.expectNone();
});

test('comes back out of the water, and the button goes back to building', async ({ page }) => {
  const errors = trackErrors(page);
  await gotoTitle(page);
  await applyState(page, 'sample-town');
  await drive(page);
  // On the bank north of the pond, facing it.
  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.placeRobot(5, -6.9, 0));
  await hold(page, ['KeyW'], async () => (await robot(page)).splashes === 1);
  await expect.poll(async () => (await robot(page)).z).toBeLessThan(-6.4);
  await waitFrames(page, 10);
  expect((await robot(page)).splashes).toBe(1);
  await byId(page, UI_TEST_IDS.robotLeave).click();
  expect(await phase(page)).toBe('building');
  // A second drive starts from what is already loaded.
  await drive(page);
  await page.keyboard.press('Escape');
  errors.expectNone();
});

test('the sky keeps its buttons, and only the textured look above Low grows blades', async ({ page }, info) => {
  await gotoTitle(page);
  await applyState(page, 'sample-town');
  await drive(page);
  expect((await robot(page)).grass).toBe(info.project.metadata.look === 'town');
  const { mode } = (await diagnostics(page)).daytime;
  await byId(page, UI_TEST_IDS.timeMode).click();
  await expect.poll(async () => (await diagnostics(page)).daytime.mode).not.toBe(mode);
  expect(await phase(page)).toBe('robot');
  await gotoTitle(page, '?graphics=low');
  await applyState(page, 'sample-town');
  await drive(page);
  expect((await robot(page)).grass).toBe(false);
  expect((await diagnostics(page)).graphics.material).toBe('lambert');
});

test('says so when it cannot be fetched, and can be tried again', async ({ page }) => {
  await gotoTitle(page);
  await applyState(page, 'empty-build');
  await page.route('**/assets/robot/solids-*.json', (route) => route.abort());
  await byId(page, UI_TEST_IDS.robot).click();
  await expect(byId(page, UI_TEST_IDS.hint)).toContainText('could not be fetched');
  expect(await phase(page)).toBe('building');
  await page.unroute('**/assets/robot/solids-*.json');
  await drive(page);
});

test('makes the cars it keeps waiting honk', async ({ page }) => {
  const errors = trackErrors(page);
  await gotoTitle(page);
  await page.evaluate(() =>
    window.__THREE_GAME_TEST_HOOKS__!.loadTown({
      version: 6, size: 'small', width: 64, depth: 64, objects: [], edges: [], nextObjectId: 1,
      ground: [['field', 64 * 32 + 20], ['road', 24], ['field', 40], ['road', 24], ['field', 64 * 30 - 44]],
    }),
  );
  await drive(page);
  // In the lane the cars start in, going west.
  await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.placeRobot(0, 0.68, -Math.PI / 2));
  await expect.poll(async () => (await robot(page)).honks, { timeout: 20_000 }).toBeGreaterThan(1);
  expect((await robot(page)).bumps).toBe(0);
  errors.expectNone();
});
