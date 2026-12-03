import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";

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
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-emerald-400">
        Welcome, {user.full_name}
      </h1>
      <section className="rounded-2xl bg-slate-800/50 p-6">
        {gym ? (
          <p className="text-slate-300">
            Role: <span className="capitalize text-emerald-400">{role}</span> · Gym code:{" "}
            <span className="font-mono">{gym.code}</span>
          </p>
        ) : (
          <p className="text-amber-400">
            Your account is not linked to an active gym.
          </p>
        )}
      </section>
      {role === "trainer" ? (
        <TrainerHome />
      ) : (
        <p className="text-sm text-slate-500">
          Statistics will appear here once reports are built.
        </p>
      )}
    </div>
  );
}