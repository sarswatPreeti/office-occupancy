export const themeStorageKey = 'theme';

export function getInitialTheme(storage = localStorage) {
  const storedTheme = storage.getItem(themeStorageKey);

  return storedTheme === 'dark' || storedTheme === 'light' ? storedTheme : 'dark';
}

export function getNextTheme(theme) {
  return theme === 'dark' ? 'light' : 'dark';
}

export function getThemeToggleState(theme) {
  const checked = theme === 'dark';

  return {
    ariaLabel: checked ? 'Switch to light mode' : 'Switch to dark mode',
    checked,
    label: checked ? 'Dark' : 'Light',
    nextLabel: checked ? 'Light' : 'Dark',
  };
}
