import { chromium } from 'playwright';

// On GitHub's CPU-only Linux runners, use Mesa through the Xvfb display.
// SwiftShader stalls long enough to time out a click in the full campus scene.
export async function launchBrowser(headed = false) {
  const mesa = process.env.SIM_MESA === '1';
  const backend = mesa ? ['--use-gl=angle', '--use-angle=gl'] :
    process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'];
  const options = {
    headless: !(mesa || headed),
    args: [...backend, '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
  };
  if (process.env.CI) return chromium.launch(options);
  return chromium.launch({ ...options, channel: 'chrome' }).catch(() => chromium.launch(options));
}

export const manualFrames = process.env.SIM_MANUAL_FRAMES === '1';
export const debugQuery = manualFrames ? '?debug=1&frames=manual' : '?debug=1';

// A software draw may finish after the nominal camera settling period.
// Request it after the scene has settled and wait for presentation.
export async function drawFrame(page) {
  if (!manualFrames) return;
  await page.evaluate(async () => {
    const canvas = document.querySelector('.game-canvas canvas');
    const gl = canvas?.getContext('webgl2');
    if (!gl || gl.isContextLost()) throw Error('Missing WebGL context');
    const event = new Event('campus:draw', { cancelable: true });
    if (window.dispatchEvent(event)) throw Error('Manual draw was not acknowledged');
    gl.finish();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}
