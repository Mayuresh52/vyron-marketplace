import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { api, errorText } from "../api";
import Field from "../components/Field";
import { formatMoney } from "../format";
import RewardsInsights from "../components/RewardsInsights";
import RewardsLeaderboard from "../components/RewardsLeaderboard";

const asList = (data) => (Array.isArray(data) ? data : data?.results || []);

// The two settings cards each own some of these form keys.
const BASE_KEYS = ["is_enabled", "base"];
const PROMO_KEYS = ["promo_is_active", "promo_title", "promo_cp", "promo_start", "promo_end"];

// One-click starter coupons. They apply to every plan; Edit can narrow that.
const PRESETS = [
  { name: "500 CP → 10% off", cp_required: 500, discount_percent: "10", max_discount_amount: "500" },
  { name: "1,000 CP → 15% off", cp_required: 1000, discount_percent: "15", max_discount_amount: "1500" },
];

// ---- dates: the app shows DD-MM-YYYY, the server wants YYYY-MM-DD ----

const pad = (n) => String(n).padStart(2, "0");

// "2026-12-13" -> "13-12-2026"
function isoToDmy(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

// "13-12-2026" (or 13/12/2026, 13.12.2026) -> "2026-12-13". Returns null if it is not a real date.
function dmyToIso(text) {
  const match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 2000 || year > 2100) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null; // for example 31-02-2026
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

// "2026-12-13" -> "Sun, 13 Dec 2026"
function longDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toForm(data) {
  return {
    is_enabled: Boolean(data.is_enabled),
    base: String(data.base_cp_per_checkin),
    promo_is_active: Boolean(data.promo_is_active),
    promo_title: data.promo_title || "",
    promo_cp: data.promo_cp_per_checkin === null ? "" : String(data.promo_cp_per_checkin),
    promo_start: isoToDmy(data.promo_start_date),
    promo_end: isoToDmy(data.promo_end_date),
  };
}

const EMPTY_TIER = {
  id: null,
  name: "",
  cp_required: "",
  discount_percent: "",
  max_discount_amount: "",
  plans: [],
};

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150 ${
        checked ? "bg-emerald-500" : "bg-slate-600"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all duration-150 ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

// A typed DD-MM-YYYY box that shows the date in words, so day and month can't be mixed up.
function DateField({ label, value, onChange }) {
  const filled = value.trim() !== "";
  const iso = filled ? dmyToIso(value) : "";
  return (
    <div>
      <Field
        label={label}
        placeholder="DD-MM-YYYY"
        inputMode="numeric"
        maxLength={10}
        autoComplete="off"
        value={value}
        onChange={onChange}
      />
      {iso && <p className="mt-1 text-xs text-emerald-400">{longDate(iso)}</p>}
      {filled && iso === null && (
        <p className="mt-1 text-xs text-red-400">Type a real date, like 13-12-2026.</p>
      )}
    </div>
  );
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
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4"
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

function Message({ msg, card }) {
  if (!msg || msg.card !== card) return null;
  return (
    <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p>
  );
}

export default function Rewards() {
  const [activeTab, setActiveTab] = useState("leaderboard");
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null); // what the server has
  const [status, setStatus] = useState(null); // promo state worked out by the server
  const [tiers, setTiers] = useState(null);
  const [plans, setPlans] = useState([]);
  const [stats, setStats] = useState(null);
  const [statsKey, setStatsKey] = useState(0);
  const [msg, setMsg] = useState(null); // { card, ok, text }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [tierForm, setTierForm] = useState(null); // null = modal closed
  const [tierError, setTierError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([api("/loyalty/config/"), api("/reward-tiers/"), api("/plans/")])
      .then(([cfg, tierData, planData]) => {
        if (cancelled) return;
        const next = toForm(cfg);
        setForm(next);
        setSaved(next);
        setStatus({ activeNow: cfg.promo_active_now, cpToday: cfg.checkin_cp_today });
        setTiers(asList(tierData));
        setPlans(asList(planData));
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api("/loyalty/stats/")
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => {
        // The numbers are a bonus; the page still works without them.
      });
    return () => {
      cancelled = true;
    };
  }, [statsKey]);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const isDirty = (keys) => form !== null && keys.some((k) => form[k] !== saved[k]);

  async function saveCard(card, keys, body) {
    setBusy(card);
    setMsg(null);
    try {
      const data = await api("/loyalty/config/", { method: "PATCH", body });
      const next = toForm(data);
      setSaved(next);
      // Only refresh this card's fields, so unsaved edits in the other card stay.
      setForm((f) => {
        const merged = { ...f };
        keys.forEach((k) => {
          merged[k] = next[k];
        });
        return merged;
      });
      setStatus({ activeNow: data.promo_active_now, cpToday: data.checkin_cp_today });
      setMsg({ card, ok: true, text: "Saved." });
    } catch (err) {
      setMsg({ card, ok: false, text: errorText(err) });
    } finally {
      setBusy("");
    }
  }

  function saveBase(event) {
    event.preventDefault();
    const n = Number(form.base);
    if (form.base === "" || !Number.isInteger(n) || n < 0) {
      setMsg({ card: "base", ok: false, text: "Enter a whole number, 0 or more." });
      return;
    }
    saveCard("base", BASE_KEYS, { is_enabled: form.is_enabled, base_cp_per_checkin: n });
  }

  function savePromo(event) {
    event.preventDefault();
    const n = Number(form.promo_cp);
    if (form.promo_cp !== "" && (!Number.isInteger(n) || n < 0)) {
      setMsg({ card: "promo", ok: false, text: "Enter a whole number, 0 or more." });
      return;
    }
    const start = form.promo_start.trim() ? dmyToIso(form.promo_start) : "";
    const end = form.promo_end.trim() ? dmyToIso(form.promo_end) : "";
    if (start === null || end === null) {
      setMsg({ card: "promo", ok: false, text: "Type the dates like 13-12-2026." });
      return;
    }
    saveCard("promo", PROMO_KEYS, {
      promo_is_active: form.promo_is_active,
      promo_title: form.promo_title.trim(),
      promo_cp_per_checkin: form.promo_cp === "" ? null : n,
      promo_start_date: start || null,
      promo_end_date: end || null,
    });
  }

  // ---- coupon rules ----

  async function refreshTiers() {
    setTiers(asList(await api("/reward-tiers/")));
    setStatsKey((n) => n + 1);
  }

  function openNewTier() {
    setTierError("");
    setMsg(null);
    setTierForm(EMPTY_TIER);
  }

  function openEditTier(tier) {
    setTierError("");
    setMsg(null);
    setTierForm({
      id: tier.id,
      name: tier.name,
      cp_required: String(tier.cp_required),
      discount_percent: String(Number(tier.discount_percent)),
      max_discount_amount:
        tier.max_discount_amount === null ? "" : String(Number(tier.max_discount_amount)),
      plans: tier.applicable_plans,
    });
  }

  const setTierField = (name) => (e) => setTierForm((t) => ({ ...t, [name]: e.target.value }));

  function togglePlan(id) {
    setTierForm((t) => ({
      ...t,
      plans: t.plans.includes(id) ? t.plans.filter((p) => p !== id) : [...t.plans, id],
    }));
  }

  async function saveTier(event) {
    event.preventDefault();
    setTierError("");
    setBusy("tier");
    try {
      await api(tierForm.id ? `/reward-tiers/${tierForm.id}/` : "/reward-tiers/", {
        method: tierForm.id ? "PATCH" : "POST",
        body: {
          name: tierForm.name.trim(),
          cp_required: Number(tierForm.cp_required),
          discount_percent: tierForm.discount_percent,
          max_discount_amount: tierForm.max_discount_amount === "" ? null : tierForm.max_discount_amount,
          applicable_plans: tierForm.plans,
        },
      });
      setTierForm(null);
      setMsg({ card: "tier", ok: true, text: "Coupon saved." });
      await refreshTiers();
    } catch (err) {
      setTierError(errorText(err));
    } finally {
      setBusy("");
    }
  }

  async function addPreset(preset) {
    setBusy("tier");
    setMsg(null);
    try {
      await api("/reward-tiers/", {
        method: "POST",
        body: {
          name: preset.name,
          cp_required: preset.cp_required,
          discount_percent: preset.discount_percent,
          max_discount_amount: preset.max_discount_amount,
          applicable_plans: [],
        },
      });
      setMsg({ card: "tier", ok: true, text: `Added "${preset.name}". Click Edit to change it.` });
      await refreshTiers();
    } catch (err) {
      setMsg({ card: "tier", ok: false, text: errorText(err) });
    } finally {
      setBusy("");
    }
  }

  async function toggleTier(tier) {
    setBusy("tier");
    setMsg(null);
    try {
      await api(`/reward-tiers/${tier.id}/`, {
        method: "PATCH",
        body: { is_active: !tier.is_active },
      });
      await refreshTiers();
    } catch (err) {
      setMsg({ card: "tier", ok: false, text: errorText(err) });
    } finally {
      setBusy("");
    }
  }

  function planNames(tier) {
    if (tier.applicable_plans.length === 0) return "all plans";
    return tier.applicable_plans
      .map((id) => plans.find((p) => p.id === id)?.name || "a plan")
      .join(", ");
  }

  function tierSentence(tier) {
    const max =
      tier.max_discount_amount === null
        ? ""
        : ` (max discount ${formatMoney(tier.max_discount_amount)})`;
    return `Spend ${tier.cp_required} CP, unlock ${Number(tier.discount_percent)}% off ${planNames(tier)}${max}`;
  }

  // ---- "what your member sees" preview, from the numbers currently typed ----

  function previewText() {
    if (!form.is_enabled) return "CP Rewards are switched off, so members earn nothing.";

    let cp = Number(form.base);
    if (!Number.isFinite(cp) || cp < 0) cp = 0;
    let title = null;

    const promoCp = Number(form.promo_cp);
    const start = form.promo_start.trim() ? dmyToIso(form.promo_start) : "";
    const end = form.promo_end.trim() ? dmyToIso(form.promo_end) : "";
    const today = todayIso();
    const promoLive =
      form.promo_is_active &&
      form.promo_cp !== "" &&
      Number.isFinite(promoCp) &&
      start !== null &&
      end !== null &&
      (!start || today >= start) &&
      (!end || today <= end);
    if (promoLive) {
      cp = promoCp;
      title = form.promo_title.trim() || "Special offer";
    }

    if (cp === 0) return "A member checking in today earns no CP.";

    let text = `A member checking in today earns ${cp} CP${title ? ` (${title})` : ""}`;
    const live = (tiers || []).filter((t) => t.is_active);
    if (live.length > 0) {
      const lowest = live.reduce((a, b) => (b.cp_required < a.cp_required ? b : a));
      const visits = Math.ceil(lowest.cp_required / cp);
      text += ` \u2014 ${visits} ${visits === 1 ? "visit" : "visits"} to unlock ${Number(lowest.discount_percent)}% off`;
    }
    return text + ".";
  }

  const unusedPresets = PRESETS.filter(
    (p) =>
      !(tiers || []).some(
        (t) => t.cp_required === p.cp_required && Number(t.discount_percent) === Number(p.discount_percent)
      )
  );

  const input =
    "w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100 focus:border-emerald-400 focus:outline-none";
  const saveButton =
    "rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-40";

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (form === null) return <div className="skeleton h-64" />;

  const promoOn = status && status.activeNow;

  const sections = [
    { id: "leaderboard", label: "Leaderboard & Ranks" },
    {
      id: "earning",
      label: "Earning Rules & Boosts",
      badge: promoOn ? "Boost Live" : null,
      badgeTone: "bg-emerald-500/20 text-emerald-400",
    },
    {
      id: "coupons",
      label: "Coupon Rules",
      badge: tiers ? String(tiers.length) : null,
      badgeTone: "bg-slate-800 text-slate-300",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-emerald-400">CP Rewards</h1>
        <p className="mt-1 text-sm text-slate-400">
          Members earn CP (Check-in Points) for turning up and for paying a plan in full, then spend
          them as discount coupons when they renew.
        </p>
      </div>

      {/* Pinned Top KPI Summary */}
      <RewardsInsights stats={stats} />

      {/* Section Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-6 border-b border-slate-800">
        {sections.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMsg(null);
                setActiveTab(tab.id);
              }}
              className={`flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition-colors ${
                isActive
                  ? "border-emerald-500 text-emerald-400"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label}
              {tab.badge && (
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tab.badgeTone}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: Member Rankings & Leaderboard */}
      {activeTab === "leaderboard" && <RewardsLeaderboard />}

      {/* SECTION 2: Point Earning Rules & Festival Boosts */}
      {activeTab === "earning" && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-5">
            {/* Card 1: standard check-in CP (narrow) */}
            <form onSubmit={saveBase} className="space-y-4 rounded-2xl bg-slate-800/50 p-5 lg:col-span-2">
              <div>
                <h2 className="text-lg font-semibold">Standard check-in CP</h2>
                <p className="text-sm text-slate-400">What a member earns for each daily check-in.</p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  label="Enable CP Rewards"
                  checked={form.is_enabled}
                  onChange={(v) => setForm((f) => ({ ...f, is_enabled: v }))}
                />
                <span className="text-sm text-slate-300">Enable CP Rewards</span>
              </div>
              {!form.is_enabled && (
                <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-400">
                  CP Rewards are switched off: no CP are earned and coupons cannot be used.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                Award
                <input
                  type="number"
                  min="0"
                  max="10000"
                  step="1"
                  aria-label="CP per daily check-in"
                  value={form.base}
                  onChange={set("base")}
                  className={`${input} w-24`}
                />
                CP per daily check-in (max 1 per day)
              </div>
              <p className="text-xs text-slate-500">CP do not expire for now.</p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={busy === "base" || !isDirty(BASE_KEYS)}
                  className={saveButton}
                >
                  {busy === "base" ? "Saving..." : "Save"}
                </button>
                <Message msg={msg} card="base" />
              </div>
            </form>

            {/* Card 2: festival boost (wide) */}
            <form onSubmit={savePromo} className="space-y-4 rounded-2xl bg-slate-800/50 p-5 lg:col-span-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Festival / special offer boost</h2>
                  <p className="text-sm text-slate-400">
                    Give more CP per check-in for a while, for example during Diwali.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      promoOn ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-700 text-slate-400"
                    }`}
                  >
                    {promoOn ? `Active Now (+${status.cpToday} CP/visit)` : "Inactive"}
                  </span>
                  <Switch
                    label="Festival boost"
                    checked={form.promo_is_active}
                    onChange={(v) => setForm((f) => ({ ...f, promo_is_active: v }))}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Campaign name"
                  placeholder="e.g. Diwali Special"
                  maxLength={60}
                  value={form.promo_title}
                  onChange={set("promo_title")}
                />
                <Field
                  label="CP per check-in during the offer"
                  type="number"
                  min="0"
                  max="10000"
                  step="1"
                  placeholder="e.g. 15"
                  value={form.promo_cp}
                  onChange={set("promo_cp")}
                />
                <DateField label="From (optional)" value={form.promo_start} onChange={set("promo_start")} />
                <DateField
                  label="Until, inclusive (optional)"
                  value={form.promo_end}
                  onChange={set("promo_end")}
                />
              </div>
              <p className="text-xs text-slate-500">
                With no dates the boost stays on until you switch it off. With dates it turns itself off
                after the last day. Instead of the standard {saved.base} CP, members get the boost CP.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={busy === "promo" || !isDirty(PROMO_KEYS)}
                  className={saveButton}
                >
                  {busy === "promo" ? "Saving..." : "Save"}
                </button>
                <Message msg={msg} card="promo" />
              </div>
            </form>
          </div>

          {/* Live preview: uses the numbers typed above, even before saving */}
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            <span className="font-semibold">Preview:</span> {previewText()}
          </p>
        </div>
      )}

      {/* SECTION 3: Coupon Rules */}
      {activeTab === "coupons" && (
        <div className="space-y-4 rounded-2xl bg-slate-800/50 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-lg bg-emerald-500/20 px-3 py-1.5 font-medium text-emerald-400">
                  Renewal coupons
                </span>
                <button
                  type="button"
                  disabled
                  title="Spend CP on supplements and merchandise. Coming later."
                  className="flex cursor-not-allowed items-center gap-2 rounded-lg px-3 py-1.5 text-slate-500"
                >
                  Store vouchers
                  <span className="rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-400">
                    Coming soon
                  </span>
                </button>
              </div>
              <p className="text-sm text-slate-400">
                When a member has enough CP, the receptionist can apply a coupon at renewal.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewTier}
              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400"
            >
              <Plus size={16} />
              New coupon
            </button>
          </div>

          {unusedPresets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Quick start:</span>
              {unusedPresets.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => addPreset(preset)}
                  disabled={busy === "tier" || tiers === null}
                  className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-200 hover:border-emerald-500 hover:text-emerald-400 disabled:opacity-50"
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          )}

          <Message msg={msg} card="tier" />

          {tiers === null ? (
            <div className="skeleton h-24" />
          ) : tiers.length === 0 ? (
            <p className="text-sm text-slate-400">
              No coupons yet. Pick a quick start above or click New coupon.
            </p>
          ) : (
            <ul className="space-y-3">
              {tiers.map((tier) => (
                <li
                  key={tier.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 p-4 ${
                    tier.is_active ? "" : "opacity-60"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-100">
                      {tier.name}
                      {!tier.is_active && (
                        <span className="ml-2 rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-400">
                          Inactive
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-slate-400">{tierSentence(tier)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEditTier(tier)}
                      className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm hover:bg-slate-800"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTier(tier)}
                      disabled={busy === "tier"}
                      className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                    >
                      {tier.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Coupon Modal (accessible from Coupon Rules tab) */}
      {tierForm && (
        <Modal title={tierForm.id ? "Edit coupon" : "New coupon"} onClose={() => setTierForm(null)}>
          <form onSubmit={saveTier} className="space-y-4">
            {tierError && <p className="text-sm text-red-400">{tierError}</p>}
            <Field
              label="Coupon name"
              required
              placeholder="e.g. Silver reward"
              maxLength={100}
              value={tierForm.name}
              onChange={setTierField("name")}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="CP needed"
                type="number"
                min="1"
                step="1"
                required
                placeholder="e.g. 500"
                value={tierForm.cp_required}
                onChange={setTierField("cp_required")}
              />
              <Field
                label="Discount (%)"
                type="number"
                min="0.01"
                max="100"
                step="0.01"
                required
                placeholder="e.g. 10"
                value={tierForm.discount_percent}
                onChange={setTierField("discount_percent")}
              />
            </div>
            <Field
              label="Max discount in ₹ (optional)"
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 500"
              value={tierForm.max_discount_amount}
              onChange={setTierField("max_discount_amount")}
            />

            <div className="space-y-2">
              <p className="text-sm text-slate-400">Works on</p>
              {plans.length === 0 ? (
                <p className="text-xs text-slate-500">No plans yet, so it applies to every plan.</p>
              ) : (
                <div className="space-y-1.5 rounded-lg border border-slate-700 p-3">
                  {plans.map((plan) => (
                    <label key={plan.id} className="flex items-center gap-2 text-sm text-slate-300">
                      <input
                        type="checkbox"
                        checked={tierForm.plans.includes(plan.id)}
                        onChange={() => togglePlan(plan.id)}
                      />
                      {plan.name}
                      {!plan.is_active && <span className="text-xs text-slate-500">(deactivated)</span>}
                    </label>
                  ))}
                </div>
              )}
              <p className="text-xs text-slate-500">Tick none to allow this coupon on every plan.</p>
            </div>

            <div className="flex gap-3 pt-1">
              <button type="submit" disabled={busy === "tier"} className={saveButton}>
                {busy === "tier" ? "Saving..." : tierForm.id ? "Save changes" : "Add coupon"}
              </button>
              <button
                type="button"
                onClick={() => setTierForm(null)}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}