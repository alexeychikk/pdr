import type { Plugin } from 'vite';

/**
 * Adds `<link rel="modulepreload">` for the chunks holding the given modules to `index.html`, so
 * they download with the entry instead of after the route chunk that imports them. The browser
 * fetches and parses them early but evaluates them only when a route imports them.
 */
export function preloadChunksPlugin(modules: readonly RegExp[]): Plugin {
  let base = '/';
  return {
    name: 'pdr-preload-chunks',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        if (!bundle) return [];
        return Object.values(bundle)
          .filter(
            (output) =>
              output.type === 'chunk' &&
              !output.isEntry &&
              output.moduleIds.some((id) => modules.some((pattern) => pattern.test(id))),
          )
          .map((chunk) => ({
            tag: 'link',
            attrs: { rel: 'modulepreload', crossorigin: true, href: `${base}${chunk.fileName}` },
            injectTo: 'head' as const,
          }));
      },
    },
  };
}
