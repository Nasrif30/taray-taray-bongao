// Build a file:// edition alongside the standard Pages distribution.
import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
const { output } = await build({
  configFile: false,
  base: './',
  build: {
    write: false,
    assetsInlineLimit: 256000,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const body = output.find((o) => o.fileName === 'index.html').source
const css = output.find((o) => o.fileName.endsWith('.css')).source
const js = output.find((o) => o.type === 'chunk').code
const files = {}
for (const f of [
  'cover.png',
  'overview.png',
  'map.json',
  'land.bin',
  '361407.mp3',
  '517605.mp3',
  '536730.mp3',
  'town.osm.gz',
  'island.osm.gz',
  'municipality.osm.gz',
  'area.geojson',
  'MAP_SOURCES.md',
  'MAP_VALIDATION.md',
  'THIRD_PARTY_ASSETS.md',
  'NOTICES.txt',
  'build.py',
]) {
  const type =
    {
      png: 'image/png',
      mp3: 'audio/mpeg',
      json: 'application/json',
      md: 'text/plain',
      txt: 'text/plain',
    }[f.split('.').pop()] || 'application/octet-stream'
  files[f] = 'data:' + type + ';base64,' + readFileSync('public/' + f).toString('base64')
}
// Keep browser fetch unchanged outside this self-contained module.
const prelude = `
const __tarayFiles=${JSON.stringify(files)};
const __tarayUrl=key=>__tarayFiles[String(key).replace(/^\\.\\//,'')]||key;
const __tarayFetch=key=>window.fetch(__tarayUrl(key));
const __tarayCover=__tarayFiles['cover.png'];
document.getElementById('home').style.backgroundImage='url("'+__tarayCover+'")';
document.addEventListener('click',event=>{
 const link=event.target.closest('a');
 if(!link)return;
 const name=link.getAttribute('href')?.replace(/^\\.\\//,'');
 if(!__tarayFiles[name])return;
 event.preventDefault();
 const a=document.createElement('a');
 a.download=name;
 a.href=__tarayFiles[name];
 a.click();
});
`
const script = prelude + js.replace(/\bfetch\(/g, '__tarayFetch(')
const styles = css.replace(/url\([^)]*cover\.png[^)]*\)/g, 'none')
const result = body
  .replace(/<link[^>]+rel="(?:preload|stylesheet|modulepreload)"[^>]*>/g, '')
  .replace(/<script type="module"[^>]*><\/script>/g, '')
  .replace('</head>', () => '<style>' + styles + '</style></head>')
  .replace(
    '</body>',
    () => '<script type="module">' + script.replace(/<\/script/gi, '<\\/script') + '</script></body>',
  )
writeFileSync('Taray-Taray-Bomba.html', result)
