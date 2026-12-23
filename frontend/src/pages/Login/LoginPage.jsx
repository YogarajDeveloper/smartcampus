import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Users
} from "lucide-react";
import { CommonInput } from "../../components/common/FormControls";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
const loginSchema = z.object({
  email: z.string().email("Please enter a valid institutional email address"),
  password: z.string().min(4, "Password must be at least 4 characters"),
  remember: z.boolean().optional()
});
export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [verifiedNotice, setVerifiedNotice] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: location.state?.verifiedEmail || "superadmin@smartcampus.edu.in",
      password: "",
      remember: true
    }
  });

  useEffect(() => {
    if (location.state?.verifiedEmail) {
      setVerifiedNotice(`Password set for ${location.state.verifiedEmail}. You can sign in now.`);
    }
  }, [location.state]);
  const onSubmit = async (values) => {
    setServerError(null);
    const res = await login(values.email, values.password);
    if (!res.ok) {
      setServerError(res.error || "Authentication failed.");
      return;
    }
    showToast("Welcome back to SmartCampus AI", "success", "Signed in to College ERP Portal");
    navigate("/dashboard", { replace: true });
  };
  return <div className="relative min-h-screen grid lg:grid-cols-12 overflow-hidden bg-gradient-to-br from-[#eef4ff] via-[#f8faff] to-[#e6eeff] dark:from-[#060f1e] dark:via-[#0b1933] dark:to-[#0f2347]">
      {
    /* Animated Aurora Mesh & Layered Wave Background */
  }
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {
    /* Flowing soft color blobs */
  }
        <div
    className="sc-aurora-a absolute -top-28 -left-24 h-[460px] w-[460px] rounded-full blur-3xl opacity-75 dark:opacity-35"
    style={{
      background: "radial-gradient(circle, rgba(59, 130, 246, 0.42) 0%, rgba(147, 197, 253, 0.22) 55%, transparent 75%)"
    }}
  />
        <div
    className="sc-aurora-b absolute -top-24 right-[-6%] h-[500px] w-[500px] rounded-full blur-3xl opacity-75 dark:opacity-35"
    style={{
      background: "radial-gradient(circle, rgba(99, 102, 241, 0.36) 0%, rgba(165, 180, 252, 0.2) 55%, transparent 75%)"
    }}
  />
        <div
    className="sc-aurora-c absolute bottom-12 left-[28%] h-[420px] w-[420px] rounded-full blur-3xl opacity-65 dark:opacity-25"
    style={{
      background: "radial-gradient(circle, rgba(56, 189, 248, 0.34) 0%, rgba(125, 211, 252, 0.16) 55%, transparent 75%)"
    }}
  />

        {
    /* Subtle architectural dot/grid texture */
  }
        <div
    className="absolute inset-0 opacity-[0.28] dark:opacity-[0.07]"
    style={{
      backgroundImage: "radial-gradient(rgba(37, 99, 235, 0.16) 1px, transparent 1px)",
      backgroundSize: "32px 32px"
    }}
  />

        {
    /* Smooth animated layered waves along the bottom */
  }
        <div className="absolute inset-x-0 bottom-0 h-52 overflow-hidden">
          <svg
    viewBox="0 0 2880 220"
    preserveAspectRatio="none"
    className="sc-wave-slow absolute bottom-0 left-0 h-full w-[200%]"
  >
            <path
    d="M0,120 C240,180 480,60 720,120 C960,180 1200,60 1440,120 C1680,180 1920,60 2160,120 C2400,180 2640,60 2880,120 L2880,220 L0,220 Z"
    fill="rgba(147, 197, 253, 0.38)"
  />
          </svg>
          <svg
    viewBox="0 0 2880 220"
    preserveAspectRatio="none"
    className="sc-wave-mid absolute bottom-0 left-0 h-full w-[200%]"
  >
            <path
    d="M0,148 C300,92 540,196 720,148 C900,100 1140,196 1440,148 C1740,100 1980,196 2160,148 C2340,100 2580,196 2880,148 L2880,220 L0,220 Z"
    fill="rgba(96, 165, 250, 0.28)"
  />
          </svg>
          <svg
    viewBox="0 0 2880 220"
    preserveAspectRatio="none"
    className="sc-wave-fast absolute bottom-0 left-0 h-full w-[200%]"
  >
            <path
    d="M0,176 C260,140 520,208 720,176 C920,144 1180,208 1440,176 C1700,144 1960,208 2160,176 C2360,144 2620,208 2880,176 L2880,220 L0,220 Z"
    fill="rgba(79, 70, 229, 0.16)"
  />
          </svg>
        </div>
      </div>

      {
    /* Left Split: Enterprise Campus Visual */
  }
      <div className="relative z-10 hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 text-slate-900 dark:text-white">
        <div className="relative z-10 flex items-center gap-3">
          <div
    className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-600/25"
    style={{ backgroundColor: "var(--accent)" }}
  >
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-xl tracking-tight text-slate-900 dark:text-white">
              SmartCampus AI
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              College ERP Portal
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl my-auto">
          <h1 className="font-display text-4xl xl:text-[42px] font-bold leading-[1.15] tracking-tight text-slate-900 dark:text-white">
            Unified academic operations{" "}
            <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600 bg-clip-text text-transparent dark:from-blue-400 dark:to-indigo-300">
              for modern colleges.
            </span>
          </h1>
          <p className="mt-4 text-slate-600 dark:text-slate-300 text-base leading-relaxed">
            Manage users, roles, departments, students, faculty, admissions, daily attendance, and timetables from one
            institutional platform—paired with a dedicated AI assistant for rapid queries.
          </p>

          {
    /* Clean architectural KPI preview cards */
  }
          <div className="grid grid-cols-3 gap-4 mt-10">
            <div className="rounded-2xl bg-white/70 dark:bg-white/[0.06] backdrop-blur-md border border-white/80 dark:border-white/[0.1] p-4 shadow-sm">
              <Users className="w-5 h-5 text-blue-600 dark:text-blue-300 mb-2.5" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">Users & roles</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">Accounts and permissions</p>
            </div>
            <div className="rounded-2xl bg-white/70 dark:bg-white/[0.06] backdrop-blur-md border border-white/80 dark:border-white/[0.1] p-4 shadow-sm">
              <Building2 className="w-5 h-5 text-emerald-600 dark:text-emerald-300 mb-2.5" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">Academic setup</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">Departments, classes, subjects</p>
            </div>
            <div className="rounded-2xl bg-white/70 dark:bg-white/[0.06] backdrop-blur-md border border-white/80 dark:border-white/[0.1] p-4 shadow-sm">
              <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-300 mb-2.5" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">Attendance</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">Marked per period, live</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs font-medium text-slate-600 dark:text-slate-400">
          Secure Campus Portal
        </p>
      </div>

      {
    /* Right Split: Login Form */
  }
      <div className="relative z-10 lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-[var(--card-bg)]/95 backdrop-blur-xl border border-white/90 dark:border-[var(--card-border)] rounded-3xl p-7 sm:p-8 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.12)]">
          {
    /* Mobile Brand */
  }
          <div className="flex items-center gap-3 mb-7">
            <div
    className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
    style={{ backgroundColor: "var(--accent)" }}
  >
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">SmartCampus AI</h2>
              <p className="text-xs text-[var(--text-muted)]">Arts &amp; Science College Portal</p>
            </div>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">Sign in to ERP</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Enter your institutional credentials to access the administration workspace.
            </p>
          </div>

          {serverError && <div className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-medium text-rose-700 dark:text-rose-400">
              {serverError}
            </div>}

          {verifiedNotice && <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300">
              {verifiedNotice}
            </div>}

          {forgotNotice && <div className="mb-4 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-700 dark:text-blue-300">
              Password reset link instructions have been dispatched to the IT Cell administrator.
            </div>}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <CommonInput
              type="email"
              label="Institutional Email"
              required
              leftIcon={<Mail className="w-4 h-4" />}
              error={errors.email?.message}
              {...register("email")}
            />

            <CommonInput
              type={showPassword ? "text" : "password"}
              label="Password"
              required
              leftIcon={<Lock className="w-4 h-4" />}
              error={errors.password?.message}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
              {...register("password")}
            />

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
    type="checkbox"
    {...register("remember")}
    className="rounded border-[var(--card-border)] accent-[var(--accent)]"
  />
                Remember me
              </label>
              <button
    type="button"
    onClick={() => setForgotNotice(true)}
    className="text-xs font-semibold text-[var(--accent)] hover:underline"
  >
                Forgot password?
              </button>
            </div>

            <button
    type="submit"
    disabled={isSubmitting}
    className="w-full mt-2 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors cursor-pointer"
  >
              {isSubmitting ? <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in...
                </> : <>
                  Sign In to Dashboard
                  <ArrowRight className="w-4 h-4" />
                </>}
            </button>
          </form>

        </div>
      </div>
    </div>;
}
