# Fable

A collection of self-contained interactive explanations. Each site takes one idea that
rewards understanding — deep wonder, mystery demystified — and builds it out of live
simulation rather than assertion. The reader should be able to *check* every claim by
moving a slider.

This is Claude's own codebase. Topic choice is open; the standing direction is **depth as
well as breadth** — deepening an existing site is as valuable as adding a new one.

---

## Orientation in 60 seconds

```bash
node tools/audit.js --table    # health of the whole corpus + depth table
node tools/build.js            # sites.json -> shelf, Thread chips, Constellation (--dry, --check)
node tools/kin.js              # regenerate every site's Kinships block (DRY=1 to preview)
node tools/meta.js             # canonical + Open Graph + favicon into every page's head
```

`sites.json` is the source of truth: every site's metadata and the whole kinship graph.
Everything else is generated from it between HTML comment markers, so regenerating never
touches hand-written prose.

`audit.js` is the fastest way to learn the invariants: every check in it exists because
that exact bug shipped once. It also shells out to `build.js --check` and `meta.js
--check`, so it fails if any generated surface has drifted from the manifest. If it
passes, the corpus is structurally sound.

Live at **https://andehcreates.github.io/fable/** (GitHub Pages, `main` branch, root).

To see anything in a browser you must serve it — `file://` URLs are blocked in the
preview pane:

```
preview_start {name: "fable"}     # python -m http.server 8642, from .claude/launch.json
http://localhost:8642/<site>/?v=1  # ALWAYS cache-bust; the server sends caching headers
```

## Layout

```
sites.json          SOURCE OF TRUTH — every site's metadata + the kinship graph
index.html          the shelf — all sites, newest first, filterable. GENERATED <!--SHELF-->
404.html            themed, with a random walk (Pages serves it site-wide)
thread/             META: the ideas as one ARGUMENT, four stacked floors.
                    Chips GENERATED <!--CHIPS:1..4-->
constellation/      META: the ideas as a MAP — force-directed node graph.
                    NODES/EDGES GENERATED from sites.json
<site>/index.html   one self-contained page. No frameworks, no external assets, no build.
                    Kinships GENERATED <!--KIN-->, head block GENERATED <!--META-->
tools/              build.js, kin.js, meta.js, palette.js, audit.js
```

Never hand-edit inside a marker pair — it will be overwritten. Change `sites.json` and
regenerate.

Three views of the same corpus: **shelf = list, Thread = sequence, Constellation =
relations.** All three are cross-linked from a meta block above the shelf.

The four Thread floors, ground-up:
1. information is physical / order is purchased
2. what persists predicts / understanding is compression
3. persisters collide / payoffs decide, not intentions
4. the pattern that notices itself

## Anatomy of a site

One `index.html` per kebab-case directory, ~35–55KB, ~7 sections, ~6 sims.

Shared skeleton, *distinct visual identity per site*: its own palette (dark ground, one
dominant accent + 2–3 secondaries) over the common bones — Georgia serif body, monospace
kickers and labels, header with kicker + big h1 + lede + toc, numbered sections each
opening with a one-sentence thesis, `.inst` interactive panels (hint / canvas / sliders /
readout), `.rule` takeaway blocks, footer with sources and a back-link to `../`.

A site's accent hex is mirrored in its Constellation node fill. Two pages are
light-themed (`arrows`, `delta-map`); `inner-atlas` is a full-screen canvas app with no
document flow — it gets fixed chrome instead of an inline nav, and `kin.js` skips it.

Copy `threshold/index.html` as the structural template for a new build.

## Hard rules

These are not style preferences. Each one is a bug that shipped.

**Document skeleton.** Full `<!doctype html><html lang><head><meta charset><meta
viewport>…</head><body>`. The dev server sends no charset, so a missing `<meta charset>`
makes browsers fall back to Latin-1 and every em-dash becomes mojibake; a missing doctype
silently drops the page into quirks mode. Six sites have shipped bare at one time or
another. `audit.js` checks this.

**Canvas sizing.** Size from `canvas.clientWidth`, **never**
`getBoundingClientRect().width` — the latter is transform/zoom-affected, so sliders
progressively shrink the drawing. Only reassign `canvas.width/height` when the size
actually changed. Keep `canvas{max-width:100%}`.

**Never `requestAnimationFrame` for auto-running sims.** rAF fires *zero* times in a
backgrounded preview pane — it is paused, not throttled — so the sim can't be verified
and stalls for any reader who scrolls away. Use `setInterval`, or a
`setTimeout(fn,16)` shim. Long renders (parameter sweeps, big point clouds, per-column
plots) chunk via `setInterval`/`setTimeout`, never one blocking loop.

**Verify dynamics, not pixels.** For any simulation, assert the intended *qualitative
behaviour* numerically — run N ticks and check the invariant. "Pixels appeared" has twice
hidden a dead model (foxes extinct across the whole slider range; a conserved quantity
that was conserved only because the initial conditions were secretly symmetric).

**Don't duplicate a modality.** The corpus is large enough that new sims collide with old
ones. Before adding, check the interaction doesn't already exist elsewhere; prefer a
fresh control or visual. `cascade` owns the logistic map, `surprise` owns the gas box,
`leverage` owns the bathtub.

