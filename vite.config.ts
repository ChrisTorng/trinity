import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const b64 = (f: string) => readFileSync(new URL(f, import.meta.url)).toString('base64');

/** The icons ride inside the page as data URIs, so the single file needs nothing beside it. */
const inlineIcons = (): Plugin => ({
  name: 'inline-icons',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html
        .replace('ICON_SVG_HERE', `data:image/svg+xml;base64,${b64('./public/icon.svg')}`)
        .replace('ICON_PNG_HERE', `data:image/png;base64,${b64('./public/icon-180.png')}`),
  },
});

// One self-contained HTML file: fonts, code and all. Nothing to host but the page.
export default defineConfig({
  plugins: [inlineIcons(), viteSingleFile()],
  build: { assetsInlineLimit: 100_000_000, target: 'es2022', cssCodeSplit: false },
});
