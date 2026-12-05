import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck,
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
import { formatDate, formatMoney } from "../format";
import { whatsappLink } from "../whatsapp";

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function lastDays(n) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({
      key: iso(d),
      label: d.toLocaleDateString("en-IN", { weekday: "short" }),
      full: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    });
  }
  return days;
}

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

const BADGES = {
  amber: "bg-amber-500/15 text-amber-400",
  red: "bg-red-500/15 text-red-400",
  slate: "bg-slate-700 text-slate-300",
};

// Show members whose plan ends between these many days from today.
const EXPIRY_MIN_DAYS = 3;
const EXPIRY_MAX_DAYS = 5;

// A round top value for the chart (4, 6, 8, 10, 20, 40, 60 ...), so gridlines fall on clean numbers.
function niceMax(value) {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : n <= 8 ? 8 : 10;
  return m * pow;
}

const compactMoney = (v) =>
  `₹${new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(v)}`;

function Stat({ icon: Icon, tone, label, value, hint, to }) {
  const body = (
    <>
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon size={20} />
      </span>
      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 truncate text-2xl font-bold text-slate-100 xl:text-[1.4rem]" title={String(value)}>{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </>
  );
  const style = "bg-slate-800/50 lift block min-w-0 p-5";
  return to ? (
    <Link to={to} className={style}>{body}</Link>
  ) : (
    <div className={style}>{body}</div>
  );
}

