// Writes one self-contained HTML file (it still loads Python from the CDN):
//   node test/standalone.mjs out.html
import fs from 'node:fs';
const dir = new URL('../', import.meta.url), read = f => fs.readFileSync(new URL(f, dir), 'utf8');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${read('style.css')}</style>`)
  .replace(/<script src="([\w-]+\.js)"><\/script>/g, (_, f) => `<script>\n${read(f)}</script>`);
fs.writeFileSync(process.argv[2], html);
