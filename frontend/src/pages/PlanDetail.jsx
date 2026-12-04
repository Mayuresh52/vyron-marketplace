import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Phone, Tag, Users } from "lucide-react";
import { api, errorText } from "../api";
import { formatDate, formatMoney } from "../format";

const STATUS = {
  active: ["Active", "bg-emerald-500/15 text-emerald-400"],
  upcoming: ["Upcoming", "bg-sky-500/15 text-sky-400"],
  expired: ["Expired", "bg-red-500/15 text-red-400"],
  cancelled: ["Cancelled", "bg-slate-700 text-slate-300"],
};

function initials(name) {
  return (name || "?").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

function Info({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
        <Icon size={18} />
      </span>
      <div>
        <p className="text-xs uppercase text-slate-400">{label}</p>
        <p className="font-semibold text-slate-100">{value}</p>
      </div>
    </div>
  );
}

function MemberTable({ title, rows, count, empty, endLabel }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-slate-100">
        {title} <span className="text-slate-500">({count})</span>
      </h2>
      {rows.length === 0 ? (
        <div className="bg-slate-800/50 flex items-center gap-3 p-5 text-slate-400">
          <Users size={18} /> {empty}
        </div>
      ) : (
        <div className="bg-slate-800/50 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Member</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Started</th>
                <th className="px-4 py-3 font-medium">{endLabel}</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Bought</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {rows.map((r) => {
                const [label, tone] = STATUS[r.status];
                return (
                  <tr key={r.member} className="transition-colors duration-150 hover:bg-slate-800">
                    <td className="px-4 py-3">
                      <Link to={`/members/${r.member}`} className="flex items-center gap-3 hover:text-emerald-400">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold">
                          {initials(r.full_name)}
                        </span>
                        <span>
                          <span className="block font-medium">{r.full_name}</span>
                          {!r.member_is_active && (
                            <span className="text-xs text-amber-400">Member deactivated</span>
                          )}
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <a href={`tel:${r.phone}`} className="inline-flex items-center gap-2 text-slate-300 hover:text-emerald-400">
                        <Phone size={14} /> {r.phone}
                      </a>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{formatDate(r.start_date)}</td>
                    <td className="px-4 py-3 text-slate-300">
                      {formatDate(r.end_date)}
                      {r.status === "active" && (
                        <span className="ml-2 text-xs text-slate-500">
                          {r.days_left === 0 ? "ends today" : `${r.days_left}d left`}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${tone}`}>{label}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {r.purchases} {r.purchases === 1 ? "time" : "times"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {count > rows.length && (
        <p className="text-xs text-slate-500">Showing the first {rows.length} members.</p>
      )}
    </section>
  );
}

export default function PlanDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setData(null);
    api(`/reports/plans/${id}/`)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 404) setNotFound(true);
        else setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (notFound) {
    return (
      <div className="space-y-3">
        <p className="text-slate-300">Plan not found.</p>
        <Link to="/plans" className="text-emerald-400 hover:underline">Back to plans</Link>
      </div>
    );
  }
  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-28" />
        <div className="skeleton h-64" />
      </div>
    );
  }

  const { plan, counts } = data;

  return (
    <div className="space-y-8">
      <Link to="/plans" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-slate-100">
        <ArrowLeft size={16} /> Plans
      </Link>

      <section className="bg-slate-800/50 space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-100">{plan.name}</h1>
          <span
            className={`rounded-full px-3 py-1 text-xs ${
              plan.is_active ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-700 text-slate-400"
            }`}
          >
            {plan.is_active ? "On sale" : "Inactive"}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Info icon={Tag} label="Price" value={formatMoney(plan.price)} />
          <Info icon={CalendarDays} label="Duration" value={`${plan.duration_days} days`} />
          <Info icon={Users} label="Members now" value={counts.current} />
          <Info icon={Users} label="Total purchases" value={counts.total_purchases} />
        </div>
      </section>

      <MemberTable
        title="Active members"
        rows={data.current}
        count={counts.current}
        empty="Nobody is on this plan right now."
        endLabel="Ends on"
      />
      <MemberTable
        title="Previous members"
        rows={data.previous}
        count={counts.previous}
        empty="Nobody has finished or cancelled this plan yet."
        endLabel="Ended on"
      />
    </div>
  );
}