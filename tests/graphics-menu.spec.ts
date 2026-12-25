/**
 * The Graphics tab end to end, through real input only. The desktop project runs at DPR 2 so the
 * DPR cap visibly moves (Medium 1.5 → Low 1 → High 2); the phone keeps Pixel 7's 2.625.
 */
import { mkdirSync } from 'node:fs';
import { devices, expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { DEFAULT_LOOK, LOOK_CHOICES, type LookId } from '../src/catalog/looks';
import { SETTINGS_STORAGE_KEY } from '../src/game/config';
import { GRAPHICS_PRESETS, GRAPHICS_PROFILES, GRAPHICS_UI, type GraphicsPreset } from '../src/game/graphics';
import {
  byId,
  clickFootprint,
  clickStart,
  diagnostics,
  dragCells,
  expectDiagnostics,
  gotoTitle,
  openMenuTab,
  openTitle,
  selectTool,
  startBuilding,
  trackErrors,
  UI_TEST_IDS as ids,
} from './helpers';

const OUT = 'artifacts/graphics-menu';

test.use({ deviceScaleFactor: async ({ isMobile }, use) => use(isMobile ? devices['Pixel 7'].deviceScaleFactor : 2) });

const notice = (page: Page) => page.locator('.ui-graphics-reload');
const description = (page: Page) => page.locator('#ui-graphics-desc');
const segment = (page: Page, preset: GraphicsPreset) =>
  byId(page, ids.graphicsGroup).locator('.ui-seg-opt', { has: page.locator(`#${ids.graphicsOption(preset)}`) });

async function press(info: TestInfo, target: Locator): Promise<void> {
  if (info.project.name === 'mobile-chrome') await target.tap();
  else await target.click();
}

/** The Graphics tab shows `preset` checked, its description, and the notice iff `reloadRequired`. */
async function expectTab(page: Page, preset: GraphicsPreset, reloadRequired: boolean): Promise<void> {
  for (const p of GRAPHICS_PRESETS) {
    if (p === preset) await expect(byId(page, ids.graphicsOption(p)), p).toBeChecked();
    else await expect(byId(page, ids.graphicsOption(p)), p).not.toBeChecked();
  }
  await expect(description(page)).toHaveText(GRAPHICS_UI[preset].description);
  if (reloadRequired) {
    await expect(notice(page)).toBeVisible();
    await expect(notice(page)).toContainText('Some changes apply after a reload');
    await expect(byId(page, ids.graphicsReload)).toBeVisible();
    await expect(byId(page, ids.graphicsReload)).toHaveText('Reload now');
  } else {
    await expect(notice(page)).toBeHidden();
    await expect(byId(page, ids.graphicsReload)).toBeHidden();
  }
}

/** The live parts of `preset` are applied (diagnostics), whatever the page booted with. */
async function expectLive(page: Page, preset: GraphicsPreset, booted: GraphicsPreset): Promise<void> {
  const p = GRAPHICS_PROFILES[preset];
  const b = GRAPHICS_PROFILES[booted];
  await expect
    .poll(async () => (await diagnostics(page)).graphics, { message: `${preset} (booted ${booted}) applied` })
    .toMatchObject({
      preset,
      booted,
      reloadRequired: p.antialias !== b.antialias || p.material !== b.material,
      antialias: b.antialias,
      material: b.material,
      maxDpr: p.maxDpr,
      renderScale: p.renderScale,
      shadowMapSize: p.shadowMapSize,
      decorFraction: p.decorFraction,
      skyOctaves: p.skyOctaves,
      activeFps: p.activeFps,
      idleFps: p.idleFps,
      lampHalos: p.lampHalos,
    });
  const d = await diagnostics(page);
  expect(d.quality).toBe(preset);
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  const ratio = Math.min(dpr * p.renderScale, p.maxDpr);
  expect(d.canvas.dpr, 'the canvas follows the render scale and DPR cap at once').toBe(ratio);
  expect(d.canvas.width).toBe(Math.floor(d.canvas.clientWidth * ratio));
}

const savedGraphics = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').graphics as unknown, SETTINGS_STORAGE_KEY);

/** What the real WebGL context was created with. */
const contextAntialias = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    return (canvas.getContext('webgl2') as WebGL2RenderingContext).getContextAttributes()?.antialias;
  });

