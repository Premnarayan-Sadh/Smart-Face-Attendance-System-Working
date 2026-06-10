import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Users, UserCheck, UserX, LogOut as LogOutIcon } from "lucide-react";

const Stat = ({ label, value, icon: Icon, accent }) => (
  <div className="border border-border p-6 hover:border-foreground transition-colors">
    <div className="flex items-center justify-between">
      <div className="text-xs tracking-[0.2em] uppercase text-muted-foreground">{label}</div>
      <Icon className={`w-4 h-4 ${accent || ""}`} />
    </div>
    <div className="font-display text-5xl mt-3">{value}</div>
  </div>
);

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [today, setToday] = useState([]);

  useEffect(() => {
    (async () => {
      const [s, t] = await Promise.all([
        api.get("/dashboard/stats"),
        api.get("/attendance/today"),
      ]);
      setStats(s.data);
      setToday(t.data);
    })().catch(() => {});
  }, []);

  return (
    <div className="p-6 lg:p-10 space-y-8">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs tracking-[0.3em] uppercase text-muted-foreground">Today · {stats?.date}</div>
          <h1 className="font-display text-4xl lg:text-5xl">Dashboard</h1>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Total Employees" value={stats?.total_employees ?? "—"} icon={Users} />
        <Stat label="Present Today" value={stats?.present_today ?? "—"} icon={UserCheck} accent="text-success" />
        <Stat label="Absent" value={stats?.absent_today ?? "—"} icon={UserX} accent="text-danger" />
        <Stat label="Checked Out" value={stats?.checked_out_today ?? "—"} icon={LogOutIcon} />
      </div>

      <div className="border border-border">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div className="font-display text-lg">TODAY&apos;S LOG</div>
          <div className="text-xs text-muted-foreground">{today.length} records</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-widest text-muted-foreground">
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">ID</th>
                <th className="px-5 py-3">Check In</th>
                <th className="px-5 py-3">Check Out</th>
                <th className="px-5 py-3 text-right">Hours</th>
              </tr>
            </thead>
            <tbody>
              {today.length === 0 ? (
                <tr><td colSpan="5" className="px-5 py-12 text-center text-muted-foreground">No attendance yet today.</td></tr>
              ) : today.map((r) => (
                <tr key={r.id} data-testid={`today-row-${r.employee_id}`} className="border-b border-border hover:bg-secondary/40">
                  <td className="px-5 py-3 font-medium">{r.employee_name}</td>
                  <td className="px-5 py-3 font-mono text-xs">{r.employee_id}</td>
                  <td className="px-5 py-3 font-mono text-xs">{r.check_in ? new Date(r.check_in).toLocaleTimeString() : "—"}</td>
                  <td className="px-5 py-3 font-mono text-xs">{r.check_out ? new Date(r.check_out).toLocaleTimeString() : "—"}</td>
                  <td className="px-5 py-3 text-right font-mono">{r.total_hours ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
