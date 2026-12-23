import { useState } from "react";
import { Outlet } from "react-router-dom";
import { motion } from "motion/react";
import { ToastContainer } from "../common/Overlays";
import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";
import { ThemeCustomizer } from "./ThemeCustomizer";
export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  return <div
    className="h-dvh w-full flex gap-2.5 overflow-hidden"
    style={{
      background: "radial-gradient(circle at 12% 10%, rgba(255,255,255,0.04), transparent 40%), linear-gradient(180deg, #040C10 0%, var(--sidebar-bg) 100%)"
    }}
  >
      <AppSidebar
    collapsed={collapsed}
    mobileOpen={mobileOpen}
    onCloseMobile={() => setMobileOpen(false)}
  />

      {
    /* Elevated rounded workspace canvas beside the floating glass sidebar */
  }
      <div className="relative isolate flex-1 min-w-0 min-h-0 flex flex-col lg:my-2.5 lg:mr-2.5 lg:rounded-[22px] overflow-hidden bg-[var(--canvas-bg)] shadow-2xl border border-white/[0.08]">
        <AmbientGlow />
        <AppHeader
    collapsed={collapsed}
    onToggleCollapse={() => setCollapsed((c) => !c)}
    onOpenMobile={() => setMobileOpen(true)}
    onOpenTheme={() => setThemeOpen(true)}
  />
        <main className="relative flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-7">
          <div className="max-w-[1440px] mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>

      <ThemeCustomizer open={themeOpen} onClose={() => setThemeOpen(false)} />
      <ToastContainer />
    </div>;
}

/** Soft drifting aurora behind every page (same look as the AI Assistant page). Theme-aware via --accent. */
function AmbientGlow() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <motion.div
        animate={{ x: [0, 36, -18, 0], y: [0, 24, -14, 0], scale: [1, 1.08, 0.96, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-32 right-[12%] h-[420px] w-[420px] rounded-full blur-3xl opacity-25 dark:opacity-15"
        style={{ background: "radial-gradient(circle, var(--accent) 0%, transparent 72%)" }}
      />
      <motion.div
        animate={{ x: [0, -28, 22, 0], y: [0, -20, 18, 0], scale: [1, 1.06, 0.95, 1] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -bottom-36 left-[28%] h-[460px] w-[460px] rounded-full blur-3xl opacity-20 dark:opacity-15"
        style={{ background: "radial-gradient(circle, rgba(99, 102, 241, 0.65) 0%, transparent 72%)" }}
      />
    </div>
  );
}
