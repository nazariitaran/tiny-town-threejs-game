import { Mesh } from 'kit/mesh.js';
import { wall } from 'kit/real.js';
import { face } from 'models/pond/_lib.js';

const DECK = 0.036; // deck top
const HX = 0.15, HY = 0.18; // the deck's half size; the floats stand out beyond it in x

// Boards about 0.027 wide on the deck, 0.017 on the house.
const DECKING = { c: 'planks', tint: '#a8998a', uv: { scale: 0.4 } };
const FRAME = { c: 'planks', tint: '#7d6c5c', uv: { scale: 0.4 } };
const BOARDS = { c: 'planks', tint: '#b59673', uv: { scale: 0.25, rot: 90 } };
const TRIM = { c: 'planks', tint: '#8a6d52', uv: { scale: 0.25, rot: 90 } };
const FELT = { c: 'shingle', tint: '#6e665d', uv: { scale: 0.5 } };

// A gable roof with its ridge along y, drawn from the wall top (z = 0): two shingled planes on a thin deck,
// barge boards on the gables, a lead strip along the ridge.
function feltRoof(m, { w, d, rise, over, overEnd, th }) {
  const a = w / 2, k = rise / a, Ex = a + over, Ez = -over * k, L = d / 2 + overEnd, barge = 0.011;
  // The lead lies 0.0042 off the felt, measured square to the slope.
  const lead = 0.0042 * Math.hypot(1, k);
  for (const s of [1, -1]) {
    const q = (x, y, z) => [s * x, s * y, z];
    m.quad(q(Ex, -L, Ez + th), q(Ex, L, Ez + th), q(0, L, rise + th), q(0, -L, rise + th), { ...FELT, g: [0.5, 1] });
    m.quad(q(Ex, -L, Ez), q(Ex, L, Ez), q(Ex, L, Ez + th), q(Ex, -L, Ez + th), { c: 'woodDark' });
    m.quad(q(Ex, L, Ez), q(Ex, -L, Ez), q(0, -L, rise), q(0, L, rise), { c: 'woodDark', g: 0.2 });
    for (const e of [1, -1]) {
      const y = e * (L + 0.001);
      const pts = [[s * Ex, y, Ez + th - barge], [0, y, rise + th - barge], [0, y, rise + th], [s * Ex, y, Ez + th]];
      m.poly(s * e > 0 ? pts : pts.slice().reverse(), TRIM);
    }
    m.quad(q(0.009, -L, rise + th - 0.009 * k + lead), q(0.009, L, rise + th - 0.009 * k + lead), q(0, L, rise + th + lead), q(0, -L, rise + th + lead), { c: 'greyMid', tint: '#a9a9a9' });
  }
}