function BarChart({ title, total, data, format, axis }) {
  const top = niceMax(Math.max(...data.map((d) => d.value), 0));
  return (
    <section className="bg-slate-800/50 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm text-slate-400">{title}</h2>
          <p className="mt-1 text-2xl font-bold text-slate-100">{total}</p>
        </div>
        <span className="rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-300">Last 7 days</span>
      </div>

      <div className="mt-6 flex gap-3">
        {/* Y axis labels */}
        <div className="relative h-40 w-10 shrink-0 text-right text-[11px] text-slate-500">
          <span className="absolute right-0 top-0 -translate-y-1/2">{axis(top)}</span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2">{axis(top / 2)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">{axis(0)}</span>
        </div>

        <div className="flex-1">
          <div className="relative h-40">
            {/* Faint horizontal gridlines */}
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-slate-700/70" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-700/70" />
            <div className="absolute inset-x-0 bottom-0 border-t border-slate-700" />

            <div className="relative flex h-full items-end gap-2">
              {data.map((d) => (
                <div key={d.key} className="group flex h-full flex-1 items-end">
                  <div
                    className="relative w-full rounded-t-md bg-emerald-500/80 transition-all duration-500 group-hover:bg-emerald-400"
                    style={{ height: `${(d.value / top) * 100}%`, minHeight: d.value ? 3 : 0 }}
                  >
                    {/* Hover tooltip */}
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
                      {format(d.value)} • {d.full}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex gap-2">
            {data.map((d) => (
              <span key={d.key} className="flex-1 text-center text-xs text-slate-500">{d.label}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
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
  { to: "/checkin", icon: ScanLine, tone: "emerald", title: "Check in member", hint: "Record gym attendance" },
  { to: "/members/new", icon: UserPlus, tone: "blue", title: "Add member", hint: "Register a new member" },
  { to: "/members", icon: Wallet, tone: "amber", title: "Record payment", hint: "Open a member, then add a payment" },
  { to: "/members", icon: RefreshCw, tone: "violet", title: "Renew membership", hint: "Open a member, then renew their plan" },
];

function QuickActions() {
  return (
    <section className="bg-slate-800/50 flex flex-col p-5">
      <h2 className="text-sm text-slate-400">Quick actions</h2>
      <ul className="mt-3 flex flex-1 flex-col divide-y divide-slate-700">
        {QUICK_ACTIONS.map((a) => (
          <li key={a.title} className="flex-1">
            <Link
              to={a.to}
              className="group flex h-full items-center gap-4 py-3 transition-colors duration-150"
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
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-36" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="skeleton h-64" />
        <div className="skeleton h-64" />
      </div>
    </div>
  );
}

function DeskOverview({ role, gymName }) {
  const isOwner = role === "owner";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const days = lastDays(7);
    const range = `date_from=${days[0].key}&date_to=${days[6].key}`;
    Promise.all([
      api("/reports/members/"),
      api(`/reports/attendance/?${range}`),
      api("/reports/renewals/"),
      isOwner ? api(`/reports/revenue/?${range}&group=day`) : null,
      isOwner ? api("/reports/revenue/") : null,
      api("/reports/dues/"),
    ])
      .then(([members, attendance, renewals, week, month, dues]) => {
        if (!cancelled) setData({ days, members, attendance, renewals, week, month, dues });
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [isOwner]);

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) return <Skeletons />;

  const { days, members, attendance, renewals, week, month, dues } = data;
  const expiringSoon = renewals.ending_soon.filter(
    (r) => r.days_left >= EXPIRY_MIN_DAYS && r.days_left <= EXPIRY_MAX_DAYS
  ).length;
  const attendanceBars = days.map((d) => ({
    ...d,
    value: attendance.per_day.find((r) => r.date === d.key)?.count || 0,
  }));
  const revenueBars = week
    ? days.map((d) => ({ ...d, value: Number(week.by_period.find((r) => r.period === d.key)?.total || 0) }))
    : [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Stat to="/lists/checkins" icon={CalendarCheck} tone="blue" label="Check-ins today" value={attendance.today_count} hint="Today's attendance" />
        <Stat to="/lists/active" icon={Users} tone="emerald" label="Active plans" value={members.with_active_subscription} hint={`of ${members.active_members} members`} />
        <Stat to="/lists/expired" icon={AlertCircle} tone="rose" label="Expired plans" value={members.expired} hint="Require renewal" />
        <Stat to="/lists/new" icon={UserPlus} tone="amber" label="New members" value={members.new_this_month} hint="This month" />
        <Stat
          to={`/lists/expiring?min_days=${EXPIRY_MIN_DAYS}&max_days=${EXPIRY_MAX_DAYS}`}
          icon={Hourglass}
          tone="violet"
          label="Expiring soon"
          value={expiringSoon}
          hint={`Ends in ${EXPIRY_MIN_DAYS}-${EXPIRY_MAX_DAYS} days`}
        />
        <Stat
          to="/payments"
          icon={Banknote}
          tone="rose"
          label="Pending dues"
          value={formatMoney(dues.total_due)}
          hint={`${dues.count} ${dues.count === 1 ? "member owes" : "members owe"} money`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {isOwner && (
          <BarChart
            title="Revenue this week"
            total={formatMoney(week.total)}
            data={revenueBars}
            format={formatMoney}
            axis={compactMoney}
          />
        )}
        <BarChart
          title="Check-ins this week"
          total={`${attendance.total} check-ins`}
          data={attendanceBars}
          format={(v) => `${v} ${v === 1 ? "check-in" : "check-ins"}`}
          axis={(v) => String(Math.round(v))}
        />
      </div>

      <div className="grid gap-4 pt-12 lg:grid-cols-2">
        {isOwner && (
          <section className="bg-slate-800/50 p-5">
            <h2 className="text-sm text-slate-400">Revenue this month</h2>
            <p className="mt-1 text-2xl font-bold text-slate-100">{formatMoney(month.total)}</p>
            <p className="text-xs text-slate-500">{month.count} payments, voids excluded</p>
            <ul className="mt-4 space-y-2">
              {month.by_method.map((m) => (
                <li key={m.method} className="flex justify-between text-sm">
                  <span className="capitalize text-slate-400">{m.method.replace("_", " ")}</span>
                  <span className="font-medium">{formatMoney(m.total)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <QuickActions />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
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
