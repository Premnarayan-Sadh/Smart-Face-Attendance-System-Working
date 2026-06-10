import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { Plus, Search, Pencil, Trash2, ScanFace } from "lucide-react";
import { Input } from "../components/ui/input";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "../components/ui/alert-dialog";

export default function Employees() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async (search = "") => {
    setLoading(true);
    try {
      const { data } = await api.get("/employees", { params: search ? { q: search } : {} });
      setList(data);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { const t = setTimeout(() => load(q), 250); return () => clearTimeout(t); }, [q]);

  const remove = async (emp) => {
    try {
      await api.delete(`/employees/${emp.id}`);
      toast.success(`${emp.name} deleted`);
      load(q);
    } catch (e) {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="p-6 lg:p-10 space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs tracking-[0.3em] uppercase text-muted-foreground">Manage</div>
          <h1 className="font-display text-4xl lg:text-5xl">Employees</h1>
        </div>
        <Link to="/admin/employees/new" data-testid="add-employee-btn">
          <Button className="rounded-none h-11"><Plus className="w-4 h-4 mr-2" />Add Employee</Button>
        </Link>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          data-testid="employee-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, ID or department..."
          className="pl-9 rounded-none"
        />
      </div>

      <div className="border border-border">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-widest text-muted-foreground">
                <th className="px-5 py-3">Employee ID</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Shift</th>
                <th className="px-5 py-3">Mobile</th>
                <th className="px-5 py-3">Faces</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8" className="px-5 py-12 text-center text-muted-foreground">Loading...</td></tr>
              ) : list.length === 0 ? (
                <tr><td colSpan="8" className="px-5 py-12 text-center text-muted-foreground">No employees yet.</td></tr>
              ) : list.map((e) => (
                <tr key={e.id} data-testid={`employee-row-${e.employee_id}`} className="border-b border-border hover:bg-secondary/40">
                  <td className="px-5 py-3 font-mono text-xs">{e.employee_id}</td>
                  <td className="px-5 py-3 font-medium">{e.name}</td>
                  <td className="px-5 py-3">{e.department || "—"}</td>
                  <td className="px-5 py-3 font-mono text-xs">{e.shift_hours || "—"}</td>
                  <td className="px-5 py-3 font-mono text-xs">{e.mobile || "—"}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center gap-1 text-xs ${e.face_samples?.length ? "text-success" : "text-muted-foreground"}`}>
                      <ScanFace className="w-3 h-3" /> {e.face_samples?.length || 0}/5
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-1 ${e.status === "active" ? "bg-success/15 text-success" : "bg-secondary text-muted-foreground"}`}>
                      {e.status?.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <Link to={`/admin/employees/${e.id}`} data-testid={`edit-employee-${e.employee_id}`}>
                        <Button variant="outline" size="icon" className="rounded-none h-8 w-8"><Pencil className="w-3.5 h-3.5" /></Button>
                      </Link>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button data-testid={`delete-employee-${e.employee_id}`} variant="outline" size="icon" className="rounded-none h-8 w-8 hover:text-danger">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete {e.name}?</AlertDialogTitle>
                            <AlertDialogDescription>This will remove the employee and their face data. Attendance records will be retained.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction data-testid="confirm-delete-employee" onClick={() => remove(e)}>Delete</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
