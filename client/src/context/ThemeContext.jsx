import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { getInitialTheme, getNextTheme, themeStorageKey } from '../utils/theme.js';

export const ThemeContext = createContext(null);

export default function ThemeProviderComponent({ children }) {
  const [theme, setTheme] = useState(() => getInitialTheme());

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(themeStorageKey, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((currentTheme) => getNextTheme(currentTheme));
  }, []);

  const value = useMemo(
    () => ({
      isDark: theme === 'dark',
      theme,
      toggleTheme,
    }),
    [theme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export { ThemeProviderComponent as ThemeProvider };
