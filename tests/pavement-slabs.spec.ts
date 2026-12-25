import { expect, test } from '@playwright/test';
import { SAVE_STORAGE_KEY } from '../src/game/config';
import type { GroundKind, SavedTown } from '../src/town/types';
import { UI_TEST_IDS } from '../src/ui/testIds';
import { byId, diagnostics, dragCells, expectDiagnostics, gotoTitle, selectTool, startBuilding, trackErrors, waitFrames } from './helpers';

const styleOf = (choice: number) => ({ choice, count: 2 });

test('the pavement tool lays slabs as its second style, over tarmac and back', async ({ page }) => {
  const errors = trackErrors(page);
  await gotoTitle(page);
  await startBuilding(page);

  const counts = async () => {
    await expect.poll(async () => (await diagnostics(page)).save.pending, { timeout: 5_000 }).toBe(false);
    const town = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as SavedTown, SAVE_STORAGE_KEY);
    const of = (kind: GroundKind) => town.ground.reduce((sum, [k, n]) => sum + (k === kind ? n : 0), 0);
    return { tarmac: of('pavement'), slabs: of('pavement-slabs') };
  };

  await selectTool(page, 'pavement');
  await expect(byId(page, UI_TEST_IDS.tool('pavement')).locator('.ui-card-variants i')).toHaveCount(2);
  await expect(byId(page, UI_TEST_IDS.variants).locator('.ui-chip')).toHaveCount(2);
  expect((await diagnostics(page)).variant).toEqual(styleOf(0));
  await dragCells(page, [26, 30], [33, 30]);
  await expect.poll(counts).toEqual({ tarmac: 8, slabs: 0 });

  await byId(page, UI_TEST_IDS.variant(1)).click();
  await expect.poll(async () => (await diagnostics(page)).variant).toEqual(styleOf(1));
  await dragCells(page, [28, 30], [31, 30]);
  await expect.poll(counts).toEqual({ tarmac: 4, slabs: 4 });

  // V goes back to tarmac, and the choice outlives a change of tool.
  await page.keyboard.press('v');
  await expect.poll(async () => (await diagnostics(page)).variant).toEqual(styleOf(0));
  await dragCells(page, [28, 30], [29, 30]);
  await expect.poll(counts).toEqual({ tarmac: 6, slabs: 2 });
  await page.keyboard.press('v');
  await selectTool(page, 'road');
  expect((await diagnostics(page)).variant).toBeNull();
  await selectTool(page, 'pavement');
  expect((await diagnostics(page)).variant).toEqual(styleOf(1));

  const { undoDepth } = (await diagnostics(page)).history;
  await page.keyboard.press('Control+z');
  await expectDiagnostics(page, { history: { undoDepth: undoDepth - 1 } }, 'undo');
  await expect.poll(counts).toEqual({ tarmac: 4, slabs: 4 });
  await waitFrames(page, 10);
  errors.expectNone();
});