/** Menu → Reload now: the page reloads to the title, whose button now says Continue. */
async function reloadNow(page: Page, info: TestInfo): Promise<void> {
  const loaded = page.waitForEvent('load');
  await press(info, byId(page, ids.graphicsReload));
  await loaded;
  await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__?.phase === 'title', undefined, { timeout: 15_000 });
  await expect(page.locator('.ui-start-label')).toHaveText('Continue');
}

test('Medium → Low → Reload now → the same town on Low (no MSAA, Lambert) → Medium → reload → back', async ({ page }, info) => {
  test.setTimeout(90_000);
  const errors = trackErrors(page);
  await gotoTitle(page);
  await startBuilding(page);

  // A small town, so the reload has something to keep: one road stroke and a cottage.
  await selectTool(page, 'road');
  await dragCells(page, [16, 24], [31, 24]);
  await selectTool(page, 'cottage');
  await clickFootprint(page, 'cottage', { x: 22, z: 20 });
  const built = await expectDiagnostics(page, { objects: 1, town: { roadTiles: 8, homes: 1 } }, 'road + cottage');

  await openMenuTab(page, 'graphics');
  await expectTab(page, 'medium', false);
  await expectLive(page, 'medium', 'medium');
  expect((await diagnostics(page)).graphics).toMatchObject({ antialias: true, material: 'standard' });

  // Low applies its live parts at once; MSAA and the material need a reload.
  await press(info, segment(page, 'low'));
  await expectLive(page, 'low', 'medium');
  await expectTab(page, 'low', true);
  expect((await diagnostics(page)).perf.targetFps).toBe(30);
  expect(await savedGraphics(page)).toBe('low');
  await expect.poll(() => byId(page, ids.menuPanel).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/graphics-low-reload-${info.project.name}.png` });

  await reloadNow(page, info);
  await clickStart(page);
  await expectDiagnostics(page, { objects: built.objects, town: { roadTiles: built.town.roadTiles, homes: built.town.homes } }, 'the town persisted');
  await expectLive(page, 'low', 'low');
  expect((await diagnostics(page)).graphics).toMatchObject({ booted: 'low', antialias: false, material: 'lambert', reloadRequired: false });
  expect(await contextAntialias(page), 'the real context has no MSAA').toBe(false);
  await openMenuTab(page, 'graphics');
  await expectTab(page, 'low', false);

  await press(info, segment(page, 'medium'));
  await expectLive(page, 'medium', 'low');
  await expectTab(page, 'medium', true);
  expect(await savedGraphics(page)).toBe('medium');

  await reloadNow(page, info);
  await clickStart(page);
  await expectDiagnostics(page, { objects: built.objects, town: { roadTiles: built.town.roadTiles, homes: built.town.homes } }, 'the town persisted again');
  await expectLive(page, 'medium', 'medium');
  expect((await diagnostics(page)).graphics).toMatchObject({ booted: 'medium', antialias: true, material: 'standard', reloadRequired: false });
  expect(await contextAntialias(page), 'the real context has MSAA').toBe(true);
  await openMenuTab(page, 'graphics');
  await expectTab(page, 'medium', false);
  errors.expectNone();
});

test('Medium → High applies live with no reload notice; the keyboard moves between presets', async ({ page }, info) => {
  const errors = trackErrors(page);
  await gotoTitle(page);
  await startBuilding(page);
  await openMenuTab(page, 'graphics');
  await expectTab(page, 'medium', false);

  await press(info, segment(page, 'high'));
  await expectLive(page, 'high', 'medium');
  await expectTab(page, 'high', false);
  expect((await diagnostics(page)).graphics).toMatchObject({ reloadRequired: false, antialias: true, material: 'standard' });
  expect(await savedGraphics(page)).toBe('high');

  if (info.project.name !== 'mobile-chrome') {
    // Keyboard: Shift+Tab back past Style to the Graphics tab; Tab, Tab lands on the checked radio
    // (High); the arrows move the choice like any radio group.
    await page.keyboard.press('Shift+Tab');
    await expect(byId(page, ids.lookOption('classic'))).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(byId(page, ids.menuTab('graphics'))).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(byId(page, ids.graphicsOption('high'))).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expectLive(page, 'medium', 'medium');
    await expectTab(page, 'medium', false);
    await page.keyboard.press('ArrowLeft');
    await expectLive(page, 'low', 'medium');
    await expectTab(page, 'low', true);
    await page.keyboard.press('ArrowRight');
    await expectLive(page, 'medium', 'medium');
    await expectTab(page, 'medium', false);
    expect(await savedGraphics(page)).toBe('medium');
    // The menu is still open (the arrows stayed in the radio group).
    expect((await diagnostics(page)).phase).toBe('menu');
  } else {
    await press(info, segment(page, 'medium'));
    await expectLive(page, 'medium', 'medium');
    await expectTab(page, 'medium', false);
  }
  errors.expectNone();
});

test('Style: New → Reload now → the same town in the new look, with its own icons → Classic → back', async ({ page }, info) => {
  test.setTimeout(90_000);
  const errors = trackErrors(page);
  // The override goes when the player picks another look, so the pick is what the reload shows.
  await gotoTitle(page, '?look=classic');
  await startBuilding(page);
  await selectTool(page, 'cottage');
  await clickFootprint(page, 'cottage', { x: 22, z: 20 });
  await expectDiagnostics(page, { objects: 1, town: { homes: 1 } }, 'a cottage');

  const pick = async (look: LookId, booted: LookId): Promise<void> => {
    const reloadRequired = look !== booted;
    const option = byId(page, ids.lookGroup).locator('.ui-seg-opt', { has: page.locator(`#${ids.lookOption(look)}`) });
    await press(info, option);
    await expect.poll(async () => (await diagnostics(page)).look).toEqual({ id: look, booted, reloadRequired });
    for (const { id } of LOOK_CHOICES) await expect(byId(page, ids.lookOption(id))).toBeChecked({ checked: id === look });
    await expect(notice(page)).toBeVisible({ visible: reloadRequired });
  };
  const expectLook = async (look: LookId, icons: string): Promise<void> => {
    await clickStart(page);
    await expectDiagnostics(page, { objects: 1, town: { homes: 1 } }, 'the town persisted');
    expect((await diagnostics(page)).look).toEqual({ id: look, booted: look, reloadRequired: false });
    const sources = await byId(page, ids.tray).locator('img').evaluateAll((images) => images.map((image) => new URL((image as HTMLImageElement).src).pathname));
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.filter((source) => !source.startsWith(icons))).toEqual([]);
    await openMenuTab(page, 'graphics');
    await expect(notice(page)).toBeHidden();
  };

  await openMenuTab(page, 'graphics');
  await expect(byId(page, ids.lookGroup)).toHaveAccessibleName('Style');
  await pick('town', 'classic');
  await pick('classic', 'classic');
  await pick('town', 'classic');
  await reloadNow(page, info);
  expect(new URL(page.url()).searchParams.has('look')).toBe(false);
  await expectLook('town', '/assets/looks/town/icons/');

  await pick('classic', 'town');
  await reloadNow(page, info);
  await expectLook('classic', '/assets/icons/');
  errors.expectNone();
});

