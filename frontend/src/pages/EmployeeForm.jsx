import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { toast } from "sonner";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { ScanFace, Camera, CheckCircle2, ArrowLeft } from "lucide-react";
import { loadModels, detectDescriptor } from "../lib/faceapi";

const POSES = [
  { key: "front", label: "Front", hint: "Look straight at the camera" },
  { key: "left", label: "Left", hint: "Turn your head slightly LEFT" },
  { key: "right", label: "Right", hint: "Turn your head slightly RIGHT" },
  { key: "up", label: "Slight Up", hint: "Tilt your head slightly UP" },
  { key: "down", label: "Slight Down", hint: "Tilt your head slightly DOWN" },
];

export default function EmployeeForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const nav = useNavigate();

  const [form, setForm] = useState({
    employee_id: "", name: "", department: "", shift_hours: "", mobile: "", status: "active",
  });
  const [samples, setSamples] = useState([]); // [{pose, descriptor}]
  const [saving, setSaving] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [currentPose, setCurrentPose] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    if (isEdit) {
      api.get(`/employees/${id}`).then((r) => {
        const { face_samples, ...rest } = r.data;
        setForm(rest);
        setSamples(face_samples || []);
      });
    }
  }, [id, isEdit]);

  const onChange = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const startCamera = async () => {
    setCameraOpen(true);
    await loadModels();
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 640 } }, audio: false,
    });
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const capture = async () => {
    setCapturing(true);
    try {
      const det = await detectDescriptor(videoRef.current);
      if (!det) { toast.error("No face detected"); return; }
      const pose = POSES[currentPose].key;
      const next = [...samples.filter((s) => s.pose !== pose), { pose, descriptor: det.descriptor }];
      setSamples(next);
      toast.success(`${POSES[currentPose].label} captured`);
      if (currentPose < POSES.length - 1) setCurrentPose(currentPose + 1);
      else { stopCamera(); }
    } finally { setCapturing(false); }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, face_samples: samples };
      if (isEdit) {
        await api.patch(`/employees/${id}`, payload);
        toast.success("Employee updated");
      } else {
        await api.post("/employees", payload);
        toast.success("Employee created");
      }
      nav("/admin/employees");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Save failed");
    } finally { setSaving(false); }
  };

  return (
    <div className="p-6 lg:p-10 space-y-8 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <button data-testid="employee-back" onClick={() => nav(-1)} className="text-xs tracking-[0.3em] uppercase text-muted-foreground flex items-center gap-2 mb-2">
            <ArrowLeft className="w-3 h-3" /> Back
          </button>
          <h1 className="font-display text-4xl">{isEdit ? "Edit Employee" : "New Employee"}</h1>
        </div>
      </div>

      <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-2 gap-5 border border-border p-6">
        <Field label="Employee ID" required>
          <Input data-testid="employee-id-input" value={form.employee_id} onChange={onChange("employee_id")} required disabled={isEdit} className="rounded-none font-mono" />
        </Field>
        <Field label="Full Name" required>
          <Input data-testid="employee-name-input" value={form.name} onChange={onChange("name")} required className="rounded-none" />
        </Field>
        <Field label="Department">
          <Input data-testid="employee-dept-input" value={form.department} onChange={onChange("department")} className="rounded-none" />
        </Field>
        <Field label="Shift Hours">
          <Input data-testid="employee-shift-input" value={form.shift_hours} onChange={onChange("shift_hours")} placeholder="e.g. 9:00 - 18:00" className="rounded-none" />
        </Field>
        <Field label="Mobile Number">
          <Input data-testid="employee-mobile-input" value={form.mobile} onChange={onChange("mobile")} className="rounded-none font-mono" />
        </Field>
        <Field label="Status">
          <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
            <SelectTrigger data-testid="employee-status-select" className="rounded-none"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <div className="md:col-span-2 border-t border-border pt-6 mt-2">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-xs tracking-[0.3em] uppercase text-muted-foreground">Face Registration</div>
              <h3 className="font-display text-2xl mt-1">Capture 5 Samples</h3>
            </div>
            <Button type="button" data-testid="open-face-capture" onClick={startCamera} className="rounded-none">
              <Camera className="w-4 h-4 mr-2" /> {samples.length ? "Recapture" : "Start Capture"}
            </Button>
          </div>
          <div className="grid grid-cols-5 gap-2 mt-5">
            {POSES.map((p) => {
              const done = samples.find((s) => s.pose === p.key);
              return (
                <div key={p.key} className={`border p-3 text-center ${done ? "border-success" : "border-border"}`}>
                  <ScanFace className={`w-6 h-6 mx-auto ${done ? "text-success" : "text-muted-foreground"}`} />
                  <div className="text-[10px] tracking-widest uppercase mt-2">{p.label}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="md:col-span-2 flex justify-end gap-2 pt-4 border-t border-border">
          <Button type="button" variant="outline" className="rounded-none" onClick={() => nav("/admin/employees")}>Cancel</Button>
          <Button type="submit" data-testid="employee-save-btn" disabled={saving} className="rounded-none">
            {saving ? "Saving..." : isEdit ? "Update Employee" : "Create Employee"}
          </Button>
        </div>
      </form>

      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md border-2 border-foreground bg-background">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <div className="text-xs tracking-[0.3em] uppercase">Capture · {POSES[currentPose].label}</div>
              <button data-testid="close-face-camera" onClick={stopCamera} className="text-xs px-2 py-1 border border-border">Done</button>
            </div>
            <div className="relative aspect-[4/3] bg-black">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
              <div className="absolute inset-6 pointer-events-none">
                <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-white" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-white" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-white" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-white" />
              </div>
            </div>
            <div className="p-4 space-y-3">
              <div className="text-sm font-medium">{POSES[currentPose].hint}</div>
              <div className="flex items-center gap-2">
                <Button type="button" data-testid="capture-sample-btn" onClick={capture} disabled={capturing} className="rounded-none flex-1">
                  {capturing ? "Capturing..." : `Capture ${POSES[currentPose].label}`}
                </Button>
              </div>
              <div className="flex items-center justify-center gap-1.5">
                {POSES.map((p, i) => (
                  <div key={p.key} className={`h-1.5 w-8 ${samples.find((s) => s.pose === p.key) ? "bg-success" : i === currentPose ? "bg-foreground" : "bg-border"}`} />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, required, children }) {
  return (
    <div>
      <Label className="text-xs uppercase tracking-widest text-muted-foreground">
        {label}{required && <span className="text-danger ml-1">*</span>}
      </Label>
      <div className="mt-1">{children}</div>
    </div>
  );
}
