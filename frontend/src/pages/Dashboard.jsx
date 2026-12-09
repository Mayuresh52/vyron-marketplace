import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  IndianRupee,
  QrCode,
  UserX,
  CheckCircle2,
  ChevronRight,
  Hourglass,
  MessageCircle,
  RefreshCw,
  ScanLine,
  UserPlus,
  Users,
  Wallet,
  Banknote,
} from "lucide-react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import { formatCompactMoney, formatDate, formatMoney } from "../format";
import { whatsappLink } from "../whatsapp";

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const isoToDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
// Weeks start on Monday, the same as the server's weekly grouping.
const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
const show = (d, opts) => d.toLocaleDateString("en-IN", opts);

function initials(name) {
  return (name || "?").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

const TONES = {
  emerald: "bg-emerald-500/15 text-emerald-400",
  blue: "bg-sky-500/15 text-sky-400",
  amber: "bg-amber-500/15 text-amber-400",
  rose: "bg-rose-500/15 text-rose-400",
  violet: "bg-violet-500/15 text-violet-400",
};

// Soft tinted label colours: each card's label matches its icon colour.
const TONE_TEXT = {
  emerald: "text-emerald-300/90",
  blue: "text-sky-300/90",
  amber: "text-amber-300/90",
  rose: "text-rose-300/90",
  violet: "text-violet-300/90",
};

const BADGES = {
  amber: "bg-amber-500/15 text-amber-400",
  red: "bg-red-500/15 text-red-400",
  slate: "bg-slate-700 text-slate-300",
};

// "Expiring soon" = the member's newest plan ends from today up to this many days
// ahead, and nothing is queued after it. Same rule as the Members page (7 days).
// The bell on the top bar still uses 3 to 5 days, because it is a reminder trigger.
const EXPIRING_DAYS = 7;

// A round top value for the chart (4, 6, 8, 10, 20, 40, 60 ...), so gridlines fall on clean numbers.
function niceMax(value) {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : n <= 8 ? 8 : 10;
  return m * pow;
}

// Short labels for the chart's left axis ("₹12.5K").
const compactMoney = (v) =>
  `₹${new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(v)}`;

// ---------- Date ranges for the charts ----------

const RANGES = [
  { id: "7d", label: "7 days", long: "Last 7 days", group: "day" },
  { id: "30d", label: "30 days", long: "Last 30 days", group: "day" },
  { id: "3m", label: "3 months", long: "Last 13 weeks", group: "week" },
  { id: "1y", label: "1 year", long: "Last 12 months", group: "month" },
];

// Builds every bar slot (so quiet days still show as an empty bar), the dates to ask
// the server for, and a function that maps any date to its slot.
function buildRange(id) {
  const def = RANGES.find((r) => r.id === id);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const buckets = [];
  let from;
  let keyOf;

  if (def.group === "day") {
    const n = id === "7d" ? 7 : 30;
    from = addDays(today, -(n - 1));
    keyOf = (s) => s;
    for (let i = 0; i < n; i++) {
      const d = addDays(from, i);
      const everyFifth = (n - 1 - i) % 5 === 0;
      buckets.push({
        key: iso(d),
        label: n === 7 ? show(d, { weekday: "short" }) : everyFifth ? show(d, { day: "numeric", month: "short" }) : "",
        sub: n === 7 ? String(d.getDate()) : "",
        full: show(d, { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
      });
    }
  } else if (def.group === "week") {
    from = addDays(mondayOf(today), -12 * 7);
    keyOf = (s) => iso(mondayOf(isoToDate(s)));
    for (let i = 0; i < 13; i++) {
      const start = addDays(from, i * 7);
      const end = addDays(start, 6) > today ? today : addDays(start, 6);
      const dm = { day: "numeric", month: "short" };
      buckets.push({
        key: iso(start),
        label: (12 - i) % 2 === 0 ? show(start, dm) : "",
        sub: "",
        full: `Week of ${show(start, dm)} to ${show(end, dm)}`,
      });
    }
  } else {
    from = new Date(today.getFullYear(), today.getMonth() - 11, 1);
    keyOf = (s) => `${s.slice(0, 7)}-01`;
    for (let i = 0; i < 12; i++) {
      const d = new Date(from.getFullYear(), from.getMonth() + i, 1);
      buckets.push({
        key: iso(d),
        label: show(d, { month: "short" }),
        sub: d.getMonth() === 0 || i === 0 ? String(d.getFullYear()) : "",
        full: show(d, { month: "long", year: "numeric" }),
      });
    }
  }
  return { id, group: def.group, long: def.long, from: iso(from), to: iso(today), buckets, keyOf };
}

// ---------- Small building blocks ----------

function Stat({ icon: Icon, tone, label, value, valueTitle, hint, to }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className={`truncate text-[11px] font-semibold uppercase tracking-wider ${TONE_TEXT[tone]}`}>{label}</p>
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${TONES[tone]}`}>
          <Icon size={16} />
        </span>
      </div>
      <p
        className="mt-2 text-[28px] font-bold leading-none tracking-tight tabular-nums text-slate-100"
        title={valueTitle || String(value)}
      >
        {value}
      </p>
      <p className="mt-1.5 text-xs leading-snug text-slate-400">{hint}</p>
    </>
  );
  const style = "bg-slate-800/50 lift block min-w-0 p-4";
  return to ? (
    <Link to={to} className={style}>{body}</Link>
  ) : (
    <div className={style}>{body}</div>
  );
}

const GLANCE_TONE = {
  emerald: { text: "text-emerald-400", label: "text-emerald-300/80" },
  sky: { text: "text-sky-400", label: "text-sky-300/80" },
  amber: { text: "text-amber-400", label: "text-amber-300/80" },
  rose: { text: "text-rose-400", label: "text-rose-300/80" },
};

function TodayStrip({ items }) {
  return (
    <section
      className="bg-slate-800/50 p-5"
      style={{ backgroundImage: "radial-gradient(ellipse at top left, rgba(16,185,129,0.10), transparent 55%)" }}
    >
      <h2 className="text-sm font-semibold text-slate-100">Today at a glance</h2>
      <dl
        className="mt-3 grid grid-cols-2 gap-y-4 md:divide-x md:divide-white/[0.08] md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
        style={{ "--n": items.length }}
      >
        {items.map((it) => {
          const t = GLANCE_TONE[it.tone] || GLANCE_TONE.emerald;
          const Icon = it.icon;
          const inner = (
            <>
              <dt className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${t.label}`}>
                {Icon && <Icon size={14} className="shrink-0" />}
                <span className="truncate">{it.label}</span>
                {it.action && (
                  <ArrowRight size={12} className="ml-auto shrink-0 opacity-60 transition-opacity duration-150 group-hover:opacity-100" />
                )}
              </dt>
              <dd className={`mt-1 text-lg font-semibold tabular-nums ${t.text}`}>{it.value}</dd>
              {it.sub && <dd className="truncate text-xs text-slate-400">{it.sub}</dd>}
            </>
          );
          const cell = "min-w-0 md:px-5 md:first:pl-0 md:last:pr-0";
          return it.to ? (
            <Link
              key={it.label}
              to={it.to}
              className={`group block rounded-lg transition-colors duration-150 hover:bg-white/[0.04] ${cell}`}
            >
              {inner}
            </Link>
          ) : (
            <div key={it.label} className={cell}>{inner}</div>
          );
        })}
      </dl>
    </section>
  );
}

