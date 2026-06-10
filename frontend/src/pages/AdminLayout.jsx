import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { LayoutDashboard, Users, ClipboardList, Settings as SettingsIcon, LogOut, ScanFace, Moon, Sun } from "lucide-react";
import { api } from "../lib/api";
import { useDarkMode } from "../lib/theme";

const navItems = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/employees", label: "Employees", icon: Users },
  { to: "/admin/attendance", label: "Attendance", icon: ClipboardList },
  { to: "/admin/settings", label: "Settings", icon: SettingsIcon },
];

export default function AdminLayout() {
  const nav = useNavigate();
  const [user, setUser] = useState(null);
  const [dark, setDark] = useDarkMode();

  useEffect(() => {
    api.get("/auth/me").then((r) => setUser(r.data)).catch(() => nav("/admin/login"));
  }, [nav]);

  const logout = () => {
    localStorage.removeItem("sfa_token");
    localStorage.removeItem("sfa_user");
    nav("/admin/login");
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="md:w-64 md:min-h-screen border-b md:border-b-0 md:border-r border-border flex md:flex-col">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-border w-full">
          <div className="w-9 h-9 grid place-items-center bg-foreground text-background">
            <ScanFace className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] tracking-[0.3em] uppercase text-muted-foreground">Smart Face</div>
            <div className="font-display text-base leading-none">CONTROL</div>
          </div>
        </div>
        <nav className="flex md:flex-col gap-1 p-3 flex-1 overflow-x-auto">
          {navItems.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              data-testid={`nav-${it.label.toLowerCase()}`}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 text-sm border border-transparent whitespace-nowrap ${
                  isActive
                    ? "bg-foreground text-background"
                    : "text-foreground hover:bg-secondary"
                }`
              }
            >
              <it.icon className="w-4 h-4" />
              <span className="hidden md:inline">{it.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="hidden md:block p-3 border-t border-border space-y-2">
          <button
            data-testid="admin-theme-toggle"
            onClick={() => setDark(!dark)}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm border border-border hover:bg-secondary"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {dark ? "Light Mode" : "Dark Mode"}
          </button>
          <div className="text-xs text-muted-foreground font-mono px-1">{user?.username}</div>
          <button
            data-testid="admin-logout"
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm border border-border hover:bg-secondary"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
