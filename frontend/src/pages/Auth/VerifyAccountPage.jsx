import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff, GraduationCap, Loader2, Lock, ShieldCheck, XCircle } from "lucide-react";
import { CommonInput } from "../../components/common/FormControls";
import { useToast } from "../../context/ToastContext";
import { userApi } from "../../services/userApi";

export function VerifyAccountPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const token = params.get("token") || "";

  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState(null);
  const [loadError, setLoadError] = useState("");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const validate = async () => {
      if (!token) {
        setChecking(false);
        setLoadError("Verification token is missing from the link.");
        return;
      }
      try {
        const res = await userApi.validateInvite(token);
        if (cancelled) return;
        if (!res?.valid) {
          setLoadError("This verification link is invalid or has already been used.");
        } else {
          setUser(res);
        }
      } catch (err) {
        if (!cancelled) setLoadError(err.message || "Could not validate the verification link.");
      } finally {
        if (!cancelled) setChecking(false);
      }
    };
    validate();
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    setError("");
  }, [password, confirm]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,64}$/.test(password)) { setError("Password must be 8-64 characters with an uppercase letter, a lowercase letter and a digit."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setSaving(true);
    try {
      const completed = await userApi.completeInvite(token, password);
      setDone(true);
      showToast("Account verified", "success", "Your password has been set. You can now sign in.");
      setTimeout(() => navigate("/login", { replace: true, state: { verifiedEmail: completed?.email || user?.email } }), 1200);
    } catch (err) {
      setError(err.message || "Could not verify account.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-[#eef4ff] via-[#f8faff] to-[#e6eeff] dark:from-[#060f1e] dark:via-[#0b1933] dark:to-[#0f2347]">
      <div className="w-full max-w-md bg-[var(--card-bg)]/95 backdrop-blur-xl border border-white/90 dark:border-[var(--card-border)] rounded-3xl p-7 sm:p-8 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.12)]">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: "var(--accent)" }}>
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">SmartCampus AI</h2>
            <p className="text-xs text-[var(--text-muted)]">Account verification</p>
          </div>
        </div>

        {checking ? (
          <div className="text-center py-10 text-[var(--text-muted)]">
            <Loader2 className="w-7 h-7 animate-spin mx-auto mb-3 text-[var(--accent)]" />
            <p className="text-sm">Validating your verification link...</p>
          </div>
        ) : loadError ? (
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <XCircle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Invalid or expired link</h1>
            <p className="text-sm text-[var(--text-muted)] mt-2">{loadError} Ask your administrator to resend the invitation.</p>
            <Link to="/login" className="inline-flex mt-5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)]">Go to sign in</Link>
          </div>
        ) : done ? (
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Account verified</h1>
            <p className="text-sm text-[var(--text-muted)] mt-2">Your password has been set. Redirecting you to sign in…</p>
          </div>
        ) : (
          <>
            <div className="mb-5">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold mb-3">
                <ShieldCheck className="w-3.5 h-3.5" /> Secure account setup
              </div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">Set your password</h1>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                Welcome, <span className="font-medium text-[var(--text-primary)]">{user?.name}</span>. Verify your account for <span className="font-medium text-[var(--text-primary)]">{user?.email}</span> by choosing a password.
              </p>
            </div>

            {error && <div className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-medium text-rose-700 dark:text-rose-400">{error}</div>}

            <form onSubmit={handleSubmit} className="space-y-4">
              <CommonInput
                type={showPwd ? "text" : "password"}
                label="New password"
                required
                leftIcon={<Lock className="w-4 h-4" />}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                rightElement={
                  <button type="button" onClick={() => setShowPwd((s) => !s)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1" aria-label={showPwd ? "Hide password" : "Show password"}>
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
              <CommonInput
                type={showPwd ? "text" : "password"}
                label="Confirm password"
                required
                leftIcon={<Lock className="w-4 h-4" />}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <p className="text-[11px] text-[var(--text-muted)] px-1">At least 8 characters with upper, lower case and a digit.</p>

              <button type="submit" disabled={saving} className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors">
                {saving ? <><Loader2 className="w-4 h-4 animate-spin" />Verifying...</> : "Set password & verify"}
              </button>
            </form>

            <p className="mt-5 text-xs text-center text-[var(--text-muted)]">
              Already verified? <Link to="/login" className="text-[var(--accent)] font-semibold hover:underline">Sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
