import { createContext, useContext, useEffect, useState } from "react";

type Theme = "dark" | "light";

interface ThemeContextValue {
  theme: Theme;
  toggle_theme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  toggle_theme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, set_theme] = useState<Theme>(() => {
    try {
      return (localStorage.getItem("ss_theme") as Theme) ?? "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("ss_theme", theme);
    } catch {}
  }, [theme]);

  function toggle_theme() {
    set_theme((t) => (t === "dark" ? "light" : "dark"));
  }

  return (
    <ThemeContext.Provider value={{ theme, toggle_theme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
