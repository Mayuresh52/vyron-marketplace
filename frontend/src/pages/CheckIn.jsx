import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import { formatDateTime } from "../format";

const BANNER = {
  ok: "bg-emerald-500/10 text-emerald-400",
  warn: "bg-amber-500/10 text-amber-400",
  blocked: "bg-red-500/10 text-red-400",
  error: "bg-red-500/10 text-red-400",
};

const days = (n) => `${n} day${n === 1 ? "" : "s"}`;

export default function CheckIn() {
  const { session } = useAuth();
  const isOwner = session.role === "owner";

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [outcome, setOutcome] = useState(null); // { kind, text, member }
  const [busyId, setBusyId] = useState(null);
  const [recent, setRecent] = useState(null);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");

  // Wait until the person stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (query.length < 2) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    const params = new URLSearchParams({ search: query, is_active: "true" });
    api(`/members/?${params}`)
      .then((result) => {
        if (!cancelled) setMatches(result.results.slice(0, 8));
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    api("/attendance/")
      .then((result) => {
        if (!cancelled) setRecent(result.results);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function checkIn(member, override = false) {
    setError("");
    setBusyId(member.id);
    try {
      const result = await api("/attendance/", {
        method: "POST",
        body: { member: member.id, override },
      });
      const plan = result.membership;
      if (plan) {
        const soon = plan.days_left <= 7 ? " Membership ends soon, so suggest a renewal." : "";
        setOutcome({
          kind: plan.days_left <= 7 ? "warn" : "ok",
          member,
          text: `${member.full_name} checked in · ${plan.plan_name}, ${days(plan.days_left)} left.${soon}`,
        });
      } else {
        setOutcome({
          kind: "warn",
          member,
          text: `${member.full_name} was admitted without an active subscription (recorded).`,
        });
      }
      setSearch("");
      setQuery("");
      setMatches([]);
      setReload((n) => n + 1);
    } catch (err) {
      const code = err.data?.code;
      if (code === "already_checked_in") {
        setOutcome({ kind: "warn", member, text: `${member.full_name} has already checked in today.` });
      } else if (code === "no_active_subscription") {
        setOutcome({ kind: "blocked", member, text: `${member.full_name} has no active subscription.` });
      } else {
        setOutcome({ kind: "error", member, text: errorText(err) });
      }
    } finally {
      setBusyId(null);
    }
  }

  function admitAnyway() {
    const { member } = outcome;
    if (window.confirm(`Admit ${member.full_name} without an active subscription? This will be recorded.`)) {
      checkIn(member, true);
    }
  }

  async function removeCheckIn(item) {
    if (!window.confirm(`Remove the check-in for ${item.member_name}?`)) return;
    setError("");
    try {
      await api(`/attendance/${item.id}/`, { method: "DELETE" });
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-emerald-400">Check-in</h1>

      {outcome && (
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${BANNER[outcome.kind]}`}>
          <p>{outcome.text}</p>
          {outcome.kind === "blocked" && (
            <button
              onClick={admitAnyway}
              className="rounded-lg border border-red-400 px-3 py-1 text-sm hover:bg-red-500/10"
            >
              Admit anyway
            </button>
          )}
        </div>
      )}
      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="space-y-3">
        <input
          type="search"
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Type a name or phone number"
          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-lg text-slate-100 placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
        />
        {query.length >= 2 && matches.length === 0 && (
          <p className="text-sm text-slate-400">No active member matches.</p>
        )}
        <ul className="space-y-2">
          {matches.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-slate-800/50 p-4"
            >
              <div>
                <p className="font-semibold">{member.full_name}</p>
                <p className="text-sm text-slate-400">{member.phone}</p>
              </div>
              <button
                onClick={() => checkIn(member)}
                disabled={busyId === member.id}
                className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
              >
                {busyId === member.id ? "..." : "Check in"}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase text-slate-400">Recent check-ins</h2>
        {recent === null ? (
          <p className="text-slate-400">Loading...</p>
        ) : recent.length === 0 ? (
          <p className="text-slate-400">No check-ins yet.</p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {recent.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{item.member_name}</p>
                  <p className="text-sm text-slate-400">{formatDateTime(item.checked_in_at)}</p>
                </div>
                <div className="flex items-center gap-3">
                  {item.was_override && (
                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-400">
                      Override
                    </span>
                  )}
                  {isOwner && (
                    <button
                      onClick={() => removeCheckIn(item)}
                      className="text-sm text-slate-400 hover:text-red-400"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}