import { NavLink, Outlet } from "react-router-dom";
import {
  CreditCard,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  ScanLine,
  Upload,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "../AuthContext";

const NAV = [
  { to: "/payments", label: "Payments", icon: Wallet, roles: ["owner", "receptionist"] },  
  { to: "/", label: "Home", icon: LayoutDashboard, end: true, roles: ["owner", "receptionist", "trainer"] },
  { to: "/checkin", label: "Check-in", icon: ScanLine, roles: ["owner", "receptionist"] },
  { to: "/members", label: "Members", icon: Users, roles: ["owner", "receptionist", "trainer"] },
  { to: "/plans", label: "Plans", icon: CreditCard, roles: ["owner", "receptionist"] },
  { to: "/workouts", label: "Workouts", icon: Dumbbell, roles: ["owner", "receptionist", "trainer"] },
  { to: "/import", label: "Import", icon: Upload, roles: ["owner"] },
  { to: "/staff", label: "Staff", icon: UserCog, roles: ["owner"] },
];

const sideLink = ({ isActive }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
    isActive
      ? "bg-emerald-500/15 text-emerald-400"
      : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
  }`;

const bottomLink = ({ isActive }) =>
  `flex min-w-[68px] flex-1 flex-col items-center gap-1 py-2 text-xs transition-colors duration-150 ${
    isActive ? "text-emerald-400" : "text-slate-400"
  }`;

function initials(name) {
  return (name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function Layout() {
  const { session, logout } = useAuth();
  const { user, gym, role } = session;
  const items = NAV.filter((item) => item.roles.includes(role)).map((item) =>
    role === "trainer" && item.to === "/members"
      ? { ...item, label: "My members" }
      : item
  );
  const gymName = gym ? gym.name : "No active gym";

  return (
    <div className="min-h-screen text-slate-100 md:flex">
      <aside className="hidden border-r border-slate-800 bg-slate-950/60 p-4 md:flex md:w-64 md:flex-col md:justify-between">
        <div>
          <div className="flex items-center gap-3 px-2 py-1">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Dumbbell size={22} />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-100">{gymName}</h1>
              <p className="text-xs text-slate-500">Gym management</p>
            </div>
          </div>

          <nav className="mt-8 space-y-1">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={sideLink}>
                <item.icon size={18} />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="rounded-xl bg-slate-800/50 p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-semibold text-emerald-400">
              {initials(user.full_name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.full_name}</p>
              <p className="truncate text-xs capitalize text-slate-500">{role}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition-colors duration-150 hover:bg-slate-800"
          >
            <LogOut size={16} />
            Log out
          </button>
        </div>
      </aside>

      <div className="flex-1 pb-20 md:pb-0">
        <header className="flex items-center justify-between border-b border-slate-800 p-4 md:hidden">
          <span className="flex items-center gap-2 font-bold text-emerald-400">
            <Dumbbell size={20} />
            {gymName}
          </span>
          <button onClick={logout} className="text-sm text-slate-400">
            Log out
          </button>
        </header>

        <main className="mx-auto max-w-6xl p-4 md:p-8">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 flex overflow-x-auto border-t border-slate-800 bg-slate-900 md:hidden">
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={bottomLink}>
            <item.icon size={20} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}