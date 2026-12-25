// Wording for the lighting switch, shared by the views that have one. No three.js here: the model page reads it before the viewer loads.
export const LIGHTING_LABELS = { game: 'Game lighting (today)', proposed: 'Proposed lighting' };

export const LIGHTING_NOTE =
  'Game lighting is what the game has today: the sun, a hemisphere light at 0.8 and a studio room environment at 0.18. Proposed lighting keeps the sun and the tone mapping and swaps the room for a clear sky (sun in the same place, a grass plain below) at 0.7 for fill and reflections, lowers the hemisphere light to 0.25 and widens the shadow filter. The choice is remembered.';
