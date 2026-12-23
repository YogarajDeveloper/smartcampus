import { Check, Moon, Palette, RotateCcw, Sun, X } from "lucide-react";
import { THEME_PRESETS, useTheme } from "../../context/ThemeContext";
export function ThemeCustomizer({ open, onClose }) {
  const { prefs, applyPreset, updatePrefs, resetTheme } = useTheme();
  if (!open) return null;
  return <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]" onClick={onClose}>
    <aside
      className="w-full max-w-sm h-full bg-[var(--card-bg)] border-l border-[var(--card-border)] shadow-2xl flex flex-col overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--card-border)]">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
          >
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Theme & Color Preferences</h2>
            <p className="text-xs text-[var(--text-muted)]">Personalize your campus workspace</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close theme customizer"
          className="p-1.5 rounded-lg  color: var(--text-muted); hover: color: var(--text-muted); hover:bg- color: var(--text-muted);"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {
          /* Mode Switch */
        }
        <div>
          <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">Appearance Mode</p>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--canvas-bg)] border border-[var(--card-border)]">
            <button
              type="button"
              onClick={() => updatePrefs({ mode: "light" })}
              className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${prefs.mode === "light" ? "bg-[var(--card-bg)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"}`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light Mode
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ mode: "dark" })}
              className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${prefs.mode === "dark" ? "bg-[var(--card-bg)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"}`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark Mode
            </button>
          </div>
        </div>

        {
          /* Curated Presets */
        }
        <div>
          <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">Curated Campus Palettes</p>
          <div className="grid grid-cols-2 gap-2.5">
            {THEME_PRESETS.map((preset) => {
              const active = prefs.presetId === preset.id;
              return <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`text-left p-3 rounded-xl border transition-all ${active ? "border-[var(--accent)] ring-2 ring-[var(--accent-ring)] bg-[var(--accent-soft)]/40" : "border-[var(--card-border)] hover:border-slate-300 dark:hover:border-slate-700 bg-[var(--card-bg)]"}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-5 h-5 rounded-md border border-black/10"
                      style={{ backgroundColor: preset.sidebarBg }}
                    />
                    <span
                      className="w-5 h-5 rounded-md border border-black/10"
                      style={{ backgroundColor: preset.accent }}
                    />
                  </div>
                  {active && <Check className="w-4 h-4 text-[var(--accent)]" />}
                </div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">{preset.name}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{preset.description}</p>
              </button>;
            })}
          </div>
        </div>

        {
          /* Custom Color Pickers */
        }
        <div>
          <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">Custom Brand Colors</p>
          <div className="space-y-3">
            <label className="flex items-center justify-between p-3 rounded-xl border border-[var(--card-border)] bg-[var(--canvas-bg)]/50 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">Primary Shell & Sidebar</p>
                <p className="text-[11px] font-mono text-[var(--text-muted)] uppercase mt-0.5">{prefs.sidebarBg}</p>
              </div>
              <input
                type="color"
                value={prefs.sidebarBg}
                onChange={(e) => updatePrefs({ sidebarBg: e.target.value })}
                className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl border border-[var(--card-border)] bg-[var(--canvas-bg)]/50 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">Accent & Interactive Color</p>
                <p className="text-[11px] font-mono text-[var(--text-muted)] uppercase mt-0.5">{prefs.accent}</p>
              </div>
              <input
                type="color"
                value={prefs.accent}
                onChange={(e) => updatePrefs({ accent: e.target.value })}
                className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer"
              />
            </label>
          </div>
        </div>

        {
          /* Light Surface Tint */
        }
        {prefs.mode === "light" && <div>
          <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">Workspace Canvas Tint</p>
          <div className="grid grid-cols-3 gap-2">
            {["mist", "slate", "ivory"].map((tint) => <button
              key={tint}
              type="button"
              onClick={() => updatePrefs({ canvasTint: tint })}
              className={`py-2 px-3 rounded-xl border text-xs font-medium capitalize transition-all ${prefs.canvasTint === tint ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold" : "border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)]"}`}
            >
              {tint}
            </button>)}
          </div>
        </div>}

        {
          /* Table Density */
        }
        <div>
          <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5">Table Row Density</p>
          <div className="grid grid-cols-2 gap-2">
            {["comfortable", "compact"].map((d) => <button
              key={d}
              type="button"
              onClick={() => updatePrefs({ density: d })}
              className={`py-2 px-3 rounded-xl border text-xs font-medium capitalize transition-all ${prefs.density === d ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold" : "border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)]"}`}
            >
              {d}
            </button>)}
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-[var(--card-border)] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={resetTheme}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Default
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] transition-colors"
        >
          Done
        </button>
      </div>
    </aside>
  </div>;
}
