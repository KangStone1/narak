// node tools/shot.mjs out_dir name:opts_json ...   여러 동작을 병렬로 찍는다
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'; import { build } from 'esbuild'; import fs from 'fs'; import path from 'path';
const root = path.resolve(import.meta.dirname, '..'); const [,, out, ...jobs] = process.argv; fs.mkdirSync(out, { recursive: true });
const js = (await build({ entryPoints: [root + '/src/dev.js'], bundle: true, write: false, format: 'iife', loader: { '.json': 'json' } })).outputFiles[0].text;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all([0, 1, 2].map(async w => { const p = await b.newPage(); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 1500))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600))); await p.setContent('<canvas></canvas>'); await p.addScriptTag({ content: js });
  for (let i = w; i < jobs.length; i += 3) { const k = jobs[i].indexOf(':'), name = k < 0 ? jobs[i] : jobs[i].slice(0, k), o = k < 0 ? {} : JSON.parse(jobs[i].slice(k + 1)); const u = await p.evaluate(([n, o]) => window.sheet(n, o), [name, o]); const f = `${out}/${i}_${name.replace('@', '')}.png`; fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); } }));
await b.close();
