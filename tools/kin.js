// Generate per-site "Kinships" blocks from the Constellation's own NODES/EDGES.
// Single source of truth: constellation/index.html. Pages cannot drift from the map.
// Idempotent: re-running replaces the block between the KIN markers.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const c = fs.readFileSync(path.join(ROOT, 'constellation/index.html'), 'utf8');
const nb = c.match(/const NODES = \[([\s\S]*?)\n\];/)[1];
const NODES = {};
for (const m of nb.matchAll(/id:"(.*?)",\s*name:"(.*?)",\s*tag:"(.*?)",\s*color:"(.*?)"/g)) {
  NODES[m[1]] = { name: m[2], tag: m[3], color: m[4] };
}
const eb = c.match(/const EDGES = \[([\s\S]*?)\n\];/)[1];
const EDGES = [...eb.matchAll(/\["(.*?)","(.*?)","(.*?)"\]/g)].map(m => [m[1], m[2], m[3]]);

// adjacency: site -> [{id, label}]
const adj = {};
for (const [a, b, label] of EDGES) {
  (adj[a] = adj[a] || []).push({ id: b, label });
  (adj[b] = adj[b] || []).push({ id: a, label });
}

const START = '<!--KIN-->', END = '<!--/KIN-->';

function block(site) {
  const me = NODES[site];
  const kin = (adj[site] || []).slice().sort((x, y) => NODES[x.id].name.localeCompare(NODES[y.id].name));
  if (!kin.length) return null;
  const links = kin.map(k => {
    const n = NODES[k.id];
    return `    <a href="../${k.id}/" style="display:block;text-decoration:none;color:inherit;`
      + `padding:7px 0;border-bottom:1px solid ${me.color}1F">`
      + `<span style="color:${n.color}">${n.name}</span>`
      + `<span style="opacity:.62"> &mdash; ${k.label}</span></a>`;
  }).join('\n');
  return `${START}
  <nav class="kin" aria-label="Related courses" style="margin:34px 0 0;padding:18px 0 0;border-top:1px solid ${me.color}3D">
    <div style="font-family:ui-monospace,Consolas,monospace;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:${me.color};margin-bottom:8px">Kinships</div>
    <div style="font-size:14.5px;line-height:1.5">
${links}
    </div>
    <div style="margin-top:12px;font-size:12.5px;opacity:.55">See all ${Object.keys(NODES).length} as a map in <a href="../constellation/" style="color:${me.color}">The Constellation</a>.</div>
  </nav>
  ${END}`;
}

const sites = Object.keys(NODES);
const skip = new Set(['inner-atlas']); // full-screen canvas app: no document flow, fixed chrome instead
let report = [];
for (const site of sites) {
  const f = path.join(ROOT, site, 'index.html');
  if (!fs.existsSync(f)) { report.push(`MISSING ${site}`); continue; }
  if (skip.has(site)) { report.push(`SKIP    ${site} (no document flow)`); continue; }
  let html = fs.readFileSync(f, 'utf8');
  const b = block(site);
  if (!b) { report.push(`NOKIN   ${site}`); continue; }

  if (html.includes(START)) {
    html = html.replace(new RegExp(START + '[\\s\\S]*?' + END), b);
    report.push(`UPDATE  ${site} (${adj[site].length})`);
  } else {
    const m = html.match(/<footer[^>]*>/);
    if (!m) { report.push(`NOFOOT  ${site}`); continue; }
    const at = m.index + m[0].length;
    html = html.slice(0, at) + '\n  ' + b + html.slice(at);
    report.push(`INSERT  ${site} (${adj[site].length})`);
  }
  if (!process.env.DRY) fs.writeFileSync(f, html);
}
console.log(report.sort().join('\n'));
console.log('\nsites:', sites.length, 'edges:', EDGES.length);
