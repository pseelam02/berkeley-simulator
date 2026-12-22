// Keep device-specific budgets advisory. A desktop CPU stress profile does
// not simulate the GPU, memory ceiling or thermal behaviour of a real phone.
function range(values) {
  if (!values.length || values.some((v) => !Number.isFinite(v))) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = (sorted.length - 1) / 2;
  return { median: (sorted[Math.floor(mid)] + sorted[Math.ceil(mid)]) / 2, worst: sorted.at(-1) };
}

export function summarize({ visits, drawing }) {
  const cold = visits.map((v) => v.cold);
  const warm = visits.flatMap((v) => (v.warm ? [v.warm] : []));
  const readyMs = range(cold.map((v) => v.worldReadyMs));
  const repeatMs = range(warm.map((v) => v.worldReadyMs));
  const transferBytes = range(cold.map((v) => v.transferBytes));
  const inputMs = range([...cold, ...warm].map((v) => v.enterMs));
  const paintMs = range(cold.map((v) => v.firstPaintMs));
  const low = drawing.filter((v) => v.quality === 'low' && v.view !== 'campus-aerial');
  const warnings = [];
  if (cold[0]?.throttled) {
    if (cold.length < 5 || warm.length < 5) warnings.push('Use --repeat 5 for the full cold and warm budget check.');
    if (!readyMs || readyMs.median > 6000) warnings.push('Cold world readiness exceeds 6 s or is missing.');
    if (!repeatMs || repeatMs.median > 3000) warnings.push('Warm world readiness exceeds 3 s or is missing.');
    if (!paintMs || paintMs.worst > 1500) warnings.push('First paint exceeds 1.5 s or is missing.');
    if (!transferBytes || transferBytes.worst > 4_000_000) warnings.push('Transfer by readiness exceeds 4 MB or is missing.');
  }
  if (!inputMs || inputMs.worst > 500) warnings.push('Input handoff exceeds 500 ms or is missing.');
  if (low.length !== 6) warnings.push('Incomplete Low ground views.');
  for (const row of low) {
    if (row.drawCalls > 250 || row.triangles > 400000) warnings.push(row.view + ' exceeds the Low scene budget.');
  }
  return {
    coldVisits: cold.length,
    warmVisits: warm.length,
    paintMs,
    readyMs,
    repeatMs,
    transferBytes,
    inputMs,
    lowGroundDraws: range(low.map((v) => v.drawCalls)),
    lowGroundTriangles: range(low.map((v) => v.triangles)),
    warnings,
  };
}
