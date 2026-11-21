// Node test-loader: resolves extensionless relative imports to .ts/.tsx files so
// the TypeScript sources can be exercised with the built-in `node --test` runner
// (no extra dev dependency required).
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CANDIDATE_SUFFIXES = ['.ts', '.tsx', '.mjs', '.js', '/index.ts', '/index.tsx'];

registerHooks({
  resolve(specifier, context, nextResolve) {
    const isRelative = specifier.startsWith('./') || specifier.startsWith('../');
    const hasExtension = /\.[cm]?[jt]sx?$/.test(specifier);

    if (isRelative && !hasExtension && context.parentURL) {
      try {
        const target = new URL(specifier, context.parentURL);
        if (target.protocol === 'file:') {
          const basePath = fileURLToPath(target);
          for (const suffix of CANDIDATE_SUFFIXES) {
            if (existsSync(basePath + suffix)) {
              return nextResolve(specifier + suffix, context);
            }
          }
        }
      } catch {
        // Fall back to the default resolver below.
      }
    }

    return nextResolve(specifier, context);
  },
});
