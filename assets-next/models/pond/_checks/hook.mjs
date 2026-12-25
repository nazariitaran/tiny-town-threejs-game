import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
import { pathToFileURL } from 'node:url';
const ROOT = ${JSON.stringify(process.cwd())};
export function resolve(spec, ctx, next) {
  if (spec.startsWith('kit/') || spec.startsWith('models/')) return next(pathToFileURL(ROOT + '/' + spec).href, ctx);
  return next(spec, ctx);
}`));
