// Serves the production build and opens Chromium with a synthetic microphone.
import { chromium } from '@playwright/test';
import { preview } from 'vite';

export async function withApp(run) {
  const server = await preview({ preview: { port: 8132, strictPort: true } });
  const browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  });
  const open = async (options = {}) => {
    const context = await browser.newContext({ permissions: ['microphone'], locale: 'en-US', ...options });
    const page = await context.newPage();
    await page.goto('http://localhost:8132');
    return page;
  };
  try {
    await run(open);
  } finally {
    await browser.close();
    await new Promise((resolve) => server.httpServer.close(resolve));
  }
}
