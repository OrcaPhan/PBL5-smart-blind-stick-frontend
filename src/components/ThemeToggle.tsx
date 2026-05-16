import { useTheme } from "../lib/theme";

export function ThemeToggle() {
  const { theme, toggle_theme } = useTheme();
  return (
    <button
      className="dash-icon"
      type="button"
      onClick={toggle_theme}
      aria-label="Đổi giao diện"
      title={theme === "dark" ? "Chuyển sang nền sáng" : "Chuyển sang nền tối"}
    >
      {theme === "dark" ? "☀️" : "🌙"}
    </button>
  );
}
