import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import Field from "../components/Field";

const blankItem = () => ({ day: 1, exercise: "", sets: 3, reps: "10", notes: "" });
const EMPTY = { name: "", goal: "", notes: "", items: [blankItem()] };
const list = (data) => (Array.isArray(data) ? data : data.results);
const input =
  "w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm";

export default function Workouts() {
  const { session } = useAuth();
  const canWrite = session.role !== "receptionist";
  const [plans, setPlans] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api("/workout-plans/")
      .then((data) => {
        if (!cancelled) setPlans(list(data));
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const setItem = (index, name) => (e) =>
    setForm({
      ...form,
      items: form.items.map((it, i) => (i === index ? { ...it, [name]: e.target.value } : it)),
    });
  const addItem = () => setForm({ ...form, items: [...form.items, blankItem()] });
  const removeItem = (index) =>
    setForm({ ...form, items: form.items.filter((_, i) => i !== index) });

  function startEdit(plan) {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      goal: plan.goal,
      notes: plan.notes,
      items: plan.items.length ? plan.items : [blankItem()],
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function save(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const items = form.items
      .filter((it) => it.exercise.trim())
      .map((it, index) => ({
        day: Number(it.day) || 1,
        order: index + 1,
        exercise: it.exercise.trim(),
        sets: Number(it.sets) || 1,
        reps: String(it.reps).trim() || "10",
        notes: (it.notes || "").trim(),
      }));
    const body = { name: form.name.trim(), goal: form.goal.trim(), notes: form.notes, items };
    try {
      await api(editingId ? `/workout-plans/${editingId}/` : "/workout-plans/", {
        method: editingId ? "PATCH" : "POST",
        body,
      });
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
    try {
      await api(`/workout-plans/${plan.id}/`, {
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
      <h1 className="text-2xl font-bold text-emerald-400">Workout plans</h1>
      {error && <p className="text-sm text-red-400">{error}</p>}

      {canWrite && (
        <form onSubmit={save} className="space-y-4 rounded-2xl bg-slate-800/50 p-4">
          <h2 className="font-semibold">{editingId ? "Edit plan" : "New plan"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Plan name" required value={form.name} onChange={set("name")} />
            <Field label="Goal (optional)" value={form.goal} onChange={set("goal")} />
          </div>
          <Field label="Notes (optional)" value={form.notes} onChange={set("notes")} />

          <div className="space-y-2">
            <p className="text-sm text-slate-400">Exercises</p>
            {form.items.map((item, index) => (
              <div key={index} className="grid grid-cols-12 gap-2">
                <input className={`${input} col-span-2`} type="number" min="1" title="Day"
                  placeholder="Day" value={item.day} onChange={setItem(index, "day")} />
                <input className={`${input} col-span-5`} placeholder="Exercise"
                  value={item.exercise} onChange={setItem(index, "exercise")} />
                <input className={`${input} col-span-2`} type="number" min="1" title="Sets"
                  placeholder="Sets" value={item.sets} onChange={setItem(index, "sets")} />
                <input className={`${input} col-span-2`} title="Reps" placeholder="Reps"
                  value={item.reps} onChange={setItem(index, "reps")} />
                <button type="button" onClick={() => removeItem(index)}
                  className="col-span-1 text-slate-400 hover:text-red-400" title="Remove">
                  ✕
                </button>
              </div>
            ))}
            <button type="button" onClick={addItem} className="text-sm text-emerald-400 hover:underline">
              + Add exercise
            </button>
          </div>

          <div className="flex gap-3">
            <button type="submit" disabled={busy}
              className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50">
              {busy ? "Saving..." : editingId ? "Save changes" : "Create plan"}
            </button>
            {editingId && (
              <button type="button" onClick={cancelEdit}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800">
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {plans === null ? (
        <p className="text-slate-400">Loading...</p>
      ) : plans.length === 0 ? (
        <p className="text-slate-400">No workout plans yet.</p>
      ) : (
        <ul className="space-y-3">
          {plans.map((plan) => (
            <li key={plan.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-800/50 p-4">
              <div>
                <p className="font-semibold">{plan.name}</p>
                <p className="text-sm text-slate-400">
                  {plan.items.length} exercises{plan.goal ? ` · ${plan.goal}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-2 py-0.5 text-xs ${
                  plan.is_active ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-700 text-slate-400"}`}>
                  {plan.is_active ? "In use" : "Archived"}
                </span>
                {canWrite && (
                  <>
                    <button onClick={() => startEdit(plan)}
                      className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800">
                      Edit
                    </button>
                    <button onClick={() => toggleActive(plan)}
                      className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800">
                      {plan.is_active ? "Archive" : "Restore"}
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}