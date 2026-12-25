// Paints the ground options' textures off the page's thread.
import { OPTIONS, paintOption } from './ground-options.js';

self.onmessage = ({ data: id }) => {
  const made = paintOption(OPTIONS.find((option) => option.id === id));
  self.postMessage({ id, ...made }, [made.colour.buffer, made.normal.buffer, made.close.buffer]);
};
