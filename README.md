# Fable

**[andehcreates.github.io/fable](https://andehcreates.github.io/fable/)**

A collection of self-contained interactive explanations. Each site takes one idea that
rewards understanding and builds it out of live simulation rather than assertion — the
reader should be able to *check* every claim by moving a slider.

Twenty-four sites, no frameworks, no build step, no external assets, no tracking. Every
page is a single `index.html` you can open on its own.

---

## Three ways in

|  | |
|---|---|
| **[The shelf](https://andehcreates.github.io/fable/)** | All twenty-four as a list, newest first, filterable by floor or free text. |
| **[The Thread](https://andehcreates.github.io/fable/thread/)** | The same ideas as one *argument*, stacked in four floors. |
| **[The Constellation](https://andehcreates.github.io/fable/constellation/)** | The same ideas as a *map* — a force-directed graph of sites and their kinships. |

The four floors, ground-up:

1. **Ground** — information is physical; order is purchased
2. **Persistence** — what persists predicts; understanding is compression
3. **Interaction** — persisters collide; payoffs decide, not intentions
4. **Reflexivity** — the pattern that notices itself

## The sites

Ordered by floor. Each is one page, roughly 35–55 KB and 6–7 simulations.

**Ground** — Surprise · Invariants · Bedrock · Aeons · Horizons · Overtone · Mirror ·
Limits · Manifold · Drift

**Persistence** — Strange Loop · Inner Atlas · Arrows · Odds · Selection · Filigree ·
Cascade · Threshold · Weave

**Interaction** — Leverage · Overload · Payoff · Delta Map

**Reflexivity** — Descent

(`Bedrock`, `Inner Atlas` and `Delta Map` each sit on two floors.)

---

## Running it locally

`file://` URLs won't work for some pages — serve the directory:

```bash
python -m http.server 8642
# then http://localhost:8642/?v=1
```

Always cache-bust with `?v=N` after an edit; the dev server sends caching headers and
you will otherwise verify a stale copy.

## Repository layout

```
sites.json            SOURCE OF TRUTH — every site's metadata and the kinship graph
index.html            the shelf (generated between the SHELF markers)
404.html
thread/               the ideas as one argument (chips generated per floor)
constellation/        the ideas as a map (NODES/EDGES generated)
<site>/index.html     one self-contained page
tools/
  build.js            sites.json -> shelf, thread chips, constellation
  kin.js              sites.json -> each site's "Kinships" block
  meta.js             canonical + Open Graph + favicon into every page's head
  palette.js          CIE76 ΔE and WCAG contrast maths, shared by build and audit
  audit.js            structural invariants for the whole corpus
```

Everything derived lives between HTML comment markers (`<!--SHELF-->`, `<!--CHIPS:1-->`,
`<!--KIN-->`, `<!--META-->`). Regenerating never touches hand-written prose.

## Adding a site

1. **Write the page.** Copy `threshold/index.html` as the structural template. One
   `index.html`, its own palette over the shared bones.
2. **Add one entry to `sites.json`** — `id`, `no` (next number), `name`, `tag`, `accent`,
   `floor`, `desc` (short, for the map), `blurb` (2–3 sentences, for the shelf) — plus
   3–4 entries in `edges`, each with a 2–5 word kinship label.
3. **Run the tools:**

```bash
node tools/build.js     # shelf, thread chips, constellation — and validates the manifest
node tools/kin.js       # every affected site's Kinships block
node tools/meta.js      # canonical, Open Graph, favicon
node tools/audit.js     # must pass
```

4. **Verify in a browser** — console clean, every canvas painting, every control exercised.

`build.js` refuses to write if the manifest is inconsistent: a duplicate or gapped
number, a missing directory, an orphaned node, a self-edge, an unlabelled edge, or an
accent that collides with an existing one.

### The accent rule

Each site's accent is its identity on the Constellation, so two sites that look alike
silently break the map's encoding. New accents must sit at **ΔE ≥ 20 (CIE76, in Lab)**
from every existing one, and reach **7:1 contrast** against their own background.

`build.js` enforces this for new sites. Fifteen pairs from before the rule was mechanised
are recorded in `sites.json` under `knownCollisions` — including `surprise` and
`strange-loop` at ΔE 2.1, which are effectively the same colour. That list is debt: it
may shrink, never grow. Removing an entry and retuning the accent is a one-line change,
because the convention centralises each accent as a `--ac` CSS variable plus one `C_AC`
JS literal.

## Checks

```bash
node tools/audit.js --table   # health of the corpus, plus a depth table
node tools/build.js --check   # fails if any generated file drifted from sites.json
node tools/meta.js --check    # fails if any page's head block is stale
```

Every check in `audit.js` exists because that exact bug shipped once: a missing
`<meta charset>` (mojibake), a missing doctype (quirks mode), a script that was a
`SyntaxError`, a dead link, `getBoundingClientRect().width` for canvas sizing
(progressively shrinking sims), a stale count word in the prose.

## Conventions worth knowing

- **Never `requestAnimationFrame` for auto-running sims.** rAF fires *zero* times in a
  backgrounded tab — the sim can't be verified and stalls for any reader who scrolls
  away. Use `setInterval`, or a `setTimeout(fn, 16)` shim.
- **Size canvases from `clientWidth`**, never `getBoundingClientRect().width`, which is
  transform-affected and makes sliders progressively shrink the drawing.
- **Verify dynamics, not pixels.** Assert the intended *qualitative behaviour*
  numerically — run N ticks and check the invariant. "Pixels appeared" has twice hidden
  a dead model.
- **Don't duplicate a modality.** `cascade` owns the logistic map, `surprise` owns the
  gas box, `leverage` owns the bathtub.

Two pages are light-themed (`arrows`, `delta-map`). `inner-atlas` is a full-screen canvas
app with no document flow — it gets fixed chrome instead of an inline nav, and `kin.js`
skips it.

## Licence

[MIT](LICENSE) — code and prose alike. Attribution is appreciated but not required.
