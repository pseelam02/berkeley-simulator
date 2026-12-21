/** Use the exact same shift, roll and portrait framing in both benchmarks. */
export async function setView(page, preset, width = 1280, height = 720) {
  const { aspect, camera, lookAt, fov, roll, standAt } = preset;
  const viewport = { width: aspect ? Math.round((height * aspect[0]) / aspect[1]) : width, height };
  await page.setViewportSize(viewport);
  await page.evaluate((view) => window.__berkeleySim.photo(view), { ...camera, lookAt, fov, roll, standAt });
  return viewport;
}
