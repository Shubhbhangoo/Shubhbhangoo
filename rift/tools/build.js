// The only dependencies are local modules with one-line named imports.
// Inline them into one offline document without an npm install or build service.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(resolve(root, file), 'utf8');
const modules = ['src/model.js','src/search.js','src/trace.js','web/icons.js','web/graph.js','web/app.js'];
const app = modules.map(file => read(file)
  .replace(/^import .*;$/gm, '')
  .replace(/^export /gm, '')).join('\n');
if (/^import |^export /m.test(app)) throw Error('Unresolved module in standalone build');
const html = read('web/index.html')
  .replace('/* style */', () => read('web/style.css'))
  .replace('/* app */', () => app);
const out = resolve(root, 'dist');
mkdirSync(out, {recursive: true});
writeFileSync(resolve(out, 'index.html'), html);
