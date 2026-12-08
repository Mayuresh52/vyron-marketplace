import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  Banknote,
  CalendarDays,
  Download,
  FileText,
  MessageCircle,
  Plus,
  Users,
  Wallet,
} from "lucide-react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import { formatDate, formatMoney } from "../format";
import { whatsappLink } from "../whatsapp";
import { receiptWhatsappLink } from "../receipt";
import EmailReceiptButton from "../components/EmailReceiptButton";
import PaymentFields from "../components/PaymentFields";

const METHOD_LABEL = { cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer" };
const PAGE_SIZE = 25;

const TONES = {
  emerald: "bg-emerald-500/15 text-emerald-400",
  rose: "bg-rose-500/15 text-rose-400",
  blue: "bg-sky-500/15 text-sky-400",
};

const TABS = [
  { key: "dues", label: "Pending dues" },
  { key: "history", label: "Payment history" },
  { key: "voided", label: "Voided" },
];

const RANGES = [
  { key: "month", label: "This month" },
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "all", label: "All time" },
  { key: "custom", label: "Custom" },
];

function initials(name) {
  return (name || "?").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

function short(n) {
  const v = Number(n || 0);
  if (v >= 100000) return `₹${(v / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (v >= 1000) return `₹${Math.round(v / 1000)}k`;
  return `₹${Math.round(v)}`;
}

const iso = (d) => d.toLocaleDateString("en-CA");

function rangeFor(key, custom) {
  const t = new Date();
  if (key === "today") return { from: iso(t), to: iso(t) };
  if (key === "7d") {
    const s = new Date(t);
    s.setDate(s.getDate() - 6);
    return { from: iso(s), to: iso(t) };
  }
  if (key === "month") return { from: iso(new Date(t.getFullYear(), t.getMonth(), 1)), to: iso(t) };
  if (key === "custom") return custom;
  return { from: "", to: "" };
}

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Card({ icon: Icon, tone, label, value, hint }) {
  return (
    <div className="bg-slate-800/50 p-5">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon size={20} />
      </span>
      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-100">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function receiptWa(p, gymName) {
  return receiptWhatsappLink({
    phone: p.phone,
    gymName,
    memberName: p.full_name,
    number: p.receipt_number,
    amount: p.amount,
    paidOn: p.paid_on,
    planName: p.plan_name,
    token: p.receipt_token,
  });
}

function RecordPaymentModal({ preset, onClose, onSaved }) {
  const [member, setMember] = useState(preset?.member || null);
  const [due, setDue] = useState(
    preset ? { subscription: preset.subscription, amount: preset.amount, plan_name: preset.plan_name } : null,
  );
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 300);
  const [matches, setMatches] = useState([]);
  const [pay, setPay] = useState({
    amount: preset?.amount ? String(preset.amount) : "",
    method: "cash",
    reference: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (member || q.length < 2) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    api(`/members/?${new URLSearchParams({ search: q, is_active: "true" })}`)
      .then((r) => {
        if (!cancelled) setMatches(r.results.slice(0, 6));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [q, member]);

  function pick(m) {
    setMember(m);
    setMatches([]);
    setSearch("");
    setDue(null);
    api(`/reports/dues/?${new URLSearchParams({ search: m.phone, limit: "5" })}`)
      .then((r) => {
        const row = r.results.find((x) => x.member === m.id);
        if (row) {
          setDue({ subscription: row.subscription, amount: row.subscription_due, plan_name: row.plan_name });
          setPay((p) => ({ ...p, amount: String(row.subscription_due) }));
        }
      })
      .catch(() => {});
  }

  async function submit(e) {
    e.preventDefault();
    if (!member) return setError("Choose a member first.");
    setBusy(true);
    setError("");
    try {
      const created = await api("/payments/", {
        method: "POST",
        body: {
          member: member.id,
          subscription: due ? due.subscription : null,
          amount: pay.amount,
          method: pay.method,
          reference: pay.reference,
        },
      });
      const bonus = created.loyalty ? created.loyalty.bonus_credited : 0;
      onSaved(
        bonus > 0
          ? `Full payment cleared! +${bonus} CP credited to ${member.full_name}.`
          : "Payment recorded.",
      );
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="w-full max-w-2xl space-y-5 rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl"
      >
        <h2 className="text-lg font-semibold text-slate-100">Record payment</h2>

        {member ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-800 p-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold">
                {initials(member.full_name)}
              </span>
              <div>
                <p className="font-medium">{member.full_name}</p>
                <p className="text-xs text-slate-400">{member.phone}</p>
              </div>
            </div>
            {!preset && (
              <button
                type="button"
                onClick={() => {
                  setMember(null);
                  setDue(null);
                }}
                className="text-sm text-slate-400 hover:text-slate-200"
              >
                Change
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <input
              autoFocus
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member by name or phone"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            {matches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => pick(m)}
                className="flex w-full items-center justify-between rounded-lg bg-slate-800/60 px-3 py-2 text-left text-sm hover:bg-slate-800"
              >
                <span className="font-medium">{m.full_name}</span>
                <span className="text-slate-400">{m.phone}</span>
              </button>
            ))}
          </div>
        )}

        {member && (
          <p className="text-xs text-slate-400">
            {due
              ? `Linked to ${due.plan_name} · balance ${formatMoney(due.amount)}`
              : "No pending dues found. This payment will not be linked to a plan."}
          </p>
        )}

        <PaymentFields value={pay} onChange={setPay} amountRequired />

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-400 hover:text-slate-200">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !member}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save payment"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Pager({ page, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="flex items-center justify-between text-sm text-slate-400">
      <span>
        {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
      </span>
      <div className="flex gap-2">
        <button
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded-lg border border-slate-700 px-3 py-1 disabled:opacity-40"
        >
          Previous
        </button>
        <button
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          className="rounded-lg border border-slate-700 px-3 py-1 disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export default function Payments() {
  const { session, can } = useAuth();
  const isOwner = session.role === "owner";
  const gymName = session.gym ? session.gym.name : "our gym";

  const [tab, setTab] = useState("dues");
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 300);
  const [rangeKey, setRangeKey] = useState("month");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState(null);
  const [data, setData] = useState(null); // { tab, results, total }
  const [modal, setModal] = useState(null); // null or { preset? }
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setPage(1);
  }, [tab, q, rangeKey, custom.from, custom.to]);

  useEffect(() => {
    let cancelled = false;
    api("/reports/dues/?limit=1")
      .then((r) => {
        if (!cancelled) setSummary(r);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const range = rangeFor(rangeKey, custom);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), page: String(page) });
    if (q) params.set("search", q);
    let url;
    if (tab === "dues") {
      url = `/reports/dues/?${params}`;
    } else {
      if (range.from) params.set("date_from", range.from);
      if (range.to) params.set("date_to", range.to);
      params.set("voided", tab === "voided" ? "true" : "false");
      url = `/reports/recent-payments/?${params}`;
    }
    api(url)
      .then((r) => {
        if (cancelled) return;
        setData({ tab, results: r.results, total: tab === "dues" ? r.matched : r.count });
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, q, page, rangeKey, custom.from, custom.to, reload]);

  function exportUrl() {
    const params = new URLSearchParams({ export: "csv", voided: tab === "voided" ? "true" : "false" });
    if (q) params.set("search", q);
    if (range.from) params.set("date_from", range.from);
    if (range.to) params.set("date_to", range.to);
    return `/api/reports/recent-payments/?${params}`;
  }

  function saved(message) {
    setModal(null);
    setNotice(message || "");
    setReload((n) => n + 1);
  }

  if (!summary) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-36" />)}
        </div>
        <div className="skeleton h-64" />
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    );
  }

  const mm = summary.month_by_method;
  const ready = data && data.tab === tab;
  const rows = ready ? data.results : [];
  const th = "px-5 py-4 font-medium";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Payments</h1>
          <p className="mt-1 text-slate-400">Collect pending dues and see the latest payments.</p>
        </div>
        {can("collect_payments") && (
          <button
            type="button"
            onClick={() => setModal({})}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400"
          >
            <Plus size={16} /> Record payment
          </button>
        )}
      </div>

      {notice && (
        <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">{notice}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card icon={Banknote} tone="rose" label="Pending dues" value={formatMoney(summary.total_due)} hint="Plan price minus payments received" />
        <Card icon={Users} tone="blue" label="Members with dues" value={summary.count} hint="Waiting to pay the balance" />
        <Card icon={Wallet} tone="emerald" label="Collected today" value={formatMoney(summary.collected_today)} hint="Voided payments excluded" />
        <Card
          icon={CalendarDays}
          tone="emerald"
          label="Collected this month"
          value={formatMoney(summary.collected_month)}
          hint={`UPI ${short(mm.upi)} · Cash ${short(mm.cash)} · Bank ${short(mm.bank_transfer)}`}
        />
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2 text-sm">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-full border px-3 py-1.5 ${
                tab === t.key
                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                  : "border-slate-700 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {t.label}
              {t.key === "dues" ? ` (${summary.count})` : ""}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "dues" ? "Search by name or phone" : "Search by name, phone or reference"}
            className="min-w-[220px] flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          {tab !== "dues" && (
            <select
              value={rangeKey}
              onChange={(e) => setRangeKey(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100 focus:border-emerald-400 focus:outline-none"
            >
              {RANGES.map((r) => (
                <option key={r.key} value={r.key}>{r.label}</option>
              ))}
            </select>
          )}
          {tab !== "dues" && rangeKey === "custom" && (
            <>
              <input
                type="date"
                value={custom.from}
                onChange={(e) => setCustom({ ...custom, from: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100"
              />
              <input
                type="date"
                value={custom.to}
                onChange={(e) => setCustom({ ...custom, to: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100"
              />
            </>
          )}
          {isOwner && tab !== "dues" && (
            <a
              href={exportUrl()}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              <Download size={16} /> Export report
            </a>
          )}
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        {!ready ? (
          <div className="skeleton h-64" />
        ) : rows.length === 0 ? (
          <div className="bg-slate-800/50 p-5 text-slate-400">
            {tab === "dues"
              ? q ? "No pending dues match your search." : "No pending dues. Everyone has paid in full."
              : "No payments found for this filter."}
          </div>
        ) : tab === "dues" ? (
          <div className="bg-slate-800/50 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-400">
                <tr>
                  <th className={th}>Member</th>
                  <th className={th}>Phone</th>
                  <th className={th}>Plan</th>
                  <th className={th}>Price</th>
                  <th className={th}>Paid</th>
                  <th className={th}>Due</th>
                  <th className={th}>Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {rows.map((r) => {
                  const href = whatsappLink(
                    r.phone,
                    `Hi ${r.full_name}, a balance of ${formatMoney(r.due)} is pending for your ${r.plan_name} membership at ${gymName}. Please clear it at the front desk. Thank you!`,
                  );
                  return (
                    <tr key={r.member} className="transition-colors duration-150 hover:bg-slate-800">
                      <td className="px-5 py-4">
                        <Link to={`/members/${r.member}`} className="flex items-center gap-3 hover:text-emerald-400">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold">
                            {initials(r.full_name)}
                          </span>
                          <span className="font-medium">{r.full_name}</span>
                        </Link>
                      </td>
                      <td className="px-5 py-4 text-slate-300">{r.phone}</td>
                      <td className="px-5 py-4 text-slate-300">
                        {r.plan_name}
                        {r.plans > 1 && <span className="ml-1 text-xs text-slate-500">+{r.plans - 1} more</span>}
                      </td>
                      <td className="px-5 py-4 text-slate-300">{formatMoney(r.price)}</td>
                      <td className="px-5 py-4 text-slate-300">{formatMoney(r.paid)}</td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-400">
                          {formatMoney(r.due)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                preset: {
                                  member: { id: r.member, full_name: r.full_name, phone: r.phone },
                                  subscription: r.subscription,
                                  amount: r.subscription_due,
                                  plan_name: r.plan_name,
                                },
                              })
                            }
                            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors duration-150 hover:bg-emerald-400"
                          >
                            Collect
                          </button>
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Send WhatsApp reminder to ${r.full_name}`}
                              className="rounded-lg p-2 text-emerald-400 transition-colors duration-150 hover:bg-emerald-500/15"
                            >
                              <MessageCircle size={18} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bg-slate-800/50 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-400">
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Member</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Method</th>
                  <th className={th}>Plan</th>
                  <th className={th}>Reference</th>
                  <th className={th}>Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {rows.map((p) => (
                  <tr key={p.id} className="transition-colors duration-150 hover:bg-slate-800">
                    <td className="px-5 py-4 text-slate-300">{formatDate(p.paid_on)}</td>
                    <td className="px-5 py-4">
                      <Link to={`/members/${p.member}`} className="font-medium hover:text-emerald-400">
                        {p.full_name}
                      </Link>
                    </td>
                    <td className="px-5 py-4">
                      <span className={p.is_void ? "text-slate-500 line-through" : "font-semibold"}>
                        {formatMoney(p.amount)}
                      </span>
                      {p.is_void && p.void_reason && (
                        <p className="text-xs text-red-400">{p.void_reason}</p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-300">{METHOD_LABEL[p.method] || p.method}</td>
                    <td className="px-5 py-4 text-slate-300">{p.plan_name || "Not linked"}</td>
                    <td className="px-5 py-4 text-slate-400">{p.reference || "—"}</td>
                    <td className="px-5 py-4">
                      {p.receipt_token ? (
                        <div className="flex items-center gap-1">
                          <a
                            href={`/receipt/${p.receipt_token}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Open or print receipt ${p.receipt_number}`}
                            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 transition-colors duration-150 hover:bg-slate-700"
                          >
                            <FileText size={16} />
                            {p.receipt_number}
                          </a>
                          {!p.is_void && <EmailReceiptButton paymentId={p.id} name={p.full_name} label="" />}
                          {!p.is_void && receiptWa(p, gymName) && (
                            <a
                              href={receiptWa(p, gymName)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Send receipt to ${p.full_name} on WhatsApp`}
                              className="rounded-lg p-2 text-emerald-400 transition-colors duration-150 hover:bg-emerald-500/15"
                            >
                              <MessageCircle size={16} />
                            </a>
                          )}
                          {can("void_payments") && !p.is_void && (
                            <Link
                              to={`/members/${p.member}`}
                              title="Void: open the member, then void this payment"
                              className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                            >
                              <Ban size={16} />
                            </Link>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {ready && rows.length > 0 && <Pager page={page} total={data.total} onPage={setPage} />}
      </div>

      {modal && (
        <RecordPaymentModal preset={modal.preset} onClose={() => setModal(null)} onSaved={saved} />
      )}
    </div>
  );
}
