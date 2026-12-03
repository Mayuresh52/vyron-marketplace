
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../AuthContext";

const NAV = [
  { to: "/", label: "Home", end: true, roles: ["owner", "receptionist", "trainer"] },
  { to: "/checkin", label: "Check-in", roles: ["owner", "receptionist"] },
  { to: "/members", label: "Members", roles: ["owner", "receptionist", "trainer"] },
  { to: "/plans", label: "Plans", roles: ["owner", "receptionist"] },
  { to: "/import", label: "Import", roles: ["owner"] },
  { to: "/staff", label: "Staff", roles: ["owner"] },
  { to: "/workouts", label: "Workouts", roles: ["owner", "receptionist", "trainer"] },  
];

const sideLink = ({ isActive }) =>
  `block rounded-lg px-3 py-2 text-sm ${
    isActive
      ? "bg-emerald-500/20 text-emerald-400"
      : "text-slate-300 hover:bg-slate-800"
  }`;

const bottomLink = ({ isActive }) =>
  `flex-1 py-3 text-center text-sm ${
    isActive ? "text-emerald-400" : "text-slate-400"
  }`;

export default function Layout() {
  const { session, logout } = useAuth();
  const { user, gym, role } = session;
  const items = NAV.filter((item) => item.roles.includes(role)).map((item) =>
    role === "trainer" && item.to === "/members"
      ? { ...item, label: "My members" }
      : item
  );
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 md:flex">
      <aside className="hidden border-r border-slate-800 p-4 md:flex md:w-60 md:flex-col md:justify-between">
        <div>
          <h1 className="text-lg font-bold text-emerald-400">
            {gym ? gym.name : "No active gym"}
          </h1>

          <p className="text-xs capitalize text-slate-500">{role}</p>

          <nav className="mt-6 space-y-1">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={sideLink}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div>
          <p className="truncate text-xs text-slate-500">{user.email}</p>

          <button
            onClick={logout}
            className="mt-2 w-full rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="flex-1 pb-20 md:pb-0">
        <header className="flex items-center justify-between border-b border-slate-800 p-4 md:hidden">
          <span className="font-bold text-emerald-400">
            {gym ? gym.name : "No active gym"}
          </span>

          <button onClick={logout} className="text-sm text-slate-400">
            Log out
          </button>
        </header>

        <main className="mx-auto max-w-5xl p-4 md:p-8">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 flex overflow-x-auto border-t border-slate-800 bg-slate-900 md:hidden">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={bottomLink}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
