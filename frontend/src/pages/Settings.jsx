import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import Field from "../components/Field";

export default function Settings() {
  const { setGymName } = useAuth();
  const [form, setForm] = useState(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api("/gym/")
      .then((data) => {
        if (cancelled) return;
        setCode(data.code || "");
        setForm({
          name: data.name || "",
          address: data.address || "",
          city: data.city || "",
          state: data.state || "",
          contact_phone: data.contact_phone || "",
          gst_number: data.gst_number || "",
          gst_rate: String(Number(data.gst_rate || 0)),
          timings: data.timings || "",
        });
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  async function save(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await api("/gym/", {
        method: "PATCH",
        body: {
          name: form.name.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          contact_phone: form.contact_phone.trim(),
          gst_number: form.gst_number.trim().toUpperCase(),
          gst_rate: form.gst_rate === "" ? "0" : form.gst_rate,
          timings: form.timings.trim(),
        },
      });
      setGymName(data.name);
      setForm({
        name: data.name || "",
        address: data.address || "",
        city: data.city || "",
        state: data.state || "",
        contact_phone: data.contact_phone || "",
        gst_number: data.gst_number || "",
        timings: data.timings || "",
      });
      setNotice("Settings saved.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-emerald-400">Gym settings</h1>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {notice && (
        <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">{notice}</p>
      )}

      {form === null ? (
        !error && <div className="skeleton h-64" />
      ) : (
        <form onSubmit={save} className="bg-slate-800/50 space-y-4 p-4">
          <p className="text-sm text-slate-400">
            These details appear on your receipts. Gym code: <b>{code}</b>
          </p>

          <Field label="Gym name" required value={form.name} onChange={set("name")} />
          <Field label="Address" value={form.address} onChange={set("address")} />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="City" value={form.city} onChange={set("city")} />
            <Field label="State" value={form.state} onChange={set("state")} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Contact phone"
              value={form.contact_phone}
              onChange={set("contact_phone")}
            />
            <Field
              label="GST number (optional)"
              value={form.gst_number}
              onChange={set("gst_number")}
            />
          </div>

          <Field
            label="Opening hours (for example: Mon-Sat 5 AM to 10 PM)"
            value={form.timings}
            onChange={set("timings")}
          />

<Field
            label="GST rate in % (use 0 if you do not charge GST)"
            type="number"
            min="0"
            max="40"
            step="0.01"
            value={form.gst_rate}
            onChange={set("gst_rate")}
          />
          <p className="text-xs text-slate-500">
            When a rate is set, receipts show the taxable value and GST, treating your
            plan prices as already including GST. Ask your accountant for the correct rate.
          </p>

          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save settings"}
          </button>
        </form>
      )}
    </div>
  );
}