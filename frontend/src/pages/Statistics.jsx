
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorText } from "../api";
import { formatCompactMoney, formatMoney } from "../format";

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

const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
const show = (d, opts) => d.toLocaleDateString("en-IN", opts);
const daysBetween = (a, b) =>
  Math.round((isoToDate(b) - isoToDate(a)) / 86400000) + 1;

function niceMax(value) {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 6 ? 6 : n <= 8 ? 8 : 10;
  return m * pow;
}

const compactMoney = (v) =>
  `₹${new Intl.NumberFormat("en-IN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(v)}`;

const RANGES = [
  { id: "7d", label: "7 days", long: "Last 7 days", group: "day" },
  { id: "30d", label: "30 days", long: "Last 30 days", group: "day" },
  { id: "3m", label: "3 months", long: "Last 13 weeks", group: "week" },
  { id: "1y", label: "1 year", long: "Last 12 months", group: "month" },
];

// Every bar slot (quiet days show as empty bars), the dates to ask the server for,
// and a function that maps any date to its slot.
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
        label:
          n === 7
            ? show(d, { weekday: "short" })
            : everyFifth
              ? show(d, { day: "numeric", month: "short" })
              : "",
        sub: n === 7 ? String(d.getDate()) : "",
        full: show(d, {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      });
    }
  } else if (def.group === "week") {
    from = addDays(mondayOf(today), -12 * 7);
    keyOf = (s) => iso(mondayOf(isoToDate(s)));

    for (let i = 0; i < 13; i++) {
      const start = addDays(from, i * 7);
      const end =
        addDays(start, 6) > today ? today : addDays(start, 6);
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

  return {
    id,
    group: def.group,
    long: def.long,
    from: iso(from),
    to: iso(today),
    buckets,
    keyOf,
  };
}

// The period of the same length right before this one, for growth percentages.
function previousPeriod(range) {
  const len = daysBetween(range.from, range.to);
  const to = addDays(isoToDate(range.from), -1);

  return {
    from: iso(addDays(to, -(len - 1))),
    to: iso(to),
  };
}

function Growth({ now, before }) {
  const prev = Number(before);

  if (!prev) {
    return <span className="text-slate-400">No earlier period to compare</span>;
  }

  const pct = ((Number(now) - prev) / prev) * 100;
  const up = pct >= 0;

  return (
    <span className={up ? "text-emerald-400" : "text-rose-400"}>
      {up ? "▲" : "▼"} {Math.abs(pct).toFixed(1)}%{" "}
      <span className="text-slate-400">vs previous period</span>
    </span>
  );
}

function Kpi({ label, value, valueTitle, sub, to }) {
  const body = (
    <>
      <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
        {label}
      </p>

      <p
        className="mt-3 text-3xl font-bold leading-none tabular-nums text-slate-100"
        title={valueTitle || String(value)}
      >
        {value}
      </p>

      <p className="mt-2 text-xs leading-snug text-slate-400">{sub}</p>
    </>
  );

  const style = "bg-slate-800/50 block min-w-0 p-5";

  return to ? (
    <Link to={to} className={`${style} lift`}>
      {body}
    </Link>
  ) : (
    <div className={style}>{body}</div>
  );
}

function BarChart({ title, total, data, format, axis, badge, busy }) {
  const top = niceMax(Math.max(...data.map((d) => d.value), 0));
  const gap = data.length > 14 ? "gap-1" : "gap-2";

  const tipSide = (i) =>
    i < data.length * 0.2
      ? "left-0"
      : i > data.length * 0.8
        ? "right-0"
        : "left-1/2 -translate-x-1/2";

  return (
    <section
      className={`min-w-0 overflow-hidden bg-slate-800/50 p-5 transition-opacity duration-200 ${
        busy ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm text-slate-400">{title}</h2>
          <p className="mt-1 text-2xl font-bold text-slate-100">{total}</p>
        </div>

        <span className="rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-300">
          {badge}
        </span>
      </div>

      <div className="mt-6 flex gap-3">
        <div className="relative h-40 w-12 shrink-0 text-right text-[11px] text-slate-400">
          <span className="absolute right-0 top-0 -translate-y-1/2">
            {axis(top)}
          </span>

          <span className="absolute right-0 top-1/2 -translate-y-1/2">
            {axis(top / 2)}
          </span>

          <span className="absolute bottom-0 right-0 translate-y-1/2">
            {axis(0)}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-40">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-slate-700/70" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-700/70" />
            <div className="absolute inset-x-0 bottom-0 border-t border-slate-700" />

            <div className={`relative flex h-full items-end ${gap}`}>
              {data.map((d, i) => (
                <div
                  key={d.key}
                  className="group flex h-full min-w-0 flex-1 items-end"
                  aria-label={`${d.full}: ${format(d.value)}`}
                >
                  <div
                    className="relative w-full rounded-t-md bg-emerald-500/80 transition-all duration-500 group-hover:bg-emerald-400"
                    style={{
                      height: `${(d.value / top) * 100}%`,
                      minHeight: d.value ? 3 : 0,
                    }}
                  >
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
                <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap text-[11px] text-slate-300">
                  {d.label}
                </span>

                <span className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap text-[10px] text-slate-500">
                  {d.sub}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// Horizontal bars with a label and a value on each row.
function HBars({ title, note, rows, empty }) {
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;

  return (
    <section className="min-w-0 overflow-hidden bg-slate-800/50 p-5">
      <h2 className="text-sm text-slate-400">{title}</h2>

      {note && <p className="text-xs text-slate-500">{note}</p>}

      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">{empty}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate capitalize text-slate-300">
                  {r.label}
                </span>

                <span className="shrink-0 font-medium tabular-nums text-slate-100">
                  {r.text}
                </span>
              </div>

              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-700/60">
                <div
                  className="h-full rounded-full bg-emerald-500/80"
                  style={{ width: `${(r.value / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Every member sits in exactly one of these groups, so the numbers add up to the total.
const SEGMENTS = [
  {
    key: "with_active_subscription",
    label: "Active plan",
    hint: "A plan is running today",
    bar: "bg-emerald-500",
    to: "/lists/active",
  },
  {
    key: "upcoming_only",
    label: "Starts later",
    hint: "Plan bought, not started yet",
    bar: "bg-sky-500",
  },
  {
    key: "expired",
    label: "Expired",
    hint: "Had a plan, none running or coming up",
    bar: "bg-rose-500",
    to: "/lists/expired",
  },
  {
    key: "never_subscribed",
    label: "No plan yet",
    hint: "Added, never bought a plan",
    bar: "bg-amber-500",
  },
  {
    key: "deactivated",
    label: "Deactivated",
    hint: "Switched off by staff",
    bar: "bg-slate-500",
  },
];

function MembershipBreakdown({ members }) {
  const total = members.total;
  const parts = SEGMENTS.map((s) => ({
    ...s,
    count: members[s.key] || 0,
  }));

  const sum = parts.reduce((a, p) => a + p.count, 0);
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <section className="min-w-0 overflow-hidden bg-slate-800/50 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-100">
          Where all {total} members stand
        </h2>

        <p className="text-xs text-slate-400">
          Each member is in exactly one group, so these add up to {total}.
        </p>
      </div>

      <div
        className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full"
        role="img"
        aria-label="Members by plan state"
      >
        {parts
          .filter((p) => p.count > 0)
          .map((p) => (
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
                <span className="truncate text-xs font-semibold text-slate-200">
                  {p.label}
                </span>
              </div>

              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-100">
                {p.count}{" "}
                <span className="text-xs font-normal text-slate-400">
                  {pct(p.count)}%
                </span>
              </p>

              <p className="break-words text-xs leading-snug text-slate-400">
                {p.hint}
              </p>
            </>
          );

          return (
            <li key={p.key} className="min-w-0">
              {p.to ? (
                <Link
                  to={p.to}
                  className="block transition-colors duration-150 hover:text-emerald-400"
                >
                  {inner}
                </Link>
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

export default function Statistics() {
  const [rangeId, setRangeId] = useState("30d");
  const range = useMemo(() => buildRange(rangeId), [rangeId]);

  const [fixed, setFixed] = useState(null);
  const [ranged, setRanged] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      api("/reports/dues/"),
      api("/reports/members/"),
    ])
      .then(([dues, members]) => {
        if (!cancelled) setFixed({ dues, members });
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
    setBusy(true);

    const prev = previousPeriod(range);
    const q = `date_from=${range.from}&date_to=${range.to}`;

    Promise.all([
      api(`/reports/revenue/?${q}&group=${range.group}`),
      api(`/reports/revenue/?date_from=${prev.from}&date_to=${prev.to}`),
      api(`/reports/attendance/?${q}`),
      api(`/reports/statistics/?${q}&group=${range.group}`),
    ])
      .then(([revenue, prevRevenue, attendance, stats]) => {
        if (!cancelled) {
          setRanged({ revenue, prevRevenue, attendance, stats });
          setBusy(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(errorText(err));
          setBusy(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [range]);

  const revenueBars = useMemo(() => {
    if (!ranged) return [];

    const byKey = new Map(
      ranged.revenue.by_period.map((r) => [r.period, Number(r.total)])
    );

    return range.buckets.map((b) => ({
      ...b,
      value: byKey.get(b.key) || 0,
    }));
  }, [ranged, range]);

  const attendanceBars = useMemo(() => {
    if (!ranged) return [];

    const counts = {};

    for (const r of ranged.attendance.per_day) {
      const k = range.keyOf(r.date);
      counts[k] = (counts[k] || 0) + r.count;
    }

    return range.buckets.map((b) => ({
      ...b,
      value: counts[b.key] || 0,
    }));
  }, [ranged, range]);

  const header = (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Statistics</h1>
        <p className="mt-1 text-slate-400">
          How is your gym performing over time?
        </p>
      </div>

      <div
        role="group"
        aria-label="Date range"
        className="flex gap-1 rounded-xl bg-slate-800/60 p-1"
      >
        {RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={r.id === rangeId}
            onClick={() => setRangeId(r.id)}
            className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors duration-150 ${
              r.id === rangeId
                ? "bg-emerald-500/15 text-emerald-400"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>
    </header>
  );

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <p className="text-sm text-red-400">{error}</p>
      </div>
    );
  }

  if (!ranged || !fixed) {
    return (
      <div className="space-y-6">
        {header}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-32" />
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="skeleton h-64" />
          <div className="skeleton h-64" />
        </div>
      </div>
    );
  }

  const { revenue, prevRevenue, attendance, stats } = ranged;

  const pct = (v) =>
    v === null || v === undefined ? "—" : `${v}%`;

  const signed = (v) =>
    v === null || v === undefined
      ? "—"
      : `${v > 0 ? "+" : ""}${v}%`;

  const hourName = (h) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

  const peak = stats.peak_hours.reduce(
    (a, b) => (b.count > a.count ? b : a),
    { hour: 0, count: 0 }
  );

  const churnPct = stats.renewal.ended
    ? ((stats.renewal.churned * 100) / stats.renewal.ended).toFixed(1)
    : null;

  const { dues, members } = fixed;
  const days = daysBetween(range.from, range.to);
  const revenueTotal = Number(revenue.total);

  const methodRows = revenue.by_method.map((m) => ({
    label: m.method.replace("_", " "),
    value: Number(m.total),
    text: `${formatMoney(m.total)} · ${
      revenueTotal
        ? Math.round((Number(m.total) / revenueTotal) * 100)
        : 0
    }%`,
  }));

  const weekdayRows = attendance.busiest_weekdays.map((w) => ({
    label: w.weekday,
    value: w.count,
    text: `${w.count} ${w.count === 1 ? "check-in" : "check-ins"}`,
  }));

  return (
    <div className="space-y-6">
      {header}

      {/* Membership breakdown */}
      <MembershipBreakdown members={members} />

      {/* Revenue and Check-ins charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <BarChart
          title="Revenue"
          total={formatMoney(revenue.total)}
          badge={range.long}
          busy={busy}
          data={revenueBars}
          format={formatMoney}
          axis={compactMoney}
        />

        <BarChart
          title="Check-ins"
          total={`${attendance.total} check-ins`}
          badge={range.long}
          busy={busy}
          data={attendanceBars}
          format={(v) =>
            `${v} ${v === 1 ? "check-in" : "check-ins"}`
          }
          axis={(v) => String(Math.round(v))}
        />
      </div>

      {/* Payment methods and Busiest weekdays */}
      <div className="grid gap-4 lg:grid-cols-2">
        <HBars
          title="Payment methods"
          note={`${range.long}, voided payments excluded`}
          rows={methodRows}
          empty="No payments in this period."
        />

        <HBars
          title="Busiest weekdays"
          note={range.long}
          rows={weekdayRows}
          empty="No check-ins in this period."
        />
      </div>

      {/* Growth and Retention */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">
            Growth and retention
          </h2>

          <p className="text-xs text-slate-400">
            {range.long}. Churn means ended plans that were not renewed.
          </p>
        </div>

        <div
          className={`grid grid-cols-2 gap-4 lg:grid-cols-4 transition-opacity duration-200 ${
            busy ? "opacity-60" : ""
          }`}
        >
          <Kpi
            label="Renewal rate"
            value={pct(stats.renewal.rate)}
            sub={`${stats.renewal.renewed} of ${stats.renewal.ended} ended plans renewed`}
          />

          <Kpi
            label="Churn rate"
            value={pct(churnPct)}
            sub={`${stats.renewal.churned} ended plans not renewed`}
          />

          <Kpi
            label="Member retention"
            value={pct(stats.retention.rate)}
            sub={`${stats.retention.retained} of ${stats.retention.members_at_start} members kept a running plan`}
          />

          <Kpi
            label="Revenue growth"
            value={signed(stats.revenue_growth.percent)}
            sub={`${formatMoney(stats.revenue_growth.previous_total)} in the previous period`}
          />

          <Kpi
            label="Avg revenue / member"
            value={formatCompactMoney(stats.revenue.avg_per_paying_member)}
            valueTitle={formatMoney(stats.revenue.avg_per_paying_member)}
            sub={`${stats.revenue.paying_members} paying members`}
          />

          <Kpi
            label="Collection rate"
            value={pct(stats.collection.rate)}
            sub={`${formatMoney(stats.collection.collected)} of ${formatMoney(stats.collection.billed)} on new plans`}
          />

          <Kpi
            label="Membership growth"
            value={`${stats.membership_growth.net > 0 ? "+" : ""}${stats.membership_growth.net}`}
            sub={`${stats.membership_growth.new_members} joined, ${stats.membership_growth.lost_members} lost`}
          />

          <Kpi
            label="Peak hour"
            value={peak.count ? hourName(peak.hour) : "—"}
            sub={
              peak.count
                ? `${peak.count} check-ins in the busiest hour`
                : "No check-ins in this period"
            }
          />
        </div>
      </section>

      {/* Quick summary cards */}
      <div
        className={`grid grid-cols-2 gap-4 lg:grid-cols-4 transition-opacity duration-200 ${
          busy ? "opacity-60" : ""
        }`}
      >
        <Kpi
          label="Revenue"
          value={formatCompactMoney(revenue.total)}
          valueTitle={formatMoney(revenue.total)}
          sub={<Growth now={revenue.total} before={prevRevenue.total} />}
        />

        <Kpi
          label="Check-ins"
          value={attendance.total}
          sub={`${(attendance.total / days).toFixed(1)} per day on average`}
        />

        <Kpi
          to="/payments"
          label="Outstanding dues"
          value={formatCompactMoney(dues.total_due)}
          valueTitle={formatMoney(dues.total_due)}
          sub={`${dues.count} ${
            dues.count === 1 ? "member owes" : "members owe"
          } money`}
        />

        <Kpi
          to="/lists/active"
          label="Active plans"
          value={members.with_active_subscription}
          sub={`of ${members.total} members`}
        />
      </div>
    </div>
  );
}
