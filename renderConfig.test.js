import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('root package exposes a Render build command that installs client build tooling', async () => {
  const packageJson = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'));
  const renderBuild = packageJson.scripts?.['render-build'] || '';

  assert.match(renderBuild, /npm ci --include=dev --prefix client/);
  assert.match(renderBuild, /npm ci --include=dev --prefix server/);
  assert.match(renderBuild, /npm run build/);
});
