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
