// Check model, never published: a pond tiled the way the game does it, over a flat water sheet, with every
// pond item standing where the game would put it.
import { tiles } from 'models/pond/_tiles.js';
import { models as pads } from 'models/pond/lily-pads.js';
import { models as plants } from 'models/pond/reeds.js';
import { models as house } from 'models/pond/bird-house.js';
import { models as ducks } from 'models/pond/duck.js';

// z rows north to south; P pond, L lawn, . field
const POND = ['......', '.PPPP.', '.PPPLL', '..PPLL', '......'];
const built = (list, id) => list.find((d) => d.id === id).build();
// The game lifts lily pads 0.009, draws the duck house at 0.85 and floats ducks with their keel at 0.
const PADS = { lift: 0.009 };
const items = () => ({
  '1,1': [built(pads, 'lily-pads-c'), PADS],
  '2,1': [built(house, 'bird-house'), { s: 0.85 }],
  '3,1': [built(plants, 'reeds-b'), {}],
  '4,1': [built(plants, 'cattails-a'), {}],
  '1,2': [built(plants, 'cattails-b'), {}],
  '2,2': [built(ducks, 'duck'), { rz: 140 }],
  '3,2': [built(pads, 'lily-pads-b'), PADS],
  '2,3': [built(pads, 'lily-pads-a'), PADS],
  '3,3': [built(plants, 'reeds-a'), {}],
});

export const models = [
  {
    category: 'pond',
    replaces: [],
    footprint: null,
    ground: false,
    ao: false,
    cull: false,
    id: 'pond-tiles-check',
    title: 'Pond tiling check',
    order: 998,
    notes: 'Not a game model: a pond tiled from the shore pieces, with the pond items on it.',
    peekViews: [['high', 30, 50], ['low', -35, 16], ['top', 0, 89], ['back', 160, 28]],
    build: () => tiles(POND, items(), 1.0, 3),
  },
];
