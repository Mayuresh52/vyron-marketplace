import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import Field from "../components/Field";
import { formatMoney } from "../format";

const EMPTY = { name: "", duration_days: "", price: "", bonus_cp: "" };
const DURATION_CHIPS = [30, 90, 180, 365];

const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const perMonth = (price, days) => Number(price) / (Number(days) / 30);

// "90 days (3 months)", "365 days (1 year)", "45 days"
function durationText(days) {
  const n = Number(days);
  if (n === 365) return "365 days (1 year)";
  if (n >= 60 && n % 30 === 0) return `${n} days (${n / 30} months)`;
  return `${n} days`;
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function Plans() {
  const { session } = useAuth();
  const isOwner = session.role === "owner";
  const [plans, setPlans] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmPlan, setConfirmPlan] = useState(null); // plan waiting for "Deactivate?"
  const [tab, setTab] = useState("active");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0); // bump to refetch the list

  useEffect(() => {
    let cancelled = false;
    api("/plans/")
      .then((data) => {
        if (!cancelled) setPlans(data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  function openNew() {
    setEditingId(null);
    setForm(EMPTY);
    setFormError("");
    setNotice("");
    setFormOpen(true);
  }

  function startEdit(plan) {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      duration_days: String(plan.duration_days),
      price: plan.price,
      bonus_cp: plan.bonus_cp ? String(plan.bonus_cp) : "",
    });
    setFormError("");
    setNotice("");
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setForm(EMPTY);
    setFormError("");
  }

  async function savePlan(event) {
    event.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      await api(editingId ? `/plans/${editingId}/` : "/plans/", {
        method: editingId ? "PATCH" : "POST",
        body: {
          name: form.name.trim(),
          duration_days: Number(form.duration_days),
          price: form.price,
          bonus_cp: form.bonus_cp === "" ? 0 : Number(form.bonus_cp),
        },
      });
      setNotice(editingId ? "Plan updated." : "Plan added.");
      closeForm();
      setReload((n) => n + 1);
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function setActive(plan, isActive) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await api(`/plans/${plan.id}/`, {
        method: "PATCH",
        body: { is_active: isActive },
      });
      setNotice(isActive ? `${plan.name} is on sale again.` : `${plan.name} was deactivated.`);
      setConfirmPlan(null);
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
      setConfirmPlan(null);
    } finally {
      setBusy(false);
    }
  }

  const sorted = plans ? [...plans].sort((a, b) => a.duration_days - b.duration_days) : [];
  const activePlans = sorted.filter((p) => p.is_active);
  const inactivePlans = sorted.filter((p) => !p.is_active);
  const shown = tab === "active" ? activePlans : inactivePlans;

  // The shortest plan on sale is the yardstick for the "Save X%" badge.
  const baseline = activePlans[0] || null;
  const baseRate = baseline ? perMonth(baseline.price, baseline.duration_days) : 0;

  function savingPercent(plan) {
    if (!baseline || plan.id === baseline.id) return 0;
    if (plan.duration_days <= baseline.duration_days || baseRate <= 0) return 0;
    const pct = Math.round((1 - perMonth(plan.price, plan.duration_days) / baseRate) * 100);
    return pct >= 1 ? pct : 0;
  }

  const previewDays = Number(form.duration_days);
  const previewPrice = Number(form.price);
  const showPreview = previewDays > 0 && previewPrice > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-emerald-400">Membership plans</h1>
          <p className="mt-1 text-sm text-slate-400">
            The plans you sell. Changing a plan never changes members who already bought it.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors duration-150 hover:bg-emerald-400"
        >
          <Plus size={16} />
          New plan
        </button>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {notice && (
        <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">{notice}</p>
      )}

      {plans === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-56" />
          ))}
        </div>
      ) : (
        <>
          <div className="flex gap-2 text-sm">
            {[
              ["active", `On sale (${activePlans.length})`],
              ["inactive", `Deactivated (${inactivePlans.length})`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`rounded-lg px-3 py-1.5 ${
                  tab === value
                    ? "bg-emerald-500/20 text-emerald-400"
                    : "text-slate-400 hover:bg-slate-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="text-slate-400">
              {tab === "active"
                ? "No plans on sale. Click New plan to add your first one."
                : "No deactivated plans."}
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((plan) => {
                const saving = savingPercent(plan);
                return (
                  <li
                    key={plan.id}
                    className={`flex flex-col rounded-2xl bg-slate-800/50 p-5 ${
                      plan.is_active ? "" : "opacity-75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link to={`/plans/${plan.id}`} className="min-w-0 hover:text-emerald-400">
                        <h3 className="truncate text-lg font-semibold">{plan.name}</h3>
                      </Link>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                          plan.is_active
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-slate-700 text-slate-400"
                        }`}
                      >
                        {plan.is_active ? "On sale" : "Inactive"}
                      </span>
                    </div>

                    <p className="mt-4 text-3xl font-bold text-slate-100">{formatMoney(plan.price)}</p>
                    <p className="text-sm text-slate-400">{durationText(plan.duration_days)}</p>

                    {plan.duration_days > 35 && (
                      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-300">
                        {rupees(perMonth(plan.price, plan.duration_days))} / month
                        {saving > 0 && (
                          <span
                            title={`Compared with ${baseline.name}`}
                            className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-400"
                          >
                            Save {saving}%
                          </span>
                        )}
                      </p>
                    )}

                    {plan.bonus_cp > 0 && (
                      <p className="mt-3">
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-400">
                          +{plan.bonus_cp} CP on full payment
                        </span>
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                      <button
                        type="button"
                        onClick={() => startEdit(plan)}
                        className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm hover:bg-slate-800"
                      >
                        Edit
                      </button>
                      {plan.is_active ? (
                        <button
                          type="button"
                          onClick={() => setConfirmPlan(plan)}
                          className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 hover:text-red-400"
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActive(plan, true)}
                          disabled={busy}
                          className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm hover:bg-slate-800 disabled:opacity-50"
                        >
                          Activate
                        </button>
                      )}
                      <Link
                        to={`/plans/${plan.id}`}
                        className="ml-auto text-sm text-slate-400 hover:text-emerald-400"
                      >
                        Details
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {formOpen && (
        <Modal title={editingId ? "Edit plan" : "New plan"} onClose={closeForm}>
          <form onSubmit={savePlan} className="space-y-4">
            {formError && <p className="text-sm text-red-400">{formError}</p>}
            <Field
              label="Plan name"
              required
              placeholder="e.g. Quarterly Transformation"
              value={form.name}
              onChange={set("name")}
            />
            <div className="space-y-2">
              <Field
                label="Duration (days)"
                type="number"
                min="1"
                step="1"
                required
                placeholder="e.g. 90"
                value={form.duration_days}
                onChange={set("duration_days")}
              />
              <div className="flex flex-wrap gap-2">
                {DURATION_CHIPS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setForm({ ...form, duration_days: String(days) })}
                    className={`rounded-full border px-3 py-1 text-xs ${
                      String(days) === String(form.duration_days)
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                        : "border-slate-600 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>
            <Field
              label="Price (₹)"
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="e.g. 5000"
              value={form.price}
              onChange={set("price")}
            />
            {showPreview && (
              <p className="text-sm text-slate-400">
                That is about {rupees(perMonth(previewPrice, previewDays))} per month.
              </p>
            )}
            <div className="space-y-1">
              <Field
                label="Bonus CP on full payment (optional)"
                type="number"
                min="0"
                max="100000"
                step="1"
                placeholder="e.g. 200"
                value={form.bonus_cp}
                onChange={set("bonus_cp")}
              />
              <p className="text-xs text-slate-500">
                The member gets these CP once the plan is paid in full. Leave empty for no bonus.
                Changing it never affects plans already sold.
              </p>
            </div>
            {!isOwner && (
              <p className="text-xs text-slate-500">
                The owner is notified when you add or change a plan.
              </p>
            )}
            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
              >
                {busy ? "Saving..." : editingId ? "Save changes" : "Add plan"}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {confirmPlan && (
        <Modal title={`Deactivate ${confirmPlan.name}?`} onClose={() => setConfirmPlan(null)}>
          <div className="space-y-4">
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
              <li>Members who already have this plan keep it until it ends.</li>
              <li>It will no longer be offered when you add a member or renew a plan.</li>
              <li>You can activate it again at any time.</li>
            </ul>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setActive(confirmPlan, false)}
                disabled={busy}
                className="rounded-lg bg-red-500 px-4 py-2 font-semibold text-white hover:bg-red-400 disabled:opacity-50"
              >
                {busy ? "Working..." : "Deactivate"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmPlan(null)}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}