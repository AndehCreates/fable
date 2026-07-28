// Inject the head block every page needs but no page should hand-maintain:
// canonical URL, Open Graph + Twitter card, theme-colour, and a favicon tinted
// with that page's own accent. Idempotent — rewrites between the META markers.
//
//   node tools/meta.js            write
//   node tools/meta.js --check    exit 1 if any page is out of date
//   DRY=1 node tools/meta.js      preview
const fs = require('fs'), path = require('path');
const { pageBg } = require('./palette.js');
const ROOT = path.join(__dirname, '..');
const BASE = 'https://andehcreates.github.io/fable';
const CHECK = process.argv.includes('--check');

const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'sites.json'), 'utf8'));
const START = '<!--META-->', END = '<!--/META-->';

// The two meta pages aren't in sites.json; they get the shelf's own palette.
const PAGES = M.sites.map(s => ({
  dir: s.id, url: `${BASE}/${s.id}/`, accent: s.accent, desc: s.desc, type: 'article'
})).concat([
  { dir: 'thread', url: `${BASE}/thread/`, accent: '#D9B36A', type: 'article',
    desc: 'The whole shelf as one argument, in sequence: four floors from "information is physical" up to "the pattern that notices itself".' },
  { dir: 'constellation', url: `${BASE}/constellation/`, accent: '#D9B36A', type: 'article',
    desc: 'The same ideas as a map rather than a list — a force-directed graph of every site and the kinships between them.' }
]);

const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function favicon(accent, bg) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>`
    + `<rect width='32' height='32' rx='7' fill='${bg}'/>`
    + `<g stroke='${accent}' fill='${accent}'>`
    + `<path d='M9 22 L16 10 L23 19' fill='none' stroke-width='1.5' opacity='.5'/>`
    + `<circle cx='9' cy='22' r='2.6'/><circle cx='16' cy='10' r='2.6'/><circle cx='23' cy='19' r='2.6'/>`
    + `</g></svg>`;
  return 'data:image/svg+xml,' + svg.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/"/g, "'");
}

function block(p, title, bg) {
  const t = attr(title), d = attr(p.desc);
  return [START,
    `<link rel="canonical" href="${p.url}">`,
    `<meta name="theme-color" content="${bg}">`,
    `<meta property="og:type" content="${p.type}">`,
    `<meta property="og:site_name" content="Fable">`,
    `<meta property="og:url" content="${p.url}">`,
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta name="twitter:card" content="summary">`,
    `<meta name="twitter:title" content="${t}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<link rel="icon" href="${favicon(p.accent, bg)}">`,
    END].join('\n');
}

const report = [], stale = [];
for (const p of PAGES) {
  const f = path.join(ROOT, p.dir, 'index.html');
  let html = fs.readFileSync(f, 'utf8');
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1];
  if (!title) { report.push(`NOTITLE ${p.dir}`); continue; }
  const bg = pageBg(html) || '#0A0C10';
  const b = block(p, title.trim(), bg);

  let next;
  if (html.includes(START)) {
    next = html.replace(new RegExp(START + '[\\s\\S]*?' + END), () => b);
  } else {
    // sit the block right after the description, or failing that after the viewport meta
    const m = html.match(/<meta[^>]+name=["']description["'][^>]*>/i)
      || html.match(/<meta[^>]+name=["']viewport["'][^>]*>/i);
    if (!m) { report.push(`NOANCHOR ${p.dir}`); continue; }
    const at = m.index + m[0].length;
    next = html.slice(0, at) + '\n' + b + html.slice(at);
  }

  if (next === html) { report.push(`OK      ${p.dir}`); continue; }
  stale.push(p.dir);
  report.push(`${html.includes(START) ? 'UPDATE ' : 'INSERT '} ${p.dir}`);
  if (!CHECK && !process.env.DRY) fs.writeFileSync(f, next);
}

console.log(report.sort().join('\n'));
if (CHECK && stale.length) {
  console.log(`\n${stale.length} page(s) out of date — run: node tools/meta.js`);
  process.exit(1);
}
console.log(`\n${PAGES.length} pages`);
