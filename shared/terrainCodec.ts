// Reversible two-axis differencing of signed 16-bit LiDAR samples. Adjacent
// heights change slowly. Storing changes in slope gives gzip smaller values.
// Work in place with Int16 wraparound, including at steep retaining walls.
export function terrainDeltas(samples: Int16Array, width: number): Int16Array {
  if (!Number.isInteger(width) || width < 1 || samples.length % width) throw Error('Invalid terrain dimensions');
  for (let i = samples.length - 1; i >= width; i--) samples[i] -= samples[i - width];
  for (let i = samples.length - 1; i > 0; i--) if (i % width !== 0) samples[i] -= samples[i - 1];
  return samples;
}

export function restoreTerrain(samples: Int16Array, width: number, height: number): Int16Array {
  if (samples.length !== width * height) throw Error('Terrain sample count does not match terrain.json');
  for (let i = 1; i < samples.length; i++) if (i % width !== 0) samples[i] += samples[i - 1];
  for (let i = width; i < samples.length; i++) samples[i] += samples[i - width];
  return samples;
}
