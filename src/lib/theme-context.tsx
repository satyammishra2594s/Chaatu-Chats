import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ColorTheme = "midnight-blue" | "midnight-pink";

type ThemeContextValue = {
  theme: ColorTheme;
  setTheme: (theme: ColorTheme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const KEY = "orbit-color-theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ColorTheme>("midnight-blue");

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "midnight-blue" || saved === "midnight-pink") setTheme(saved);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(KEY, theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => current === "midnight-blue" ? "midnight-pink" : "midnight-blue");
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
