import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The home-screen app's bar and opening screen were still oxblood after the app went true black (bug hunt, Dec 25).
// The manifest's colours match the page's own theme-color tag.
it('gives the home-screen app the same black as the page', () => {
  const config = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const theme = page.match(/<meta name="theme-color" content="([^"]+)"/)![1];
  expect(config.match(/theme_color: '([^']+)'/)![1]).toBe(theme);
  expect(config.match(/background_color: '([^']+)'/)![1]).toBe(theme);
});
