// Regenerate every derived surface from sites.json — the single source of truth.
//
//   node tools/build.js           write the files
//   node tools/build.js --check   verify on-disk matches the manifest (exit 1 on drift)
//   node tools/build.js --dry     print what would change, write nothing
//
// Derived: the root shelf, the Thread's floor chips, the Constellation's NODES/EDGES.
// Adding a site is now: write <site>/index.html, add one manifest entry, run this.
const fs = require('fs'), path = require('path');
const { MIN_DE, MIN_CONTRAST, contrast, collisions, pageBg } = require('./palette.js');

const ROOT = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const DRY = process.argv.includes('--dry');
const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'sites.json'), 'utf8'));
const { sites, edges } = M;
const ALLOWED = new Set((M.knownCollisions || []).map(p => p.slice().sort().join('|')));

const errs = [], warns = [];
const fail = m => errs.push('  FAIL  ' + m);
const warn = m => warns.push('  warn  ' + m);

// ---------- validate the manifest ----------
const byId = new Map();
for (const s of sites) {
  if (byId.has(s.id)) fail(`duplicate id ${s.id}`);
  byId.set(s.id, s);
  for (const k of ['id', 'no', 'name', 'tag', 'accent', 'floor', 'desc', 'blurb'])
    if (s[k] === undefined) fail(`${s.id} missing field "${k}"`);
  if (!/^#[0-9A-F]{6}$/i.test(s.accent || '')) fail(`${s.id} accent "${s.accent}" is not #RRGGBB`);
  if (!fs.existsSync(path.join(ROOT, s.id, 'index.html'))) fail(`${s.id} has no index.html`);
  if (![1, 2, 3, 4].includes(s.floor)) fail(`${s.id} floor ${s.floor} is not 1-4`);
  if (s.dual !== undefined && ![1, 2, 3, 4].includes(s.dual)) fail(`${s.id} dual ${s.dual} is not 1-4`);
}
// numbering must be a contiguous 1..N, so the shelf ordinals never collide or gap
const nos = sites.map(s => s.no).sort((a, b) => a - b);
nos.forEach((n, i) => { if (n !== i + 1) fail(`numbering is not contiguous 1..${sites.length} (saw ${n} at slot ${i + 1})`); });

// every site directory must appear in the manifest
for (const d of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (!d.isDirectory() || d.name.startsWith('.')) continue;
  if (['tools', 'thread', 'constellation'].includes(d.name)) continue;
  if (!fs.existsSync(path.join(ROOT, d.name, 'index.html'))) continue;
  if (!byId.has(d.name)) fail(`directory ${d.name}/ has no sites.json entry`);
}

// ---------- validate edges ----------
const deg = new Map(sites.map(s => [s.id, 0]));
const seenEdge = new Set();
for (const [a, b, label] of edges) {
  if (!byId.has(a) || !byId.has(b)) { fail(`edge ${a}-${b} has an unknown endpoint`); continue; }
  if (a === b) fail(`self-edge on ${a}`);
  const key = [a, b].sort().join('|');
  if (seenEdge.has(key)) fail(`duplicate edge ${a}-${b}`);
  seenEdge.add(key);
  if (!label || label.length < 3) fail(`edge ${a}-${b} has no kinship label`);
  if (label && label.split(/\s+/).length > 5) warn(`edge ${a}-${b} label is over 5 words: "${label}"`);
  deg.set(a, deg.get(a) + 1); deg.set(b, deg.get(b) + 1);
}
for (const [id, d] of deg) {
  if (d === 0) fail(`node ${id} is orphaned (no edges)`);
  else if (d < 3) warn(`node ${id} has only ${d} edge${d > 1 ? 's' : ''} (convention is 3-4)`);
}

// ---------- validate the palette ----------
// A site's accent is its identity on the Constellation; two that look alike break
// the map's encoding. New collisions are fatal; the ones the corpus shipped with are
// listed in sites.json:knownCollisions so the debt is visible and can only shrink.
const hits = collisions(sites);
for (const c of hits) {
  const key = [c.a, c.b].sort().join('|');
  if (ALLOWED.has(key)) warn(`accent ΔE ${c.de} between ${c.a} and ${c.b} (known, target ≥${MIN_DE})`);
  else fail(`accent ΔE ${c.de} between ${c.a} and ${c.b} — below the ΔE ≥ ${MIN_DE} floor`);
}
for (const key of ALLOWED) {
  if (!hits.some(c => [c.a, c.b].sort().join('|') === key))
    warn(`knownCollisions lists ${key.replace('|', ' + ')} but it now passes — remove the entry`);
}
// an accent also has to be legible on its own page
for (const s of sites) {
  const bg = pageBg(fs.readFileSync(path.join(ROOT, s.id, 'index.html'), 'utf8'));
  if (!bg) { warn(`${s.id} has no --bg or --paper to check contrast against`); continue; }
  const cr = contrast(s.accent, bg);
  if (cr < MIN_CONTRAST) warn(`${s.id} accent ${s.accent} is ${cr.toFixed(1)}:1 against its own background ${bg} (want ≥${MIN_CONTRAST}:1)`);
}

if (errs.length) {
  console.log(errs.join('\n') + `\n\n${errs.length} FAILED — nothing written`);
  process.exit(1);
}

// ---------- emit ----------
// Escape to numeric entities so the pages render correctly even if a server
// sends no charset. This is the mojibake bug, closed at the generator.
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  .replace(/[\u0080-\uFFFF]/g, c => '&#' + c.charCodeAt(0) + ';');


const byNo = sites.slice().sort((a, b) => b.no - a.no);

function shelf() {
  return byNo.map(s => `    <li data-id="${s.id}" data-tag="${esc(s.tag.toLowerCase())}" data-floor="${s.floor}${s.dual ? ' ' + s.dual : ''}" data-name="${esc(s.name.toLowerCase())}">
      <a href="./${s.id}/">
        <span class="no">${String(s.no).padStart(2, '0')}</span><span class="name">${esc(s.name)} <b>&rarr;</b></span><span class="tag">${esc(s.tag)}</span>
        <span class="sub">${esc(s.blurb)}</span>
      </a>
    </li>`).join('\n');
}

function chips(floor) {
  return byNo.slice().sort((a, b) => a.no - b.no)
    .filter(s => s.floor === floor || s.dual === floor)
    .map(s => `<a href="../${s.id}/">${esc(s.name)}</a>`).join('');
}

function nodes() {
  const w = Math.max(...sites.map(s => s.id.length)) + 3;
  const wn = Math.max(...sites.map(s => s.name.length)) + 3;
  const wt = Math.max(...sites.map(s => s.tag.length)) + 3;
  return sites.map((s, i) => {
    const head = `  {id:${JSON.stringify(s.id) + ','} `.padEnd(w + 8)
      + `name:${JSON.stringify(s.name) + ','} `.padEnd(wn + 8)
      + `tag:${JSON.stringify(s.tag) + ','} `.padEnd(wt + 7)
      + `color:"${s.accent}", floor:${s.floor}${s.dual ? `, dual:${s.dual}` : ''},`;
    return `${head}\n    desc:${JSON.stringify(s.desc)}}${i < sites.length - 1 ? ',' : ''}`;
  }).join('\n');
}

function edgeList() {
  return edges.map(([a, b, l]) => `  [${JSON.stringify(a)},${JSON.stringify(b)},${JSON.stringify(l)}]`).join(',\n');
}

// Replace the text between a pair of HTML comment markers, keeping the markers.
function between(html, tag, body, file) {
  const re = new RegExp(`(<!--${tag}-->)[\\s\\S]*?(<!--/${tag}-->)`);
  if (!re.test(html)) throw new Error(`${file}: no <!--${tag}--> ... <!--/${tag}--> markers`);
  return html.replace(re, (_, a, b) => `${a}\n${body}\n  ${b}`);
}

const writes = [];
function stage(rel, next) {
  const abs = path.join(ROOT, rel);
  const prev = fs.readFileSync(abs, 'utf8');
  if (prev !== next) writes.push({ rel, abs, next });
}

// root shelf
{
  let h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  h = between(h, 'SHELF', shelf(), 'index.html');
  stage('index.html', h);
}
// thread chips, one marker per floor
{
  let h = fs.readFileSync(path.join(ROOT, 'thread/index.html'), 'utf8');
  for (const f of [1, 2, 3, 4])
    h = h.replace(new RegExp(`(<!--CHIPS:${f}-->)[\\s\\S]*?(<!--/CHIPS:${f}-->)`), (m, a, b) => {
      if (!m) throw new Error(`thread: no CHIPS:${f} markers`);
      return `${a}<div class="chips">${chips(f)}</div>${b}`;
    });
  for (const f of [1, 2, 3, 4])
    if (!h.includes(`<!--CHIPS:${f}-->`)) throw new Error(`thread/index.html: no <!--CHIPS:${f}--> markers`);
  stage('thread/index.html', h);
}
// constellation arrays
{
  let h = fs.readFileSync(path.join(ROOT, 'constellation/index.html'), 'utf8');
  if (!/const NODES = \[[\s\S]*?\n\];/.test(h)) throw new Error('constellation: no NODES array');
  h = h.replace(/const NODES = \[[\s\S]*?\n\];/, `const NODES = [\n${nodes()}\n];`);
  h = h.replace(/const EDGES = \[[\s\S]*?\n\];/, `const EDGES = [\n${edgeList()}\n];`);
  stage('constellation/index.html', h);
}

if (CHECK) {
  if (writes.length) {
    console.log(writes.map(w => `  DRIFT  ${w.rel} differs from sites.json — run: node tools/build.js`).join('\n'));
    process.exit(1);
  }
  console.log(`in sync with sites.json — ${sites.length} sites, ${edges.length} edges`);
} else if (DRY) {
  console.log(writes.length ? writes.map(w => `  would write  ${w.rel}`).join('\n') : '  nothing to write');
} else {
  for (const w of writes) fs.writeFileSync(w.abs, w.next);
  console.log(writes.length ? writes.map(w => `  wrote  ${w.rel}`).join('\n') : '  already up to date');
}
if (warns.length) console.log('\n' + warns.join('\n'));
if (!CHECK) console.log(`\n${sites.length} sites · ${edges.length} edges · floors ${[1, 2, 3, 4].map(f => sites.filter(s => s.floor === f || s.dual === f).length).join('/')}`);