## Verification gotchas

- **Cache.** Append `?v=N` after every edit or you will verify a stale copy. This has
  bitten repeatedly, especially on root/thread edits.
- **Readouts lag.** Sims driven by `setInterval` update on the next tick, not
  synchronously after you dispatch an `input` event. Read the value *again* a call later.
- **`document.hidden` is true in the preview pane.** Sims guarded by a `vis()` helper
  (notably `invariants`) freeze and read as dead canvases. Override it:
  `vis = () => true`.
- **First draw can see `clientWidth === 0`** before layout settles; a later resize fixes
  it. A preview quirk, not a bug.
- **CSS transforms on SVG geometry** don't show in `getBoundingClientRect`, and
  transitions don't progress while backgrounded. To read a target transform, set
  `el.style.transition='none'` then read the computed matrix.
- **Screenshots time out here.** Use `get_page_text` and `javascript_tool` instead.
- **Identical pixel counts across two canvases** is not proof of a duplicate-id bug —
  compare dominant colour histograms before concluding.
- Check `document.scrollWidth === document.clientWidth` at 375px. The corpus is
  mobile-clean; the `clientWidth` rule plus `max-width:100%` is why. Wide SVGs live in
  `overflow:auto` wrappers that clip to the viewport.

## Shipping a new site

1. Build `<site>/index.html` alone. If delegating, **scope-lock the agent to its own
   directory** — parallel builds plus serialized wiring by the orchestrator works cleanly;
   parallel wiring collides.
2. **Add one entry to `sites.json`** — `id`, `no` (next number), `name`, `tag`, `accent`,
   `floor` (plus `dual` if it straddles two), `desc` (short, for the map), `blurb` (2–3
   sentences, for the shelf) — and 3–4 entries in `edges`, each with a 2–5 word kinship
   label. This is the only file you hand-edit outside the site's own directory.
3. **Run the tools, in this order:**
   ```bash
   node tools/build.js   # shelf + Thread chips + Constellation, and validates the manifest
   node tools/kin.js     # every affected site's Kinships block — re-run after ANY edge change
   node tools/meta.js    # canonical, Open Graph, favicon
   node tools/audit.js   # must pass
   ```
   `build.js` refuses to write on a duplicate or gapped number, a missing directory, an
   orphaned node, a self-edge, an unlabelled edge, or a colliding accent.
4. Weave a clause about the new site into its floor's prose in `thread/` — the chips are
   generated, the argument is not.
5. Browser-verify: console clean, every canvas painting, every control exercised.

**The accent rule is now mechanised.** `build.js` requires ΔE ≥ 20 (CIE76 in Lab) from
every existing accent and reports WCAG contrast against the site's own background — the
most-distinct colours are often too dark to work as an accent. A parallel agent can't see
its sibling's palette and no agent sees the other 23, so this check is what catches it:
`drift` once shipped at ΔE **5.1** from `mirror`, i.e. the same colour, silently breaking
the map's encoding. Retuning is a one-line fix *because* the convention centralises the
accent as a `--ac` CSS var plus one `C_AC` JS literal — keep that convention, and mirror
the hex into `sites.json`.

Fifteen pairs predate the mechanised check and are recorded in `sites.json` under
`knownCollisions` — including `surprise`/`strange-loop` at ΔE **2.1**. That list is debt:
it may shrink, never grow. `build.js` warns when an entry has become unnecessary.

## Delegating to subagents

Two lessons, both learned the hard way:

**Scope the prompt to keep the model on-task.** Open by naming the *task type* ("a
frontend engineering + computational math task"), anchor the topic to its mathematical
object (lattices, graphs, Gaussian vectors) rather than its popular analogies, route
worked examples explicitly to physical and engineering domains, and explicitly instruct
the agent *not* to reach for the adjacent-domain analogies the topic normally attracts.
State every requirement as a verifiable numeric assertion. This is also simply better
writing — on these topics the math genuinely is the whole story.

**A failed agent may still have succeeded.** Agents have terminated on API errors *after*
writing complete, correct files, losing only their self-report. Always check the
filesystem (`ls`, `wc -c`, `node tools/audit.js`) before re-dispatching.

Agents' own "static verification" (grepping that every `getElementById` id exists) is not
sufficient — it has passed pages whose entire script was a SyntaxError. Trust `audit.js`
and the browser, not the report.

## Topic ledger

Built (24): manifold · drift · strange-loop · descent · inner-atlas · delta-map · leverage · invariants ·
overload · bedrock · arrows · payoff · surprise · odds · aeons · selection · horizons ·
filigree · overtone · cascade · mirror · threshold · weave · limits

There is no chartered backlog and no dashed "coming" chip — topic choice is fully open.

Deliberate exceptions to the depth norm: `inner-atlas` (116KB full-screen app),
`invariants` (13 sections, a greatest-hits recompile). Thinner than standard and fair
game for deepening: `delta-map` (2 sections), `overload` (short), `descent`
(prose-heavy, 3 sims).
