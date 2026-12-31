import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; const r = path.resolve(import.meta.dirname, '..');
const js = (await build({ entryPoints: [r + '/src/app.js'], bundle: true, minify: true, write: false, format: 'iife', charset: 'utf8' })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync(r + '/index.html', fs.readFileSync(r + '/src/page.html', 'utf8').replace('/*APP*/', () => js)); console.log((fs.statSync(r + '/index.html').size / 1e6).toFixed(2), 'MB');
