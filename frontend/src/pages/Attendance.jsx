import { useEffect, useState } from "react";
import { api, API } from "../lib/api";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";

export default function Attendance() {
  const [list, setList] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [empId, setEmpId] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (from) params.date_from = from;
      if (to) params.date_to = to;
      if (empId) params.employee_id = empId;
      const { data } = await api.get("/attendance", { params });
      setList(data);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const download = async (format) => {
    try {
      const params = new URLSearchParams({ format });
      if (from) params.set("date_from", from);
      if (to) params.set("date_to", to);
      if (empId) params.set("employee_id", empId);
      const token = localStorage.getItem("sfa_token");
      const res = await fetch(`${API}/reports/export?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error("Export failed");
    }
  };

  return (
    <div className="p-6 lg:p-10 space-y-6">
      <div>
        <div className="text-xs tracking-[0.3em] uppercase text-muted-foreground">Reports</div>
        <h1 className="font-display text-4xl lg:text-5xl">Attendance</h1>
      </div>

      <div className="border border-border p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <Label className="text-xs uppercase tracking-widest">From</Label>
          <Input data-testid="att-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-none" />
        </div>
        <div>
          <Label className="text-xs uppercase tracking-widest">To</Label>
          <Input data-testid="att-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-none" />
        </div>
        <div>
          <Label className="text-xs uppercase tracking-widest">Employee ID</Label>
          <Input data-testid="att-emp" value={empId} onChange={(e) => setEmpId(e.target.value)} placeholder="optional" className="rounded-none font-mono" />
        </div>
        <div className="flex gap-2">
          <Button data-testid="att-filter-btn" onClick={load} className="rounded-none flex-1">Filter</Button>
        </div>
      </div>

      <div className="flex gap-2">
        <Button data-testid="export-csv-btn" variant="outline" onClick={() => download("csv")} className="rounded-none">
          <Download className="w-4 h-4 mr-2" /> Export CSV
        </Button>
        <Button data-testid="export-xlsx-btn" variant="outline" onClick={() => download("xlsx")} className="rounded-none">
          <FileSpreadsheet className="w-4 h-4 mr-2" /> Export Excel
        </Button>
      </div>

      <div className="border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-widest text-muted-foreground">
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Employee</th>
              <th className="px-5 py-3">ID</th>
              <th className="px-5 py-3">Check In</th>
              <th className="px-5 py-3">Check Out</th>
              <th className="px-5 py-3 text-right">Hours</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="px-5 py-12 text-center text-muted-foreground">Loading...</td></tr>
            ) : list.length === 0 ? (
              <tr><td colSpan="7" className="px-5 py-12 text-center text-muted-foreground">No records.</td></tr>
            ) : list.map((r) => (
              <tr key={r.id} className="border-b border-border hover:bg-secondary/40">
                <td className="px-5 py-3 font-mono text-xs">{r.date}</td>
                <td className="px-5 py-3 font-medium">{r.employee_name}</td>
                <td className="px-5 py-3 font-mono text-xs">{r.employee_id}</td>
                <td className="px-5 py-3 font-mono text-xs">{r.check_in ? new Date(r.check_in).toLocaleString() : "—"}</td>
                <td className="px-5 py-3 font-mono text-xs">{r.check_out ? new Date(r.check_out).toLocaleString() : "—"}</td>
                <td className="px-5 py-3 text-right font-mono">{r.total_hours ?? "—"}</td>
                <td className="px-5 py-3"><span className="text-xs px-2 py-1 bg-success/15 text-success">{r.status?.toUpperCase()}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
