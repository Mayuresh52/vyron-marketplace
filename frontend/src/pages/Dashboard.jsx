import { useAuth } from "../AuthContext";

export default function Dashboard() {
  const { session, logout } = useAuth();
  const { user, gym, role } = session;

  return (
    <main className="min-h-screen bg-slate-900 px-4 py-8 text-slate-100">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-emerald-400">
            {gym ? gym.name : "No active gym"}
          </h1>
          <button
            onClick={logout}
            className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800"
          >
            Log out
          </button>
        </header>

        <section className="rounded-2xl bg-slate-800/50 p-6">
          <p className="text-slate-300">
            Signed in as <strong>{user.full_name}</strong> ({user.email})
          </p>
          {gym ? (
            <p className="mt-2 text-slate-400">
              Role: <span className="text-emerald-400">{role}</span> · Gym code:{" "}
              <span className="font-mono">{gym.code}</span>
            </p>
          ) : (
            <p className="mt-2 text-amber-400">
              Your account is not linked to an active gym.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}