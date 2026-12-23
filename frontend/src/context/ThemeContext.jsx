import { createContext, useContext, useEffect, useState } from "react";
import { adjustHexBrightness, hexToRgba } from "../utils/formatters";
export const THEME_PRESETS = [
  {
    id: "obsidian-glass",
    name: "Obsidian Glass",
    description: "Deep Teal Slate & Luminous Blue",
    sidebarBg: "#091A20",
    accent: "#4F8BFF",
    swatchSecondary: "#7AA8FF"
  },
  {
    id: "royal-navy",
    name: "Royal Navy",
    description: "Deep Navy & Royal Blue",
    sidebarBg: "#142B4F",
    accent: "#3978E8",
    swatchSecondary: "#60A5FA"
  },
  {
    id: "focusflow-midnight",
    name: "Midnight Indigo",
    description: "FocusFlow Obsidian & Indigo",
    sidebarBg: "#0E1525",
    accent: "#5B6CF9",
    swatchSecondary: "#818CF8"
  },
  {
    id: "emerald-campus",
    name: "Emerald Scholar",
    description: "Forest Slate & Emerald",
    sidebarBg: "#0D2621",
    accent: "#10B981",
    swatchSecondary: "#34D399"
  },
  {
    id: "crimson-heritage",
    name: "Crimson Heritage",
    description: "Oxford Burgundy & Ruby",
    sidebarBg: "#26121A",
    accent: "#E11D48",
    swatchSecondary: "#FB7185"
  },
  {
    id: "amber-atelier",
    name: "Amber Classic",
    description: "Charcoal & Warm Gold",
    sidebarBg: "#1C1917",
    accent: "#D97706",
    swatchSecondary: "#F59E0B"
  }
];
const STORAGE_KEY = "smartcampus_theme_prefs_v2";
const DEFAULT_PREFS = {
  presetId: "obsidian-glass",
  sidebarBg: "#091A20",
  accent: "#4F8BFF",
  mode: "light",
  density: "comfortable",
  canvasTint: "mist"
};
const CANVAS_TINTS = {
  mist: "#F6F8FC",
  slate: "#F3F5F9",
  ivory: "#FAF9F6"
};
const ThemeContext = createContext(null);
export function ThemeProvider({ children }) {
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...DEFAULT_PREFS, ...JSON.parse(saved) };
    } catch {
    }
    return DEFAULT_PREFS;
  });
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--sidebar-bg", prefs.sidebarBg);
    root.style.setProperty("--sidebar-surface", adjustHexBrightness(prefs.sidebarBg, 16));
    root.style.setProperty("--accent", prefs.accent);
    root.style.setProperty("--accent-hover", adjustHexBrightness(prefs.accent, -18));
    root.style.setProperty("--accent-soft", hexToRgba(prefs.accent, prefs.mode === "dark" ? 0.2 : 0.12));
    root.style.setProperty("--accent-ring", hexToRgba(prefs.accent, 0.28));
    if (prefs.mode === "dark") {
      root.classList.add("dark");
      root.style.setProperty("--canvas-bg", "#0B1120");
      root.style.setProperty("--card-bg", "#111827");
      root.style.setProperty("--card-border", "#1F2937");
      root.style.setProperty("--text-primary", "#F8FAFC");
      root.style.setProperty("--text-secondary", "#CBD5E1");
      root.style.setProperty("--text-muted", "#94A3B8");
    } else {
      root.classList.remove("dark");
      root.style.setProperty("--canvas-bg", CANVAS_TINTS[prefs.canvasTint] || "#F6F8FC");
      root.style.setProperty("--card-bg", "#FFFFFF");
      root.style.setProperty("--card-border", "#E6ECF5");
      root.style.setProperty("--text-primary", "#0F172A");
      root.style.setProperty("--text-secondary", "#475569");
      root.style.setProperty("--text-muted", "#64748B");
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
    }
  }, [prefs]);
  const applyPreset = (presetId) => {
    const found = THEME_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setPrefs((prev) => ({
      ...prev,
      presetId: found.id,
      sidebarBg: found.sidebarBg,
      accent: found.accent
    }));
  };
  const updatePrefs = (patch) => {
    setPrefs((prev) => ({
      ...prev,
      ...patch,
      presetId: patch.sidebarBg || patch.accent ? "custom" : patch.presetId ?? prev.presetId
    }));
  };
  const resetTheme = () => setPrefs(DEFAULT_PREFS);
  return <ThemeContext.Provider value={{ prefs, applyPreset, updatePrefs, resetTheme }}>
      {children}
    </ThemeContext.Provider>;
}
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
