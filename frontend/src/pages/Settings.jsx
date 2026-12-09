import { useEffect, useRef, useState } from "react";
import { Check, Copy, ImagePlus, Trash2 } from "lucide-react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import Field from "../components/Field";
import { formatMoney } from "../format";
import AutoWhatsappCard from "../components/AutoWhatsappCard";
import WhatsappLogCard from "../components/WhatsappLogCard";
import DevicesPanel from "../components/DevicesPanel";

const STATES = [
  ["01", "Jammu and Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"], ["04", "Chandigarh"],
  ["05", "Uttarakhand"], ["06", "Haryana"], ["07", "Delhi"], ["08", "Rajasthan"],
  ["09", "Uttar Pradesh"], ["10", "Bihar"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"],
  ["13", "Nagaland"], ["14", "Manipur"], ["15", "Mizoram"], ["16", "Tripura"],
  ["17", "Meghalaya"], ["18", "Assam"], ["19", "West Bengal"], ["20", "Jharkhand"],
  ["21", "Odisha"], ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["24", "Gujarat"],
  ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["27", "Maharashtra"], ["29", "Karnataka"],
  ["30", "Goa"], ["31", "Lakshadweep"], ["32", "Kerala"], ["33", "Tamil Nadu"],
  ["34", "Puducherry"], ["35", "Andaman and Nicobar Islands"], ["36", "Telangana"],
  ["37", "Andhra Pradesh"], ["38", "Ladakh"],
];
const NAME_BY_CODE = Object.fromEntries(STATES);
const CODE_BY_NAME = Object.fromEntries(STATES.map(([c, n]) => [n.toLowerCase(), c]));
const GST_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
const RATE_CHIPS = [["0", "0% (Exempt)"], ["5", "5%"], ["18", "18%"]];

const TABS = ["General & Branding", "Billing & GST", "WhatsApp Templates", "Check-in Rules", "Roles & Access", "Devices"];

const DEFAULT_WA = {
  dues: "Hi {member_name}, a balance of {amount_due} is pending at {gym_name}. Please clear it at the front desk. Thank you!",
  expired: "Hi {member_name}, your {plan_name} membership at {gym_name} ended on {expiry_date}. Renew now and get back on track!",
  expiring: "Hi {member_name}, your {plan_name} membership at {gym_name} ends on {expiry_date}. Renew soon so you do not miss a day!",
  greeting: "Hi {member_name}, this is {gym_name}. Hope your training is going well!",
};
const WA_LABELS = {
  dues: "Pending dues reminder",
  expired: "Plan expired reminder",
  expiring: "Plan expiring soon reminder",
  greeting: "General greeting",
};
const PLACEHOLDERS = ["member_name", "gym_name", "plan_name", "expiry_date", "amount_due"];
const SAMPLE = {
  member_name: "Rahul Patil",
  gym_name: "",
  plan_name: "Monthly",
  expiry_date: "30-12-2026",
  amount_due: "₹1,000.00",
};

const ENFORCED = new Set([
  "check_in", "add_members", "manage_plans", "view_payments",
  "collect_payments", "void_payments", "view_revenue", "build_workouts",
]);
const ROLE_INFO = [
  ["receptionist", "Receptionist", "Front desk"],
  ["trainer", "Trainer", "Floor and workouts"],
];

function buildAccess(data) {
  const catalog = data.permission_catalog;
  const saved = data.role_permissions || {};
  const out = {};
  ["receptionist", "trainer"].forEach((role) => {
    out[role] = {};
    catalog.permissions.forEach((p) => {
      const overrides = saved[role] || {};
      out[role][p.key] =
        p.key in overrides ? Boolean(overrides[p.key]) : catalog.defaults[role].includes(p.key);
    });
  });
  return out;
}

function Toggle({ on, disabled, onClick, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        on ? "bg-emerald-500" : "bg-slate-700"
      } ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
          on ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

function AccessPanel({ form, setForm }) {
  const [pending, setPending] = useState(null);
  const catalog = form.catalog;
  const groups = [...new Set(catalog.permissions.map((p) => p.group))];

  function setSwitch(role, key, value) {
    setForm((f) => ({
      ...f,
      access: { ...f.access, [role]: { ...f.access[role], [key]: value } },
    }));
  }

  function flip(role, perm) {
    const next = !form.access[role][perm.key];
    if (next && perm.risky) setPending({ role, key: perm.key });
    else setSwitch(role, perm.key, next);
  }

  function resetRole(role) {
    setPending(null);
    setForm((f) => ({
      ...f,
      access: {
        ...f.access,
        [role]: Object.fromEntries(
          catalog.permissions.map((p) => [p.key, catalog.defaults[role].includes(p.key)])
        ),
      },
    }));
  }

  const differs = (role) =>
    catalog.permissions.some((p) => form.access[role][p.key] !== catalog.defaults[role].includes(p.key));

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-400">
        Choose what each role can do. The Owner always has full access. Press Save settings to apply.
        The server enforces your choices straight away; staff who are already logged in may need to
        refresh the page to see their new menu.
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-4">
          <div className="flex items-baseline gap-2">
            <b className="text-slate-100">Owner</b>
            <span className="text-xs text-slate-500">Full access</span>
          </div>
          <p className="mt-2 text-sm text-slate-300">
            Everything, always. This cannot be changed, so you can never lock yourself out.
          </p>
          <ul className="mt-3 space-y-1 text-sm text-slate-400">
            <li>Settings, billing details and this screen</li>
            <li>Staff, import and export</li>
            <li>Rewards and notifications</li>
          </ul>
        </div>

        {ROLE_INFO.map(([role, title, sub]) => (
          <div key={role} className="rounded-xl border border-slate-700 bg-slate-900/40 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <b className="text-slate-100">{title}</b>
                <span className="text-xs text-slate-500">{sub}</span>
              </div>
              {differs(role) && (
                <button
                  type="button"
                  onClick={() => resetRole(role)}
                  className="text-xs text-slate-400 hover:text-emerald-400"
                >
                  Reset to default
                </button>
              )}
            </div>

            {groups.map((group) => (
              <div key={group} className="mt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</p>
                {catalog.permissions
                  .filter((p) => p.group === group)
                  .map((perm) => {
                    const locked = role === "trainer" && (catalog.trainer_locked || []).includes(perm.key);
                    const on = !locked && form.access[role][perm.key];
                    const enforced = ENFORCED.has(perm.key) && !locked;
                    const asking = pending && pending.role === role && pending.key === perm.key;
                    return (
                      <div key={perm.key} className="py-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm text-slate-200">{perm.label}</p>
                            {perm.risky && <p className="text-xs text-amber-400">Sensitive</p>}
                            {locked ? (
                              <p className="text-xs text-slate-500">Not available for trainers.</p>
                            ) : (
                              !enforced && (
                                <p className="text-xs text-slate-500">Not active yet. Coming in the next update.</p>
                              )
                            )}
                          </div>
                          <Toggle
                            on={on}
                            disabled={!enforced}
                            label={`${title}: ${perm.label}`}
                            onClick={() => flip(role, perm)}
                          />
                        </div>
                        {asking && (
                          <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                            This is a sensitive permission. Allow {title.toLowerCase()}s to: {perm.label.toLowerCase()}?
                            <div className="mt-2 flex gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setSwitch(role, perm.key, true);
                                  setPending(null);
                                }}
                                className="rounded-md bg-amber-500 px-2.5 py-1 font-semibold text-slate-900"
                              >
                                Yes, allow
                              </button>
                              <button type="button" onClick={() => setPending(null)} className="text-slate-300">
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            ))}

            {role === "trainer" && (
              <p className="mt-3 rounded-lg bg-slate-900/60 p-2 text-xs text-slate-400">
                Trainers always see only the members assigned to them. This cannot be changed.
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function toForm(data) {
  return {
    name: data.name || "",
    address: data.address || "",
    city: data.city || "",
    state: data.state || "",
    contact_phone: data.contact_phone || "",
    gst_number: data.gst_number || "",
    gst_rate: String(Number(data.gst_rate || 0)),
    timings: data.timings || "",
    wa: { ...DEFAULT_WA, ...(data.wa_templates || {}) },
    expiring_days: String(data.expiring_days ?? 7),
    grace_days: String(data.grace_days ?? 0),
    block_on_dues: Boolean(data.block_on_dues),
    auto_wa_enabled: Boolean(data.auto_wa_enabled),
    auto_wa_expired: Boolean(data.auto_wa_expired),
    auto_wa_test_mode: data.auto_wa_test_mode !== false,    
    card_checkin_enabled: Boolean(data.card_checkin_enabled),
    access: buildAccess(data),
    catalog: data.permission_catalog,
  };
}

function initials(name) {
  return (name || "?").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm ${
        active
          ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
          : "border-slate-700 text-slate-300 hover:bg-slate-800"
      }`}
    >
      {children}
    </button>
  );
}

function fill(text, values) {
  return text.replace(/\{(\w+)\}/g, (m, k) => (values[k] !== undefined ? values[k] : m));
}

function ReceiptPreview({ form, logo }) {
  const rate = Number(form.gst_rate) || 0;
  const amount = 1500;
  const taxable = Math.round(((amount * 100) / (100 + rate)) * 100) / 100;
  const gst = Math.round((amount - taxable) * 100) / 100;
  const half = Math.round((gst / 2) * 100) / 100;
  const place = [form.address, form.city, form.state].filter(Boolean).join(", ");
  const today = new Date().toLocaleDateString("en-GB").replaceAll("/", "-");

  return (
    <div className="rounded-2xl bg-white p-5 text-[#0f172a] shadow-xl">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-[#94a3b8]">
        Receipt preview
      </p>
      <div className="flex items-start gap-3 border-b border-[#e2e8f0] pb-3">
        {logo ? (
          <img src={logo} alt="" className="h-12 w-12 rounded-lg object-cover" />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#d1fae5] text-sm font-bold text-[#047857]">
            {initials(form.name)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-base font-bold">{form.name || "Your gym name"}</p>
          {place && <p className="text-xs text-[#475569]">{place}</p>}
          {form.contact_phone && <p className="text-xs text-[#475569]">Phone: {form.contact_phone}</p>}
          {form.gst_number && <p className="text-xs text-[#475569]">GSTIN: {form.gst_number.toUpperCase()}</p>}
        </div>
      </div>
      <div className="flex justify-between py-3 text-xs text-[#475569]">
        <span>Receipt RC-0001</span>
        <span>{today}</span>
      </div>
      <p className="text-sm font-medium">Received from Rahul Patil</p>
      <table className="mt-2 w-full text-sm">
        <tbody>
          <tr>
            <td className="py-1 text-[#475569]">Monthly plan (UPI)</td>
            <td className="py-1 text-right">{formatMoney(amount)}</td>
          </tr>
          {rate > 0 && (
            <>
              <tr>
                <td className="py-1 text-[#475569]">Taxable value</td>
                <td className="py-1 text-right">{formatMoney(taxable)}</td>
              </tr>
              <tr>
                <td className="py-1 text-[#475569]">GST ({rate}%)</td>
                <td className="py-1 text-right">{formatMoney(gst)}</td>
              </tr>
              <tr>
                <td colSpan={2} className="pb-1 text-right text-[11px] text-[#94a3b8]">
                  = CGST {formatMoney(half)} + SGST {formatMoney(gst - half)}
                </td>
              </tr>
            </>
          )}
          <tr className="border-t border-[#e2e8f0]">
            <td className="pt-2 font-bold">Amount paid</td>
            <td className="pt-2 text-right font-bold">{formatMoney(amount)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 text-[11px] text-[#94a3b8]">
        Sample amounts. {rate > 0 ? "Prices are treated as GST-inclusive." : "No GST is added while the rate is 0."}
      </p>
    </div>
  );
}

export default function Settings() {
  const { session, setGymName, setGymLogo } = useAuth();
  const logo = session.gym ? session.gym.logo_url : "";
  const fileRef = useRef(null);

  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null); // JSON of the last saved form
  const [code, setCode] = useState("");
  const [tab, setTab] = useState(0);
  const [customRate, setCustomRate] = useState(false);
  const [copied, setCopied] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [waLog, setWaLog] = useState(null);
  useEffect(() => {
    let cancelled = false;
    api("/gym/")
      .then((data) => {
        if (cancelled) return;
        const next = toForm(data);
        setCode(data.code || "");
        setWaLog(data.wa_log || null);        
        setForm(next);
        setSaved(JSON.stringify(next));
        setCustomRate(!RATE_CHIPS.some(([v]) => v === next.gst_rate));
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const dirty = form !== null && JSON.stringify(form) !== saved;

  async function save(event) {
    event.preventDefault();
    if (!dirty) return;
    setError("");
    setNotice("");
    setBusy(true);
    const wa = {};
    Object.keys(DEFAULT_WA).forEach((k) => {
      if (form.wa[k].trim() && form.wa[k].trim() !== DEFAULT_WA[k]) wa[k] = form.wa[k].trim();
    });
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
          wa_templates: wa,
          expiring_days: Number(form.expiring_days) || 7,
          grace_days: Number(form.grace_days) || 0,
          block_on_dues: form.block_on_dues,
          auto_wa_enabled: form.auto_wa_enabled,
          auto_wa_expired: form.auto_wa_expired,
          auto_wa_test_mode: form.auto_wa_test_mode,          
          card_checkin_enabled: form.card_checkin_enabled,
          role_permissions: form.access,
        },
      });
      setGymName(data.name);
      const next = toForm(data);
      setForm(next);
      setSaved(JSON.stringify(next));
      setNotice("Settings saved.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function uploadLogo(e) {
    const chosen = e.target.files[0];
    e.target.value = "";
    if (!chosen) return;
    setLogoBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("logo", chosen);
      const data = await api("/gym/logo/", { method: "POST", body });
      setGymLogo(data.logo_url);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLogoBusy(false);
    }
  }

  async function removeLogo() {
    setLogoBusy(true);
    setError("");
    try {
      const data = await api("/gym/logo/", { method: "DELETE" });
      setGymLogo(data.logo_url);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLogoBusy(false);
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const t = document.createElement("textarea");
      t.value = code;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  // ---- GSTIN checks ----
  const gstin = form ? form.gst_number.trim().toUpperCase() : "";
  const gstStateName = NAME_BY_CODE[gstin.slice(0, 2)];
  const chosenCode = form ? CODE_BY_NAME[form.state.trim().toLowerCase()] : undefined;
  let gstMsg = null;
  if (gstin) {
    if (gstin.length < 15) gstMsg = { tone: "text-slate-400", text: `${gstin.length}/15 characters` };
    else if (!GST_RE.test(gstin)) gstMsg = { tone: "text-red-400", text: "This does not look like a valid GSTIN format." };
    else if (!gstStateName) gstMsg = { tone: "text-red-400", text: `State code ${gstin.slice(0, 2)} is not a known state.` };
    else if (chosenCode === gstin.slice(0, 2))
      gstMsg = { tone: "text-emerald-400", text: `Valid format · ${gstin.slice(0, 2)} = ${gstStateName}, matches your state.` };
    else gstMsg = { tone: "text-amber-400", text: `GSTIN is registered in ${gstStateName}, but your state is "${form.state || "empty"}".`, fix: gstStateName };
  }

  const showPreview = tab < 2;
  const waSample = { ...SAMPLE, gym_name: form?.name || "Your Gym" };
  const textarea =
    "w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-emerald-400">Gym settings</h1>
        {code && (
          <button
            type="button"
            onClick={copyCode}
            title="Copy gym code"
            className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-sm hover:border-emerald-500"
          >
            <span className="text-slate-400">Gym code</span>
            <b className="font-mono text-slate-100">{code}</b>
            {copied ? (
              <span className="flex items-center gap-1 text-emerald-400"><Check size={14} /> Copied!</span>
            ) : (
              <Copy size={14} className="text-slate-400" />
            )}
          </button>
        )}
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {notice && <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">{notice}</p>}

      {form === null ? (
        !error && <div className="skeleton h-64" />
      ) : (
        <form onSubmit={save} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {TABS.map((label, i) => (
              <Chip key={label} active={tab === i} onClick={() => setTab(i)}>{label}</Chip>
            ))}
          </div>

          <div className={`grid gap-6 ${showPreview ? "lg:grid-cols-5" : ""}`}>
            <div className={`space-y-5 bg-slate-800/50 p-5 ${showPreview ? "lg:col-span-3" : ""}`}>
              {tab === 0 && (
                <>
                  <p className="text-sm text-slate-400">These details appear on your receipts.</p>
                  <div className="flex items-end gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-900">
                      {logo ? (
                        <img src={logo} alt="Gym logo" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-sm font-bold text-emerald-400">{initials(form.name)}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Field label="Gym name" required value={form.name} onChange={set("name")} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={logoBusy}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-600 px-3 py-1.5 text-sm hover:bg-slate-800 disabled:opacity-50"
                    >
                      <ImagePlus size={15} /> {logoBusy ? "Please wait..." : logo ? "Change Logo" : "Upload Logo"}
                    </button>
                    {logo && (
                      <button
                        type="button"
                        onClick={removeLogo}
                        disabled={logoBusy}
                        className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-red-400"
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                    <span className="text-xs text-slate-500">PNG, JPG or WebP, up to 1 MB. Logo changes save instantly.</span>
                    <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadLogo} className="hidden" />
                  </div>

                  <Field label="Address" value={form.address} onChange={set("address")} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="City" value={form.city} onChange={set("city")} />
                    <div>
                      <Field label="State" value={form.state} onChange={set("state")} list="state-list" autoComplete="off" />
                      <datalist id="state-list">
                        {STATES.map(([, n]) => <option key={n} value={n} />)}
                      </datalist>
                      {form.state && chosenCode === undefined && (
                        <p className="mt-1 text-xs text-amber-400">Pick a state from the list so GST checks can work.</p>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Contact phone" value={form.contact_phone} onChange={set("contact_phone")} />
                    <Field label="Opening hours (e.g. Mon-Sat 5 AM to 10 PM)" value={form.timings} onChange={set("timings")} />
                  </div>
                </>
              )}

              {tab === 1 && (
                <>
                  <div>
                    <Field label="GST number (optional)" value={form.gst_number} onChange={(e) => setForm((f) => ({ ...f, gst_number: e.target.value.toUpperCase() }))} maxLength={15} />
                    {gstMsg && (
                      <p className={`mt-1 text-xs ${gstMsg.tone}`}>
                        {gstMsg.text}
                        {gstMsg.fix && (
                          <button type="button" onClick={() => setForm((f) => ({ ...f, state: gstMsg.fix }))} className="ml-2 underline">
                            Set state to {gstMsg.fix}
                          </button>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm text-slate-400">GST rate</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {RATE_CHIPS.map(([v, label]) => (
                        <Chip key={v} active={!customRate && form.gst_rate === v} onClick={() => { setCustomRate(false); setForm((f) => ({ ...f, gst_rate: v })); }}>
                          {label}
                        </Chip>
                      ))}
                      <Chip active={customRate} onClick={() => setCustomRate(true)}>Custom</Chip>
                      {customRate && (
                        <input
                          type="number" min="0" max="40" step="0.01"
                          value={form.gst_rate}
                          onChange={set("gst_rate")}
                          className="w-24 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none"
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      18% is the usual rate for gym and fitness services. When a rate is set, receipts show the taxable
                      value and GST, treating your plan prices as already including GST. Ask your accountant to confirm.
                    </p>
                  </div>

                  <p className="rounded-lg bg-slate-900/60 p-3 text-xs text-slate-400">
                    A member pays at your gym, in your state, so tax splits into <b>CGST + SGST</b> (half each).
                    IGST applies only to supplies across states, which a walk-in gym membership is not.
                  </p>
                </>
              )}

              {tab === 2 && (
                <>
                  <p className="text-sm text-slate-400">
                    Messages for the WhatsApp buttons. Click a placeholder to add it. Saved now; the buttons on Members and
                    Payments will start using your wording in the next update.
                  </p>
                  {Object.keys(DEFAULT_WA).map((key) => (
                    <div key={key} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">{WA_LABELS[key]}</p>
                        {form.wa[key] !== DEFAULT_WA[key] && (
                          <button type="button" onClick={() => setForm((f) => ({ ...f, wa: { ...f.wa, [key]: DEFAULT_WA[key] } }))} className="text-xs text-slate-400 hover:text-emerald-400">
                            Reset to default
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={3} maxLength={500} className={textarea}
                        value={form.wa[key]}
                        onChange={(e) => setForm((f) => ({ ...f, wa: { ...f.wa, [key]: e.target.value } }))}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {PLACEHOLDERS.map((p) => (
                          <button key={p} type="button" onClick={() => setForm((f) => ({ ...f, wa: { ...f.wa, [key]: `${f.wa[key]} {${p}}`.trim() } }))} className="rounded-md bg-slate-700/70 px-2 py-0.5 font-mono text-xs text-slate-300 hover:bg-slate-700">
                            {`{${p}}`}
                          </button>
                        ))}
                      </div>
                      <p className="rounded-lg bg-slate-900/60 p-2 text-xs text-slate-400">{fill(form.wa[key], waSample)}</p>
                    </div>
                  ))}
                </>
              )}
              {tab === 2 && <AutoWhatsappCard form={form} setForm={setForm} />}
              {tab === 2 && <WhatsappLogCard log={waLog} />}
              {tab === 4 && form.catalog && <AccessPanel form={form} setForm={setForm} />}
              {tab === 5 && <DevicesPanel form={form} setForm={setForm} />}

              {tab === 3 && (
                <>
                  <p className="text-sm text-slate-400">
The grace period is used by check-in now. The other rules start working in a later update.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={"“Expiring soon” means ends within (days)"} type="number" min="1" max="30" value={form.expiring_days} onChange={set("expiring_days")} />
                    <Field label="Grace period after expiry (days)" type="number" min="0" max="30" value={form.grace_days} onChange={set("grace_days")} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-slate-400">When a member with pending dues checks in</p>
                    <div className="flex flex-wrap gap-2">
                      <Chip active={!form.block_on_dues} onClick={() => setForm((f) => ({ ...f, block_on_dues: false }))}>Allow, show a warning</Chip>
                      <Chip active={form.block_on_dues} onClick={() => setForm((f) => ({ ...f, block_on_dues: true }))}>Block until dues are paid</Chip>
                    </div>
                  </div>
                </>
              )}
            </div>

            {showPreview && (
              <div className="lg:col-span-2">
                <div className="lg:sticky lg:top-24">
                  <ReceiptPreview form={form} logo={logo} />
                </div>
              </div>
            )}
          </div>

          <div className="sticky bottom-20 z-20 flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3 backdrop-blur md:bottom-4">
            <span className={`flex items-center gap-2 text-sm ${dirty ? "text-amber-400" : "text-slate-500"}`}>
              <span className={`h-2 w-2 rounded-full ${dirty ? "bg-amber-400" : "bg-slate-600"}`} />
              {dirty ? "Unsaved changes" : "All changes saved"}
            </span>
            <div className="flex items-center gap-3">
              {dirty && (
                <button type="button" onClick={() => setForm(JSON.parse(saved))} className="text-sm text-slate-400 hover:text-slate-200">
                  Discard
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !dirty}
                className="whitespace-nowrap rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-40"
              >
                {busy ? "Saving..." : "Save settings"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
