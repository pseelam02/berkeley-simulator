## What changed and why

## Accuracy evidence
- [ ] Research notes and `sources.json` entries (licence for every image)
- [ ] `measurements.json` values marked `verified` or `estimated`
- [ ] `npm run accuracy` scoreboard: before / after (no regression in this area)
- [ ] Photo pair from `reference_pairs.py` committed under `research/comparisons/`

## Tests
- [ ] `npm run typecheck && npm test && npm run test:e2e` (output below)
- [ ] New place checks under `tests/e2e/places/` (`npm run test:places`)
- [ ] `npm run walk` for every new walkable surface
- [ ] `npm run perf` before / after (within 10% of 60 fps on High)
- [ ] Live MCP check on the Vercel preview: no console errors, walk + bike, two tabs see each other, GIF attached
- [ ] After merge: `npm run test:e2e -- --url https://berkeley-simulator-mu.vercel.app` passes

## Docs
- [ ] `docs/ACCURACY_AUDIT.md` grade and evidence updated
