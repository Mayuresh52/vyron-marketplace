import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import Field from "../components/Field";
import { formatMoney } from "../format";

const EMPTY = { name: "", duration_days: "", price: "" };

export default function Plans() {
  const { session } = useAuth();
  const isOwner = session.role === "owner";
  const [plans, setPlans] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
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

  async function addPlan(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/plans/", {
        method: "POST",
        body: {
          name: form.name.trim(),
          duration_days: Number(form.duration_days),
          price: form.price,
        },
      });
      setForm(EMPTY);
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(plan) {
    setError("");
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

      {isOwner && (
        <form
          onSubmit={addPlan}
          className="grid gap-3 rounded-2xl bg-slate-800/50 p-4 sm:grid-cols-4 sm:items-end"
        >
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
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-500 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Adding..." : "Add plan"}
          </button>
        </form>
      )}

      {plans === null ? (
        <p className="text-slate-400">Loading...</p>
      ) : plans.length === 0 ? (
        <p className="text-slate-400">
          No plans yet.{" "}
          {isOwner ? "Add your first one above." : "Ask the owner to add one."}
        </p>
      ) : (
        <ul className="space-y-3">
          {plans.map((plan) => (
            <li
              key={plan.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-slate-800/50 p-4"
            >
              <div>
                <p className="font-semibold">{plan.name}</p>
                <p className="text-sm text-slate-400">
                  {plan.duration_days} days · {formatMoney(plan.price)}
                </p>
              </div>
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
                {isOwner && (
                  <button
                    onClick={() => toggleActive(plan)}
                    className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800"
                  >
                    {plan.is_active ? "Deactivate" : "Activate"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}