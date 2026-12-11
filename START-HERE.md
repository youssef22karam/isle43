# START HERE — read this before touching anything

## Build (3 commands, ~2 minutes)

```
node tools/reassemble.mjs
npm install
npm run build
```

Files over 30 KB are committed as parts: `<file>.<ext>.parts/<stem>.partNN.<ext>`.
`reassemble.mjs` joins them back into wholes (it also runs automatically via the
predev/prebuild/prepreview hooks). After editing a whole, run `node tools/split.mjs`
to regenerate its parts. The tools are correct — do not rewrite them.

## Where the fish system lives

- `src/isle/fish/` — the ported fish engine + `FishLife.js`, the runtime. It is wired
  into the game in `src/isle/islands-main.js` (constructed there, updated per frame).
- Fish UI is the FishPanel in `src/App.tsx` — fish are spawned from it.
- `src/isle/fish/three.js` is a three.js-compat shim over isle's own WebGPU renderer:
  there is **no three.js in the bundle** and no second engine. Do not add one.
- Checks that already exist (Dawn headless, no browser/GPU needed):
  `tools/fish-gpu-check` for fish shader pipelines, `node tools/water-check.mjs`
  for the water shaders. Use these — do not build new test rigs.

## Known diagnosis — fish render dark

Already found, do not re-derive it: the darkening comes from water-column **murk
absorption in the shared underwater lighting hooks** (`src/isle/engine/render/`
lighting + WaterLight), not from the fish skin materials (base metalness is low).
A `NO_MURK` material define path exists in the shader system — start there.

## State of the fishes → isle merge

This tree is the Fable integration: fish are **player-spawned via the FishPanel**
(catalogue of 103 species + the procedural generator) around the diver. It is NOT
an automatic habitat census — habitat placement, schools and food chains are
later parts of the merge, not yet done. Known quirk: the Humpback Anglerfish
settles into the seabed (present in the original session too).

## Hard rules for sessions

- Do not rewrite the split/reassemble tools. Do not switch engines. Do not build
  new test rigs — use the repo's checks above.
- If the build breaks, stop and report what broke instead of rebuilding tooling.
- Work in small, verifiable steps; the phone is the final visual check.
