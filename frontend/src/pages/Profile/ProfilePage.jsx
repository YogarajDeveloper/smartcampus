import { useState } from "react";
import { Building2, Mail, Phone, Save, ShieldCheck } from "lucide-react";
import { CommonInput } from "../../components/common/FormControls";
import { PageHeader } from "../../components/common/StatCard";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [department, setDepartment] = useState(user?.department || "");
  const handleSave = (e) => {
    e.preventDefault();
    const safeName = name?.trim?.() ?? "";
    const parts = safeName.split(/\s+/).filter(Boolean);
    const initials = parts.length >= 2
      ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase()
      : (safeName.slice(0, 2).toUpperCase() || "AD");
    updateProfile?.({ name: safeName || name, email, phone, department, initials });
    showToast("Profile Updated", "success", "Your administrator profile has been saved.");
  };
  return <div className="space-y-6 max-w-4xl">
      <PageHeader
    title="Administrator Profile"
    description="Manage your personal account identity, institutional contact details, and access summary."
  />

      <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div
    className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white shrink-0"
    style={{ backgroundColor: "var(--accent)" }}
  >
          {user?.initials || "?"}
        </div>
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">{user?.name}</h2>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">{user?.role} · {user?.department}</p>
          <div className="flex flex-wrap gap-4 mt-2.5 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[var(--accent)]" /> {user?.email}</span>
            <span className="inline-flex items-center gap-1.5 tabular-nums"><Phone className="w-3.5 h-3.5 text-[var(--accent)]" /> {user?.phone}</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Verified Staff Account</span>
          </div>
        </div>
      </div>

      <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-6">
        <h3 className="text-base font-bold text-[var(--text-primary)] mb-4">Edit Account Information</h3>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CommonInput
              label="Full Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <CommonInput
              type="email"
              label="Email Address"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <CommonInput
              label="Contact Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <CommonInput
              label="Department / Office"
              leftIcon={<Building2 className="w-4 h-4" />}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
          </div>

          <div className="pt-3 flex justify-end">
            <button
    type="submit"
    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)]"
  >
              <Save className="w-4 h-4" />
              Save Profile Changes
            </button>
          </div>
        </form>
      </div>
    </div>;
}
