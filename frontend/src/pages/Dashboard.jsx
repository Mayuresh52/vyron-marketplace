import { useAuth } from "../AuthContext";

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
      <p className="text-sm text-slate-500">
        Statistics will appear here once reports are built.
      </p>
    </div>
  );
}