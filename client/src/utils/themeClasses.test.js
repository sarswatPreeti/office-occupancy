import assert from 'node:assert/strict';
import test from 'node:test';
import { getDashboardThemeClasses } from './themeClasses.js';

test('getDashboardThemeClasses includes light defaults and dark variants', () => {
  const classes = getDashboardThemeClasses();

  assert.match(classes.frame, /bg-slate-100/);
  assert.match(classes.frame, /dark:bg-slate-700/);
  assert.match(classes.shell, /bg-white/);
  assert.match(classes.shell, /dark:bg-slate-950/);
  assert.match(classes.canvas, /bg-slate-50/);
  assert.match(classes.canvas, /dark:bg-\[/);
  assert.match(classes.card, /bg-white/);
  assert.match(classes.card, /dark:bg-slate-900/);
});