test('a town from before the new look gets one notice, which tool hints do not replace; a new player gets none', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = trackErrors(page);
  const hint = byId(page, ids.hint);
  const NOTICE = /new look.*Menu → Graphics → Style/;
  const stored = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>, SETTINGS_STORAGE_KEY);

  await openTitle(page, '/');
  await startBuilding(page);
  await expect(hint).toHaveText(/Pick something below/);
  expect((await stored()).look).toBe(DEFAULT_LOOK);
  await selectTool(page, 'cottage');
  await clickFootprint(page, 'cottage', { x: 22, z: 20 });
  await expectDiagnostics(page, { objects: 1, town: { homes: 1 } }, 'a cottage');

  // Settings as the game wrote them before there was a look to choose, with the switch that is synced at boot.
  await openTitle(page, '/');
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ muted: false, grid: false })), SETTINGS_STORAGE_KEY);
  await openTitle(page, '/');
  expect(await stored(), 'booting settles nothing').not.toHaveProperty('look');
  await clickStart(page);
  await expectDiagnostics(page, { objects: 1, town: { homes: 1 } }, 'the same town');
  await expect(hint).toHaveText(NOTICE);
  await selectTool(page, 'cottage');
  await expect(hint).toHaveText(NOTICE);
  await expect(hint).toHaveClass(/is-visible/);
  await page.screenshot({ path: `${OUT}/look-notice.png` });
  await openMenuTab(page, 'graphics');
  await expect(hint).not.toHaveClass(/is-visible/);
  expect((await stored()).look).toBe(DEFAULT_LOOK);

  await openTitle(page, '/');
  await clickStart(page);
  await expect(hint).toHaveText(/Pick something below/);
  errors.expectNone();
});
