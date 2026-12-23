import { Link } from "react-router-dom";
import { Check, Moon, Palette, RotateCcw, Sun } from "lucide-react";
import { PageHeader } from "../../components/common/StatCard";
import { THEME_PRESETS, useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
export function SettingsPage() {
  const { prefs, applyPreset, updatePrefs, resetTheme } = useTheme();
  const { showToast } = useToast();
  return <div className="space-y-6">
      <PageHeader
    title="System Settings"
    description="Customize the workspace colours and appearance. College details are managed in Academic Setup."
  />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {
    /* Dynamic Color & Theme Preferences */
  }
        <div className="xl:col-span-7 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--card-border)]">
            <div className="flex items-center gap-3">
              <div
    className="w-10 h-10 rounded-xl flex items-center justify-center"
    style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
  >
                <Palette className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">Dynamic Color &amp; Appearance</h2>
                <p className="text-xs text-[var(--text-muted)]">Changes apply instantaneously across all charts, navigation, and controls.</p>
              </div>
            </div>
            <button
    type="button"
    onClick={() => {
      resetTheme();
      showToast("Theme reset to Royal Navy default", "info");
    }}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--canvas-bg)]"
  >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          {
    /* Preset Swatches */
  }
          <div>
            <p className="text-xs font-semibold text-[var(--text-secondary)] mb-3">Theme Presets</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {THEME_PRESETS.map((preset) => {
    const active = prefs.presetId === preset.id;
    return <button
      key={preset.id}
      type="button"
      onClick={() => applyPreset(preset.id)}
      className={`text-left p-3.5 rounded-xl border transition-all ${active ? "border-[var(--accent)] ring-2 ring-[var(--accent-ring)] bg-[var(--accent-soft)]/30" : "border-[var(--card-border)] hover:border-slate-300 dark:hover:border-slate-700"}`}
    >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-md border border-black/10" style={{ backgroundColor: preset.sidebarBg }} />
                        <span className="w-5 h-5 rounded-md border border-black/10" style={{ backgroundColor: preset.accent }} />
                      </div>
                      {active && <Check className="w-4 h-4 text-[var(--accent)]" />}
                    </div>
                    <p className="text-xs font-bold text-[var(--text-primary)]">{preset.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{preset.description}</p>
                  </button>;
  })}
            </div>
          </div>

          {
    /* Custom Color Pickers */
  }
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--canvas-bg)]/50 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">Custom Primary Shell</p>
                <p className="text-xs font-mono text-[var(--text-muted)] uppercase mt-0.5">{prefs.sidebarBg}</p>
              </div>
              <input
    type="color"
    value={prefs.sidebarBg}
    onChange={(e) => updatePrefs({ sidebarBg: e.target.value })}
    className="w-10 h-10 rounded-lg border-0 bg-transparent cursor-pointer"
  />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--card-border)] bg-[var(--canvas-bg)]/50 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">Custom Accent Color</p>
                <p className="text-xs font-mono text-[var(--text-muted)] uppercase mt-0.5">{prefs.accent}</p>
              </div>
              <input
    type="color"
    value={prefs.accent}
    onChange={(e) => updatePrefs({ accent: e.target.value })}
    className="w-10 h-10 rounded-lg border-0 bg-transparent cursor-pointer"
  />
            </label>
          </div>

          {
    /* Surface Mode & Table Density */
  }
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2">Workspace Surface</p>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--canvas-bg)] border border-[var(--card-border)]">
                <button
    type="button"
    onClick={() => updatePrefs({ mode: "light" })}
    className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg ${prefs.mode === "light" ? "bg-[var(--card-bg)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)]"}`}
  >
                  <Sun className="w-3.5 h-3.5" /> Light
                </button>
                <button
    type="button"
    onClick={() => updatePrefs({ mode: "dark" })}
    className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg ${prefs.mode === "dark" ? "bg-[var(--card-bg)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)]"}`}
  >
                  <Moon className="w-3.5 h-3.5" /> Dark
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2">Table Density</p>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--canvas-bg)] border border-[var(--card-border)]">
                {["comfortable", "compact"].map((d) => <button
    key={d}
    type="button"
    onClick={() => updatePrefs({ density: d })}
    className={`py-2 text-xs font-semibold capitalize rounded-lg ${prefs.density === d ? "bg-[var(--card-bg)] text-[var(--text-primary)] shadow-sm" : "text-[var(--text-muted)]"}`}
  >
                    {d}
                  </button>)}
              </div>
            </div>
          </div>
        </div>

        <div className="xl:col-span-5 space-y-6">
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-6">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">College details</h3>
            <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
              The college name, code, address and contact details are created and edited in Academic Setup, under the College tab. Nothing is pre-filled.
            </p>
            <Link
              to="/setup"
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border border-[var(--card-border)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Open Academic Setup
            </Link>
          </div>
        </div>
      </div>
    </div>;
}
