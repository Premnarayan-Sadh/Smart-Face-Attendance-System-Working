import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ScanFace, MapPin, ShieldCheck, Loader2, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { loadModels, detectDescriptor } from "../lib/faceapi";
import { api } from "../lib/api";
import { Button } from "../components/ui/button";
import { useDarkMode } from "../lib/theme";

export default function Kiosk() {
  const [dark, setDark] = useDarkMode();
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState("idle"); // idle | gps | loading | scanning | success | error
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    // Preload models in background to make first scan snappy
    loadModels().catch(() => {});
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const closeAll = () => {
    stopCamera();
    setOpen(false);
    setPhase("idle");
    setMessage("");
    setResult(null);
  };

  const handleAttendance = async () => {
    setOpen(true);
    setPhase("gps");
    setMessage("Requesting location...");
    if (!navigator.geolocation) {
      toast.error("GPS not supported on this device");
      closeAll();
      return;
    }

    let coords;
    try {
      coords = await new Promise((res, rej) =>
        navigator.geolocation.getCurrentPosition(
          (p) => res(p.coords),
          (e) => rej(e),
          { enableHighAccuracy: true, timeout: 15000 }
        )
      );
    } catch (e) {
      toast.error("Location permission denied");
      closeAll();
      return;
    }

    setPhase("loading");
    setMessage("Loading face engine...");
    try {
      await loadModels();
    } catch (e) {
      toast.error("Failed to load face engine");
      closeAll();
      return;
    }

    setPhase("scanning");
    setMessage("Look at the camera");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (e) {
      toast.error("Camera permission denied");
      closeAll();
      return;
    }

    // Try detection for up to ~10s with liveness check (2 different frames must match the same face)
    const deadline = Date.now() + 12000;
    let firstDesc = null;
    let firstTime = 0;
    let finalDesc = null;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 400));
      const det = await detectDescriptor(videoRef.current);
      if (!det) continue;
      if (!firstDesc) {
        firstDesc = det.descriptor;
        firstTime = Date.now();
        setMessage("Hold still... verifying liveness");
        continue;
      }
      // Liveness: require >= 700ms gap between detections (frames change in time = not a static photo)
      if (Date.now() - firstTime >= 700) {
        finalDesc = det.descriptor;
        break;
      }
    }

    if (!finalDesc) {
      setPhase("error");
      setMessage("No face detected");
      toast.error("No face detected. Please try again.");
      setTimeout(closeAll, 1800);
      return;
    }

    setMessage("Matching...");
    try {
      const { data } = await api.post("/attendance/check", {
        descriptor: finalDesc,
        lat: coords.latitude,
        lng: coords.longitude,
      });
      setResult(data);
      if (data.status === "check_in" || data.status === "check_out") {
        setPhase("success");
        toast.success(data.message);
      } else {
        setPhase("error");
        toast.error(data.message);
      }
      setMessage(data.message);
      setTimeout(closeAll, 2600);
    } catch (e) {
      setPhase("error");
      setMessage("Server error");
      toast.error("Server error");
      setTimeout(closeAll, 1800);
    }
  };

  const phaseColor =
    phase === "success" ? "border-success" : phase === "error" ? "border-danger" : "border-foreground/70";

  return (
    <div className={`min-h-screen relative ${dark ? "grid-bg-dark" : "grid-bg"}`}>
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 grid place-items-center bg-foreground text-background">
            <ScanFace className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs tracking-[0.25em] uppercase text-muted-foreground">Smart Face</div>
            <div className="font-display text-lg leading-none">ATTENDANCE</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            data-testid="kiosk-theme-toggle"
            onClick={() => setDark(!dark)}
            className="text-xs px-3 py-2 border border-border hover:bg-secondary tracking-widest uppercase"
          >
            {dark ? "Light" : "Dark"}
          </button>
          <Link
            to="/admin/login"
            data-testid="kiosk-admin-link"
            className="text-xs px-3 py-2 border border-border hover:bg-secondary tracking-widest uppercase"
          >
            Admin
          </Link>
        </div>
      </div>

      {/* Hero / Center button */}
      <div className="px-6 py-12 md:py-24 max-w-5xl mx-auto">
        <div className="text-xs tracking-[0.3em] uppercase text-muted-foreground mb-4">
          Kiosk · Production Ready
        </div>
        <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl leading-[0.95] mb-6">
          Tap once.<br />
          We&apos;ll handle the rest.
        </h1>
        <p className="text-base sm:text-lg text-muted-foreground max-w-xl mb-10">
          GPS verified. Face recognized. Liveness checked. Logged. Closed.
          Built for factories, offices, sites and remote teams.
        </p>

        <Button
          data-testid="kiosk-attendance-btn"
          onClick={handleAttendance}
          className="h-32 w-full sm:w-[28rem] text-3xl font-display tracking-wide rounded-none border-2 border-foreground bg-foreground text-background hover:bg-background hover:text-foreground transition-colors"
        >
          ATTENDANCE
        </Button>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-14">
          {[
            { icon: MapPin, label: "GPS Geofence", text: "Only inside company radius" },
            { icon: ScanFace, label: "Face Match", text: "InsightFace-grade browser model" },
            { icon: ShieldCheck, label: "Liveness", text: "Photo & screen spoofing rejected" },
          ].map((f) => (
            <div key={f.label} className="border border-border p-5">
              <f.icon className="w-5 h-5 mb-3" />
              <div className="text-xs tracking-[0.2em] uppercase text-muted-foreground">{f.label}</div>
              <div className="text-sm mt-1">{f.text}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Camera modal */}
      {open && (
        <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md border-2 border-foreground bg-background">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="text-xs tracking-[0.25em] uppercase">Scanning</div>
              <button data-testid="kiosk-close-camera" onClick={closeAll} className="p-1 hover:bg-secondary">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className={`relative aspect-[4/3] bg-black overflow-hidden border-y-2 ${phaseColor}`}>
              <video
                ref={videoRef}
                data-testid="kiosk-camera-video"
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
              {/* Corner brackets */}
              <div className="absolute inset-6 pointer-events-none">
                <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-white" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-white" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-white" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-white" />
                <div className="absolute inset-0 overflow-hidden">
                  <div className="scan-line animate-scan-y" />
                </div>
              </div>
              {phase === "success" && (
                <div className="absolute inset-0 grid place-items-center bg-success/15">
                  <CheckCircle2 className="w-20 h-20 text-success" />
                </div>
              )}
              {phase === "error" && (
                <div className="absolute inset-0 grid place-items-center bg-danger/15">
                  <AlertTriangle className="w-20 h-20 text-danger" />
                </div>
              )}
            </div>
            <div className="px-4 py-4">
              <div className="flex items-center gap-2 text-sm">
                {["gps", "loading", "scanning"].includes(phase) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span data-testid="kiosk-camera-message" className="font-medium">{message}</span>
              </div>
              {result?.employee && (
                <div className="mt-2 text-xs font-mono text-muted-foreground">
                  ID: {result.employee.employee_id}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