// Every member sits in exactly one of these groups, so the numbers add up to the total.
const SEGMENTS = [
  { key: "with_active_subscription", label: "Active plan", hint: "A plan is running today", bar: "bg-emerald-500", to: "/lists/active" },
  { key: "upcoming_only", label: "Starts later", hint: "Plan bought, not started yet", bar: "bg-sky-500" },
  { key: "expired", label: "Expired", hint: "Had a plan, none running or coming up", bar: "bg-rose-500", to: "/lists/expired" },
  { key: "never_subscribed", label: "No plan yet", hint: "Added, never bought a plan", bar: "bg-amber-500" },
  { key: "deactivated", label: "Deactivated", hint: "Switched off by staff", bar: "bg-slate-500" },
];

function MembershipBreakdown({ members }) {
  const total = members.total;
  const parts = SEGMENTS.map((s) => ({ ...s, count: members[s.key] || 0 }));
  const sum = parts.reduce((a, p) => a + p.count, 0);
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <section className="min-w-0 overflow-hidden bg-slate-800/50 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-100">
          Where all {total} members stand
        </h2>
        <p className="text-xs text-slate-400">Each member is in exactly one group, so these add up to {total}.</p>
      </div>

      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Members by plan state">
        {parts.filter((p) => p.count > 0).map((p) => (
          <div
            key={p.key}
            className={`${p.bar} h-full`}
            style={{ width: `${(p.count / (sum || 1)) * 100}%` }}
            title={`${p.label}: ${p.count} (${pct(p.count)}%)`}
          />
        ))}
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 xl:grid-cols-5">
        {parts.map((p) => {
          const inner = (
            <>
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${p.bar}`} />
                <span className="truncate text-xs font-semibold text-slate-200">{p.label}</span>
              </div>
              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-100">
                {p.count} <span className="text-xs font-normal text-slate-400">{pct(p.count)}%</span>
              </p>
              <p className="break-words text-xs leading-snug text-slate-400">{p.hint}</p>
            </>
          );
          return (
            <li key={p.key} className="min-w-0">
              {p.to ? (
                <Link to={p.to} className="block transition-colors duration-150 hover:text-emerald-400">{inner}</Link>
              ) : (
                inner
              )}
            </li>
          );
        })}
      </ul>

      {sum !== total && (
        <p className="mt-4 text-xs text-amber-400">
          These groups add up to {sum}, not {total}. Please tell your developer.
        </p>
      )}
    </section>
  );
}

function BarChart({ title, total, data, format, axis, badge, busy }) {
  const top = niceMax(Math.max(...data.map((d) => d.value), 0));
  const gap = data.length > 14 ? "gap-1" : "gap-2";
  const tipSide = (i) =>
    i < data.length * 0.2 ? "left-0" : i > data.length * 0.8 ? "right-0" : "left-1/2 -translate-x-1/2";

  return (
    <section className={`min-w-0 overflow-hidden bg-slate-800/50 p-5 transition-opacity duration-200 ${busy ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm text-slate-400">{title}</h2>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-100">{total}</p>
        </div>
        <span className="rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-300">{badge}</span>
      </div>

      <div className="mt-6 flex gap-3">
        {/* Y axis labels */}
        <div className="relative h-40 w-12 shrink-0 text-right text-[11px] text-slate-400">
          <span className="absolute right-0 top-0 -translate-y-1/2">{axis(top)}</span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2">{axis(top / 2)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">{axis(0)}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-40">
            {/* Faint horizontal gridlines */}
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-slate-700/70" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-700/70" />
            <div className="absolute inset-x-0 bottom-0 border-t border-slate-700" />

            <div className={`relative flex h-full items-end ${gap}`}>
              {data.map((d, i) => (
                <div key={d.key} className="group flex h-full min-w-0 flex-1 items-end" aria-label={`${d.full}: ${format(d.value)}`}>
                  <div
                    className="relative w-full rounded-t-md bg-emerald-500/80 transition-all duration-500 group-hover:bg-emerald-400"
                    style={{ height: `${(d.value / top) * 100}%`, minHeight: d.value ? 3 : 0 }}
                  >
                    {/* Hover tooltip: exact value and the full date */}
                    <div
                      className={`pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 ${tipSide(i)}`}
                    >
                      <span className="font-semibold">{format(d.value)}</span>
                      <span className="block text-slate-400">{d.full}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className={`mt-2 flex ${gap}`}>
            {data.map((d) => (
              <div key={d.key} className="relative h-8 min-w-0 flex-1">
                <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap text-[11px] text-slate-300">{d.label}</span>
                <span className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap text-[10px] text-slate-500">{d.sub}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// The two charts share one set of range buttons and load their own data.
function Trends({ isOwner }) {
  const [rangeId, setRangeId] = useState("7d");
  const [state, setState] = useState({ loading: true, error: "", revenue: null, attendance: null });
  const range = useMemo(() => buildRange(rangeId), [rangeId]);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: "" }));
    const q = `date_from=${range.from}&date_to=${range.to}`;
    Promise.all([
      isOwner ? api(`/reports/revenue/?${q}&group=${range.group}`) : null,
      api(`/reports/attendance/?${q}`),
    ])
      .then(([revenue, attendance]) => {
        if (!cancelled) setState({ loading: false, error: "", revenue, attendance });
      })
      .catch((err) => {
        if (!cancelled) setState((s) => ({ ...s, loading: false, error: errorText(err) }));
      });
    return () => {
      cancelled = true;
    };
  }, [range, isOwner]);

  const { loading, error, revenue, attendance } = state;

  const revenueBars = useMemo(() => {
    if (!revenue) return [];
    const byKey = new Map(revenue.by_period.map((r) => [r.period, Number(r.total)]));
    return range.buckets.map((b) => ({ ...b, value: byKey.get(b.key) || 0 }));
  }, [revenue, range]);

  const attendanceBars = useMemo(() => {
    if (!attendance) return [];
    const counts = {};
    for (const r of attendance.per_day) {
      const k = range.keyOf(r.date);
      counts[k] = (counts[k] || 0) + r.count;
    }
    return range.buckets.map((b) => ({ ...b, value: counts[b.key] || 0 }));
  }, [attendance, range]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-100">Trends</h2>
        <div role="group" aria-label="Date range" className="flex gap-1 rounded-xl bg-slate-800/60 p-1">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={r.id === rangeId}
              onClick={() => setRangeId(r.id)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors duration-150 ${
                r.id === rangeId ? "bg-emerald-500/15 text-emerald-400" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {!error && !revenue && !attendance && (
        <div className="grid gap-4 lg:grid-cols-2">
          {isOwner && <div className="skeleton h-64" />}
          <div className="skeleton h-64" />
        </div>
      )}
      {!error && (revenue || attendance) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {isOwner && revenue && (
            <BarChart
              title="Revenue"
              total={formatMoney(revenue.total)}
              badge={range.long}
              busy={loading}
              data={revenueBars}
              format={formatMoney}
              axis={compactMoney}
            />
          )}
          {attendance && (
            <BarChart
              title="Check-ins"
              total={`${attendance.total} check-ins`}
              badge={range.long}
              busy={loading}
              data={attendanceBars}
              format={(v) => `${v} ${v === 1 ? "check-in" : "check-ins"}`}
              axis={(v) => String(Math.round(v))}
            />
          )}
        </div>
      )}
    </div>
  );
}

function Alerts({ title, rows, empty, badge, badgeTone, sub, message }) {
  return (
    <section className="bg-slate-800/50 p-5">
      <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
      {rows.length === 0 ? (
        <div className="mt-4 flex items-center gap-3 text-sm text-slate-400">
          <CheckCircle2 size={18} className="text-emerald-400" />
          {empty}
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-slate-700">
          {rows.slice(0, 5).map((r) => {
            const href = whatsappLink(r.phone, message(r));
            return (
              <li key={r.member} className="flex items-center gap-2">
                <Link
                  to={`/members/${r.member}`}
                  className="flex min-w-0 flex-1 items-center gap-3 py-3 transition-colors duration-150 hover:text-emerald-400"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-slate-200">
                    {initials(r.full_name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.full_name}</p>
                    <p className="truncate text-xs text-slate-400">{sub(r)}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${BADGES[badgeTone]}`}>{badge(r)}</span>
                </Link>
                {href && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Send WhatsApp reminder to ${r.full_name}`}
                    aria-label={`Send WhatsApp reminder to ${r.full_name}`}
                    className="shrink-0 rounded-lg p-2 text-emerald-400 transition-colors duration-150 hover:bg-emerald-500/15"
                  >
                    <MessageCircle size={18} />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const QUICK_ACTIONS = [
  { perm: "check_in", to: "/checkin", icon: ScanLine, tone: "emerald", title: "Check in member", hint: "Record gym attendance" },
  { perm: "add_members", to: "/members/new", icon: UserPlus, tone: "blue", title: "Add member", hint: "Register a new member" },
  { perm: "collect_payments", to: "/members", icon: Wallet, tone: "amber", title: "Record payment", hint: "Open a member, then add a payment" },
  { perm: "add_members", to: "/members", icon: RefreshCw, tone: "violet", title: "Renew membership", hint: "Open a member, then renew their plan" },
];

function QuickActions() {
  const { can } = useAuth();
  return (
    <section className="bg-slate-800/50 flex flex-col p-5">
      <h2 className="text-sm text-slate-400">Quick actions</h2>
      <ul className="mt-3 flex flex-1 flex-col gap-2.5">
        {QUICK_ACTIONS.filter((a) => can(a.perm)).map((a) => (
          <li key={a.title} className="flex-1">
            <Link
              to={a.to}
              className="group flex h-full items-center gap-4 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 transition-colors duration-150 hover:bg-white/[0.05]"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONES[a.tone]}`}>
                <a.icon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-slate-100 group-hover:text-emerald-400">{a.title}</span>
                <span className="block truncate text-xs text-slate-500">{a.hint}</span>
              </span>
              <ChevronRight
                size={18}
                className="shrink-0 text-slate-600 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-emerald-400"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Skeletons() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-28" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-28" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="skeleton h-64" />
        <div className="skeleton h-64" />
      </div>
    </div>
  );
}

function DeskOverview({ gymName }) {
  const { can } = useAuth();
  // Here "isOwner" means: may see revenue (the owner, or a role given that switch).
  const isOwner = can("view_revenue");
  const canDues = can("view_payments");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api("/reports/members/"),
      api("/reports/attendance/"),
      api(`/reports/renewals/?within_days=${EXPIRING_DAYS}`),
      isOwner ? api("/reports/revenue/") : null,
      canDues ? api("/reports/dues/") : null,
    ])
      .then(([members, attendance, renewals, month, dues]) => {
        if (!cancelled) setData({ members, attendance, renewals, month, dues });
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [isOwner, canDues]);

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) return <Skeletons />;

  const { members, attendance, renewals, month, dues } = data;
  const expiringSoon = renewals.ending_soon.length;
  const endsToday = renewals.ending_soon.filter((r) => r.days_left === 0).length;
  const expiredYesterday = renewals.recently_expired.filter((r) => r.days_left === -1).length;
  const yesterdayKey = iso(addDays(new Date(), -1));
  const checkinsYesterday = attendance.per_day.find((r) => r.date === yesterdayKey)?.count || 0;

  const todayItems = [
    ...(isOwner && dues ? [{ label: "Collected today", value: formatMoney(dues.collected_today), sub: "Voids excluded", tone: "emerald", icon: IndianRupee }] : []),
    { label: "Check-ins", value: attendance.today_count, sub: `${checkinsYesterday} yesterday`, to: "/lists/checkins", tone: "sky", icon: QrCode },
    { label: "Plans ending today", value: endsToday, to: "/lists/expiring?min_days=0&max_days=0", sub: "Ending before midnight", tone: "amber", icon: Clock, action: true },
    { label: "Expired yesterday", value: expiredYesterday, to: "/lists/expired?ended_days_ago=1", sub: "Follow up today", tone: "rose", icon: AlertCircle, action: true },

  ];

  return (
    <div className="space-y-6">
      <TodayStrip items={todayItems} />

      <div className={`grid grid-cols-2 gap-4 lg:grid-cols-3 ${dues ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}>
        <Stat
          
          to={`/lists/inactive?absent_days=${attendance.absent_days}`}
          icon={UserX}
          tone="blue"
          label={`Inactive ${attendance.absent_days}d`}
          value={attendance.absent_count}
          hint="Active plan, no recent visit"
        />
        <Stat
          to="/lists/active"
          icon={Users}
          tone="emerald"
          label="Active plans"
          value={members.with_active_subscription}
          hint="A plan is running today"
        />
        <Stat
          to={`/lists/expiring?min_days=0&max_days=${EXPIRING_DAYS}`}
          icon={Hourglass}
          tone="violet"
          label="Expiring soon"
          value={expiringSoon}
          hint={`Ends within ${EXPIRING_DAYS} days, no renewal queued`}
        />
        <Stat
          to="/lists/expired"
          icon={AlertCircle}
          tone="rose"
          label="Expired plans"
          value={members.expired}
          hint="No plan running or coming up"
        />
        <Stat
          to="/lists/new"
          icon={UserPlus}
          tone="amber"
          label="New members"
          value={members.new_this_month}
          hint="Joined this month"
        />
        {dues && (
          <Stat
            to="/payments"
            icon={Banknote}
            tone="rose"
            label="Pending dues"
            value={formatCompactMoney(dues.total_due)}
            valueTitle={formatMoney(dues.total_due)}
            hint={`${dues.count} ${dues.count === 1 ? "member owes" : "members owe"} money`}
          />
        )}
      </div>





      <div className={`grid gap-4 ${isOwner ? "lg:grid-cols-2" : ""}`}>
        {isOwner && (
          <section className="bg-slate-800/50 p-5">
            <h2 className="text-sm text-slate-400">Revenue this month</h2>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-100">{formatMoney(month.total)}</p>
            <p className="text-xs text-slate-500">{month.count} payments, voids excluded</p>
            {(() => {
              const parts = month.by_method.map((m) => ({ method: m.method, value: Number(m.total) }));
              const sum = parts.reduce((a, p) => a + p.value, 0);
              if (!sum) return null;
              const color = { cash: "bg-emerald-500", upi: "bg-sky-500", bank_transfer: "bg-violet-500" };
              const name = (m) => (m === "upi" ? "UPI" : m.replace("_", " "));
              const shown = parts.filter((p) => p.value > 0);
              return (
                <div className="mt-4">
                  <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Revenue by payment method">
                    {shown.map((p) => (
                      <div
                        key={p.method}
                        className={`${color[p.method] || "bg-slate-500"} h-full`}
                        style={{ width: `${(p.value / sum) * 100}%` }}
                        title={`${name(p.method)}: ${((p.value / sum) * 100).toFixed(1)}%`}
                      />
                    ))}
                  </div>
                  <p className="mt-2 flex flex-wrap gap-x-3 text-xs capitalize tabular-nums text-slate-400">
                    {shown.map((p) => (
                      <span key={p.method}>{name(p.method)} {((p.value / sum) * 100).toFixed(1)}%</span>
                    ))}
                  </p>
                </div>
              );
            })()}
            <ul className="mt-4 space-y-2">
              {month.by_method.map((m) => (
                <li key={m.method} className="flex justify-between text-sm">
                  <span className="capitalize text-slate-400">{m.method === "upi" ? "UPI" : m.method.replace("_", " ")}</span>
                  <span className="font-medium tabular-nums">{formatMoney(m.total)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <QuickActions />
      </div>

      <div className={`grid gap-4 ${dues ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
        {dues && (
        <Alerts
          title="Pending dues"
          rows={dues.results}
          empty="No pending dues. Everyone has paid in full."
          badge={(r) => formatMoney(r.due)}
          badgeTone="red"
          sub={(r) => `${r.plan_name} · paid ${formatMoney(r.paid)} of ${formatMoney(r.price)}`}
          message={(r) =>
            `Hi ${r.full_name}, a balance of ${formatMoney(r.due)} is pending for your ${r.plan_name} membership at ${gymName}. Please clear it at the front desk. Thank you!`
          }
        />
        )}
        <Alerts
          title="Recently expired"
          rows={renewals.recently_expired}
          empty="No recently expired plans."
          badge={() => "Expired"}
          badgeTone="red"
          sub={(r) => `${r.plan_name} · ended ${formatDate(r.end_date)}`}
          message={(r) =>
            `Hi ${r.full_name}, your ${r.plan_name} membership at ${gymName} ended on ${formatDate(r.end_date)}. Renew now and get back on track!`
          }
        />
        <Alerts
          title="Not visited recently"
          rows={attendance.absent_members}
          empty="Everyone has visited recently."
          badge={() => "Inactive"}
          badgeTone="slate"
          sub={(r) => (r.last_visit ? `Last visit ${formatDate(r.last_visit)}` : "No attendance recorded")}
          message={(r) =>
            `Hi ${r.full_name}, we haven't seen you at ${gymName} for a while. Hope all is well. Come back and train with us!`
          }
        />
      </div>
    </div>
  );
}

function TrainerHome() {
  const [members, setMembers] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api("/members/?is_active=true&page_size=100")
      .then((data) => {
        if (!cancelled) setMembers(data.results);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-slate-400">
        My members{members ? ` (${members.length})` : ""}
      </h2>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {!members && !error && <div className="skeleton h-20" />}
      {members && members.length === 0 && (
        <div className="bg-slate-800/50 flex items-center gap-3 p-5 text-slate-400">
          <Users size={20} />
          No members are assigned to you yet. Ask the gym owner or front desk to assign some.
        </div>
      )}
      {members && members.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {members.map((m) => (
            <li key={m.id}>
              <Link to={`/members/${m.id}`} className="bg-slate-800/50 flex items-center gap-3 p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-semibold text-emerald-400">
                  {initials(m.full_name)}
                </span>
                <div>
                  <p className="font-semibold">{m.full_name}</p>
                  <p className="text-sm text-slate-400">{m.phone}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { session } = useAuth();
  const { user, gym, role } = session;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const firstName = (user.full_name || "").split(" ")[0];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-100">{greeting}, {firstName} 👋</h1>
        <p className="mt-1 text-slate-400">Here's what's happening at your gym today.</p>
        <p className="mt-2 text-xs text-slate-500">
          <span className="capitalize">{role}</span> · {today}
        </p>
      </header>

      {!gym ? (
        <p className="text-amber-400">Your account is not linked to an active gym.</p>
      ) : role === "trainer" ? (
        <TrainerHome />
      ) : (
        <DeskOverview role={role} gymName={gym.name} />
      )}
    </div>
  );
}