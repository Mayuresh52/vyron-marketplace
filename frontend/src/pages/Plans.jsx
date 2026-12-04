import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import Field from "../components/Field";
import { formatMoney } from "../format";
import { Link } from "react-router-dom";
const EMPTY = { name: "", duration_days: "", price: "" };

export default function Plans() {
  const { session } = useAuth();
  const isOwner = session.role === "owner";
  const [plans, setPlans] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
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

  function startEdit(plan) {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      duration_days: String(plan.duration_days),
      price: plan.price,
    });
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function savePlan(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await api(editingId ? `/plans/${editingId}/` : "/plans/", {
        method: editingId ? "PATCH" : "POST",
        body: {
          name: form.name.trim(),
          duration_days: Number(form.duration_days),
          price: form.price,
        },
      });
      setNotice(editingId ? "Plan updated." : "Plan added.");
      cancelEdit();
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(plan) {
    setError("");
    setNotice("");
    try {
      await api(`/plans/${plan.id}/`, {
        method: "PATCH",
        body: { is_active: !plan.is_active },
      });
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-emerald-400">Membership plans</h1>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {notice && (
        <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">{notice}</p>
      )}

      <form onSubmit={savePlan} className="bg-slate-800/50 space-y-3 p-4">
        <h2 className="font-semibold">{editingId ? "Edit plan" : "Add a plan"}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Plan name" required value={form.name} onChange={set("name")} />
          <Field
            label="Duration (days)"
            type="number"
            min="1"
            required
            value={form.duration_days}
            onChange={set("duration_days")}
          />
          <Field
            label="Price (₹)"
            type="number"
            min="0"
            step="0.01"
            required
            value={form.price}
            onChange={set("price")}
          />
        </div>
        {!isOwner && (
          <p className="text-xs text-slate-500">
            The owner is notified when you add or change a plan.
          </p>
        )}
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Saving..." : editingId ? "Save changes" : "Add plan"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {plans === null ? (
        <div className="skeleton h-32" />
      ) : plans.length === 0 ? (
        <p className="text-slate-400">No plans yet. Add your first one above.</p>
      ) : (
        <ul className="space-y-3">
          {plans.map((plan) => (
            <li
              key={plan.id}
              className="bg-slate-800/50 flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <Link to={`/plans/${plan.id}`} className="min-w-0 flex-1 hover:text-emerald-400">
                <p className="font-semibold">{plan.name}</p>
                <p className="text-sm text-slate-400">
                  {plan.duration_days} days · {formatMoney(plan.price)}
                </p>
              </Link>
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    plan.is_active
                      ? "bg-emerald-500/20 text-emerald-400"
                      : "bg-slate-700 text-slate-400"
                  }`}
                >
                  {plan.is_active ? "On sale" : "Inactive"}
                </span>
                <button
                  onClick={() => startEdit(plan)}
                  className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800"
                >
                  Edit
                </button>
                <button
                  onClick={() => toggleActive(plan)}
                  className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800"
                >
                  {plan.is_active ? "Deactivate" : "Activate"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}