import { toggleTheme, useTheme } from "../lib/theme";

/** The same half-moon switch as the CFA companion; it turns over in light mode. */
export default function ThemeToggle({
  className = "",
}: {
  className?: string;
}) {
  const theme = useTheme();
  const label = `Switch to ${theme === "dark" ? "light" : "dark"} mode`;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`theme-toggle ${className}`}
    >
      <span aria-hidden>◐</span>
    </button>
  );
}
