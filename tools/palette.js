// Colour maths shared by build.js and audit.js.
// The Constellation encodes each site as its own accent; two sites that look alike
// silently break that encoding. `drift` once shipped at deltaE 5.1 from `mirror`.
const MIN_DE = 20;      // CIE76 in Lab, between any two site accents
const MIN_CONTRAST = 7; // WCAG AAA, accent against that site's own background

function rgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

function lab(hex) {
  // sRGB -> linear -> XYZ (D65) -> Lab
  const [r, g, b] = rgb(hex).map(v => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.00000;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = t => t > 0.008856 ? Math.cbrt(t) : (7.787 * t) + 16 / 116;
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

// CIE76: plain Euclidean distance in Lab.
function deltaE(a, b) {
  const [l1, a1, b1] = lab(a), [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

function luminance(hex) {
  const [r, g, b] = rgb(hex).map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Every accent pair closer than MIN_DE, nearest first.
function collisions(sites, min = MIN_DE) {
  const out = [];
  for (let i = 0; i < sites.length; i++)
    for (let j = i + 1; j < sites.length; j++) {
      const de = deltaE(sites[i].accent, sites[j].accent);
      if (de < min) out.push({ a: sites[i].id, b: sites[j].id, de: +de.toFixed(1) });
    }
  return out.sort((p, q) => p.de - q.de);
}

// A page's ground colour, resolved the way the browser resolves it: read the `body`
// rule's background, then dereference the custom property it points at. Sites name that
// property whatever suits their theme (--bg, --paper, --felt), so matching on the name
// silently skipped pages — the light-themed ones reported a dark theme-colour and were
// dropped from the contrast check entirely.
function pageBg(html) {
  const body = html.match(/(?:^|[};>\s])body\s*\{([^}]*)\}/);
  if (body) {
    const decl = body[1].match(/background(?:-color)?\s*:\s*([^;]+)/);
    if (decl) {
      const lit = decl[1].match(/#[0-9A-Fa-f]{6}\b/);
      if (lit) return lit[0];
      const ref = decl[1].match(/var\(\s*(--[\w-]+)/);
      if (ref) {
        const v = html.match(new RegExp(ref[1] + ':\\s*(#[0-9A-Fa-f]{6})'));
        if (v) return v[1];
      }
    }
  }
  const fallback = html.match(/--(?:bg|paper|felt):\s*(#[0-9A-Fa-f]{6})/);
  return fallback ? fallback[1] : null;
}

module.exports = { MIN_DE, MIN_CONTRAST, deltaE, contrast, collisions, lab, rgb, pageBg };