function birdHouse() {
  const m = new Mesh();

  // Raft: boards on three bearers across four plastic barrels.
  m.box(2 * HX, 2 * HY, 0.007, { ...DECKING, at: [0, 0, DECK - 0.007] });
  m.box(2 * HX - 0.012, 2 * HY - 0.012, 0.012, { ...FRAME, at: [0, 0, DECK - 0.019] });
  for (const y of [-0.148, 0, 0.148]) m.box(0.372, 0.016, 0.012, { ...FRAME, at: [0, y, DECK - 0.019] });
  for (const sx of [-1, 1]) {
    // An edge uppermost: a level facet would lie a hair above the bearers that cross it.
    for (const y of [-0.012, 0.162]) m.cyl(0.02, 0.15, { c: 'roofNavy', tint: '#d3d7dc', sides: 8, phase: 0, rx: 90, at: [sx * 0.164, y, 0.0126] });
  }

  // House at the back left, gable and doorway to the front.
  const W = 0.15, D = 0.16, WALL = 0.084, RISE = 0.056, FLOOR = 0.005;
  const CX = -0.052, CY = 0.086;
  const DW = 0.062, DH = 0.07;
  m.group({ at: [CX, CY, DECK] }, () => {
    m.box(W + 0.012, D + 0.012, FLOOR, { ...FRAME });
    m.group({ at: [0, 0, FLOOR] }, () => {
      const boards = { ...BOARDS, gz: [0, WALL + RISE] };
      const gable = () => m.tri([-W / 2, 0, WALL], [W / 2, 0, WALL], [0, 0, WALL + RISE], boards);
      m.side('s', W, D, () => {
        wall(m, W, WALL, [{ x: 0, z: 0, w: DW, h: DH }], { ...boards, depth: 0.008 });
        gable();
        // the dark inside, bedding straw on its floor, a board round the doorway
        const x0 = -DW / 2, x1 = DW / 2, y0 = 0.008, y1 = 0.07, dark = { c: 'black', g: [0, 0.5], gz: [0, DH] };
        face(m, [[x0, y0, 0], [x0, y1, 0], [x0, y1, DH], [x0, y0, DH]], dark, null, [1, 0, 0]);
        face(m, [[x1, y0, 0], [x1, y1, 0], [x1, y1, DH], [x1, y0, DH]], dark, null, [-1, 0, 0]);
        face(m, [[x0, y1, 0], [x1, y1, 0], [x1, y1, DH], [x0, y1, DH]], dark, null, [0, -1, 0]);
        face(m, [[x0, y0, DH], [x1, y0, DH], [x1, y1, DH], [x0, y1, DH]], dark, null, [0, 0, -1]);
        m.box(DW - 0.004, 0.074, 0.005, { c: 'fabricCream', tint: '#e2d3a2', at: [0, 0.025, 0], g: [0.3, 0.9] });
        m.frame(DW + 0.016, DH + 0.016, 0.008, 0.004, { ...TRIM, at: [0, 0, -0.008] });
        // a round vent in the gable
        const vent = Array.from({ length: 6 }, (_, k) => [Math.cos((k * Math.PI) / 3) * 0.0075, -0.004, WALL + 0.02 + Math.sin((k * Math.PI) / 3) * 0.0075]);
        face(m, vent, { c: 'black', g: 0.3 }, null, [0, -1, 0]);
      });
      m.side('n', W, D, () => {
        m.panel(W, WALL, boards);
        gable();
        for (const x of [-0.03, 0, 0.03]) m.panel(0.007, 0.007, { c: 'black', g: 0.3, at: [x, -0.004, WALL - 0.016] });
      });
      m.side('e', W, D, () => {
        m.panel(D, WALL, boards);
        // the nest hatch: a ledged board door on two hinges, with a turn-button
        m.box(0.072, 0.005, 0.05, { ...TRIM, at: [0.01, -0.0025, 0.014] });
        for (const x of [-0.016, 0.036]) m.panel(0.012, 0.009, { c: 'metalDark', at: [x, -0.0092, 0.058] });
        m.panel(0.006, 0.013, { c: 'metalDark', at: [0.01, -0.0092, 0.007] });
      });
      m.side('w', W, D, () => {
        m.panel(D, WALL, boards);
        for (const x of [-0.03, 0, 0.03]) m.panel(0.007, 0.007, { c: 'black', g: 0.3, at: [x, -0.004, WALL - 0.016] });
      });
      // corner boards
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) m.box(0.012, 0.012, WALL, { ...TRIM, at: [sx * (W / 2 - 0.002), sy * (D / 2 - 0.002), 0], open: 'b' });
      m.group({ at: [0, 0, WALL] }, () => feltRoof(m, { w: W, d: D, rise: RISE, over: 0.022, overEnd: 0.02, th: 0.006 }));
    });
  });

  // Ramp from the deck's front edge into the water, with cleats for webbed feet.
  const top = [CX, -HY + 0.012, DECK + 0.002], drop = 0.036, run = 0.076;
  const length = Math.hypot(run, drop);
  m.group({ at: top, rx: (Math.atan2(drop, run) * 180) / Math.PI }, () => {
    m.box(0.066, length, 0.006, { ...DECKING, uv: { scale: 0.4, rot: 90 }, at: [0, -length / 2, -0.006] });
    for (const t of [0.2, 0.47, 0.74]) m.box(0.066, 0.006, 0.004, { ...FRAME, at: [0, -length * t, 0] });
  });

  // Mooring: a post at the front right corner and a line running down into the water to the anchor.
  const POST = { c: 'planks', tint: '#7d6c5c', uv: { scale: 0.25, rot: 90 }, sides: 6 };
  // The post stops at the coil of rope and starts again on top of it: no post face lies just under the rope.
  m.cyl(0.007, 0.013, { ...POST, at: [HX - 0.018, -HY + 0.018, DECK - 0.001], capTop: false });
  m.cyl(0.007, 0.011, { ...POST, at: [HX - 0.018, -HY + 0.018, DECK + 0.018], capBottom: false });
  m.pipe([[HX - 0.018, -HY + 0.018, DECK + 0.016], [HX - 0.004, -HY + 0.004, DECK + 0.012], [HX + 0.012, -HY - 0.016, 0.02], [HX + 0.03, -HY - 0.04, 0]], 0.0022, { c: 'fabricCream', tint: '#b9ab8e', sides: 3 });
  m.lathe([[0.0085, 0], [0.0085, 0.006]], { c: 'fabricCream', tint: '#b9ab8e', sides: 6, at: [HX - 0.018, -HY + 0.018, DECK + 0.012] });
  return m;
}

export const models = [
  {
    id: 'bird-house',
    title: 'Duck house',
    category: 'pond',
    replaces: ['bird-house'],
    footprint: [1, 1],
    order: 90,
    notes: 'A floating duck house: weathered deck boards on bearers across four blue plastic barrels, a boarded timber house at the back left under a felt-shingle roof with barge boards and a lead ridge; a doorway with bedding straw inside, a vent in the gable, a hinged nest hatch on the side; a cleated ramp into the water and a mooring line from a corner post. Drawn at 0.85 in the game.',
    ground: false,
    build: birdHouse,
  },
];
