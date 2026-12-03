import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import { formatDate, formatMoney } from "../format";

const METHOD_LABEL = { cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer" };

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl bg-slate-800/50 p-4">
      <p className="text-xs uppercase text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-emerald-400">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function MemberRows({ title, rows, empty, right }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase text-slate-400">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-slate-400">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.member}>
              <Link
                to={`/members/${r.member}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-800/50 p-3 hover:bg-slate-800"
              >
                <div>
                  <p className="font-semibold">{r.full_name}</p>
                  <p className="text-sm text-slate-400">{r.phone}</p>
                </div>
                <p className="text-sm text-slate-300">{right(r)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DeskOverview({ role }) {
  const isOwner = role === "owner";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api("/reports/members/"),
      api("/reports/attendance/"),
      api("/reports/renewals/"),
      isOwner ? api("/reports/revenue/") : null,
    ])
      .then(([members, attendance, renewals, revenue]) => {
        if (!cancelled) setData({ members, attendance, renewals, revenue });
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [isOwner]);

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) return <p className="text-slate-400">Loading...</p>;

  const { members, attendance, renewals, revenue } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Check-ins today" value={attendance.today_count} />
        <Stat
          label="Active plans"
          value={members.with_active_subscription}
          hint={`of ${members.active_members} members`}
        />
        <Stat label="New this month" value={members.new_this_month} />
        <Stat
          label="Not visited"
          value={attendance.absent_count}
          hint={`in ${attendance.absent_days}+ days`}
        />
        {isOwner && revenue && (
          <>
            <Stat
              label="Revenue this month"
              value={formatMoney(revenue.total)}
              hint={`${revenue.count} payments, voids excluded`}
            />
            {revenue.by_method.map((m) => (
              <Stat
                key={m.method}
                label={METHOD_LABEL[m.method] || m.method}
                value={formatMoney(m.total)}
              />
            ))}
          </>
        )}
        <Stat label="Expired plans" value={members.expired} />
        <Stat label="Never subscribed" value={members.never_subscribed} />
      </div>

      <MemberRows
        title={`Plans ending in the next ${renewals.within_days} days`}
        rows={renewals.ending_soon}
        empty="Nobody is due for renewal soon."
        right={(r) => `${r.plan_name} · ${r.days_left === 0 ? "ends today" : `${r.days_left} days left`}`}
      />
      <MemberRows
        title="Recently expired"
        rows={renewals.recently_expired}
        empty="No recently expired plans."
        right={(r) => `${r.plan_name} · ended ${formatDate(r.end_date)}`}
      />
      <MemberRows
        title="Not visited recently"
        rows={attendance.absent_members.slice(0, 10)}
        empty="Everyone has visited recently."
        right={(r) => (r.last_visit ? `Last visit ${formatDate(r.last_visit)}` : "Never visited")}
      />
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
      <h2 className="text-sm font-semibold uppercase text-slate-400">
        My members{members ? ` (${members.length})` : ""}
      </h2>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {!members && !error && <p className="text-slate-400">Loading...</p>}
      {members && members.length === 0 && (
        <p className="text-slate-400">
          No members are assigned to you yet. Ask the gym owner or front desk to assign some.
        </p>
      )}
      {members && members.length > 0 && (
        <ul className="space-y-3">
          {members.map((m) => (
            <li key={m.id}>
              <Link
                to={`/members/${m.id}`}
                className="block rounded-2xl bg-slate-800/50 p-4 hover:bg-slate-800"
              >
                <p className="font-semibold">{m.full_name}</p>
                <p className="text-sm text-slate-400">{m.phone}</p>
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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-emerald-400">Welcome, {user.full_name}</h1>
      {!gym ? (
        <p className="text-amber-400">Your account is not linked to an active gym.</p>
      ) : role === "trainer" ? (
        <TrainerHome />
      ) : (
        <DeskOverview role={role} />
      )}
    </div>
  );
}