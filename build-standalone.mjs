import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = __dirname;
const outHtmlPath = path.join(rootDir, 'HRC-Portal.html');

const result = await build({
  root: rootDir,
  configFile: false,
  plugins: [react(), tailwindcss()],
  build: {
    write: false,
    outDir: 'dist-standalone',
    assetsInlineLimit: 100000000,
    rolldownOptions: {
      output: {
        format: 'iife',
        name: 'HRCPortalApp',
        inlineDynamicImports: true,
      },
    },
  },
});

const outputs = Array.isArray(result) ? result.flatMap((r) => r.output) : result.output;

let cssText = '';
let jsText = '';

for (const item of outputs) {
  if (item.type === 'asset' && item.fileName.endsWith('.css')) {
    cssText += `${item.source}\n`;
  } else if (item.type === 'chunk' && item.isEntry) {
    jsText += `${item.code}\n`;
  }
}

if (!jsText) {
  throw new Error('Standalone build failed: no entry JS bundle was emitted.');
}

const sourceHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const safeJs = jsText.replace(/<\/script/gi, '<\\/script');

let standaloneHtml = sourceHtml.replace(
  /<script\s+type="module"\s+src="\/src\/main\.jsx"\s*><\/script>/i,
  ''
);
standaloneHtml = standaloneHtml.replace('</head>', () => `<style>\n${cssText}</style>\n</head>`);
standaloneHtml = standaloneHtml.replace('</body>', () => `<script>\n${safeJs}</script>\n</body>`);

fs.writeFileSync(outHtmlPath, standaloneHtml, 'utf8');
const sizeKb = (Buffer.byteLength(standaloneHtml, 'utf8') / 1024).toFixed(1);
console.log(`Generated standalone HTML: ${outHtmlPath} (${sizeKb} KB)`);
