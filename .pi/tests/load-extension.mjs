// Native Node 24 tests use the same host TypeBox dependency that Pi supplies at runtime.
// Production imports remain unchanged; no app workspace dependency is needed for the adapters.
import { existsSync, realpathSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { delimiter, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const binary = process.env.PATH.split(delimiter).map(dir => join(dir, 'pi')).find(existsSync);
if (!binary) throw new Error('Install Pi before running its adapter tests.');
const requirePi = createRequire(realpathSync(binary));
const typebox = pathToFileURL(requirePi.resolve('typebox')).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === 'typebox' ? typebox : specifier, context);
  },
});

export async function loadExtension(url) {
  return (await import(url.href)).default;
}
