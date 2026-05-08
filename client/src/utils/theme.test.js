import assert from 'node:assert/strict';
import test from 'node:test';
import { getInitialTheme, getNextTheme, getThemeToggleState } from './theme.js';

test('getInitialTheme reads a stored light or dark preference', () => {
  const storage = {
    getItem: () => 'dark',
  };

  assert.equal(getInitialTheme(storage), 'dark');
});

test('getInitialTheme falls back to dark when storage is empty or invalid', () => {
  assert.equal(getInitialTheme({ getItem: () => null }), 'dark');
  assert.equal(getInitialTheme({ getItem: () => 'solarized' }), 'dark');
});

test('getNextTheme toggles between light and dark', () => {
  assert.equal(getNextTheme('light'), 'dark');
  assert.equal(getNextTheme('dark'), 'light');
});

test('getThemeToggleState exposes switch labels and checked state', () => {
  assert.deepEqual(getThemeToggleState('dark'), {
    ariaLabel: 'Switch to light mode',
    checked: true,
    label: 'Dark',
    nextLabel: 'Light',
  });

  assert.deepEqual(getThemeToggleState('light'), {
    ariaLabel: 'Switch to dark mode',
    checked: false,
    label: 'Light',
    nextLabel: 'Dark',
  });
});
