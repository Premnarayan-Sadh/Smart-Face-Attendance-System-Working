import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import { MapPin, KeyRound, Sliders } from "lucide-react";

export default function Settings() {
  const [s, setS] = useState(null);
  const [pwd, setPwd] = useState({ current_password: "", new_password: "", confirm: "" });

  useEffect(() => {
    api.get("/settings").then((r) => setS(r.data));
  }, []);

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error("GPS unavailable");
    navigator.geolocation.getCurrentPosition(
      (p) => setS({ ...s, company_lat: p.coords.latitude, company_lng: p.coords.longitude }),
      () => toast.error("Permission denied"),
      { enableHighAccuracy: true }
    );
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...s,
        company_lat: parseFloat(s.company_lat) || 0,
        company_lng: parseFloat(s.company_lng) || 0,
        radius_meters: parseInt(s.radius_meters) || 100,
        match_threshold: parseFloat(s.match_threshold) || 0.5,
      };
      const { data } = await api.put("/settings", payload);
      setS(data);
      toast.success("Settings saved");
    } catch (e) {
      toast.error("Save failed");
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pwd.new_password !== pwd.confirm) return toast.error("Passwords do not match");
    if (pwd.new_password.length < 6) return toast.error("Minimum 6 characters");
    try {
      await api.post("/auth/change-password", {
        current_password: pwd.current_password,
        new_password: pwd.new_password,
      });
      toast.success("Password updated");
      setPwd({ current_password: "", new_password: "", confirm: "" });
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed");
    }
  };

  if (!s) return <div className="p-10">Loading...</div>;

  return (
    <div className="p-6 lg:p-10 space-y-8 max-w-4xl">
      <div>
        <div className="text-xs tracking-[0.3em] uppercase text-muted-foreground">System</div>
        <h1 className="font-display text-4xl lg:text-5xl">Settings</h1>
      </div>

      {/* Geofence */}
      <form onSubmit={save} className="border border-border p-6 space-y-5">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4" /> <div className="font-display text-xl">GEOFENCE</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Company Latitude">
            <Input data-testid="settings-lat" value={s.company_lat} onChange={(e) => setS({ ...s, company_lat: e.target.value })} className="rounded-none font-mono" />
          </Field>
          <Field label="Company Longitude">
            <Input data-testid="settings-lng" value={s.company_lng} onChange={(e) => setS({ ...s, company_lng: e.target.value })} className="rounded-none font-mono" />
          </Field>
          <Field label="Radius (meters)">
            <Input data-testid="settings-radius" type="number" value={s.radius_meters} onChange={(e) => setS({ ...s, radius_meters: e.target.value })} className="rounded-none font-mono" />
          </Field>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button type="button" variant="outline" className="rounded-none" onClick={useMyLocation} data-testid="settings-use-location">Use My Current Location</Button>
        </div>

        <div className="flex items-center gap-2 pt-4 border-t border-border">
          <Sliders className="w-4 h-4" /> <div className="font-display text-xl">MATCH</div>
        </div>
        <Field label="Face Match Threshold (lower = stricter; 0.5 default)">
          <Input data-testid="settings-threshold" type="number" step="0.01" value={s.match_threshold} onChange={(e) => setS({ ...s, match_threshold: e.target.value })} className="rounded-none font-mono max-w-xs" />
        </Field>

        <div className="flex items-center gap-2 pt-4 border-t border-border">
          <div className="font-display text-xl">GOOGLE SHEETS</div>
        </div>
        <Field label="Google Sheet ID (optional, for future sync)">
          <Input data-testid="settings-sheet-id" value={s.google_sheet_id} onChange={(e) => setS({ ...s, google_sheet_id: e.target.value })} className="rounded-none font-mono" />
        </Field>

        <div className="flex justify-end">
          <Button type="submit" data-testid="settings-save" className="rounded-none">Save Settings</Button>
        </div>
      </form>

      {/* Password */}
      <form onSubmit={changePassword} className="border border-border p-6 space-y-5">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4" /> <div className="font-display text-xl">CHANGE PASSWORD</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Current Password">
            <Input data-testid="settings-current-pwd" type="password" value={pwd.current_password} onChange={(e) => setPwd({ ...pwd, current_password: e.target.value })} className="rounded-none" required />
          </Field>
          <Field label="New Password">
            <Input data-testid="settings-new-pwd" type="password" value={pwd.new_password} onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })} className="rounded-none" required />
          </Field>
          <Field label="Confirm">
            <Input data-testid="settings-confirm-pwd" type="password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} className="rounded-none" required />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" data-testid="settings-change-pwd-btn" className="rounded-none">Update Password</Button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <Label className="text-xs uppercase tracking-widest text-muted-foreground">{label}</Label>
      <div className="mt-1">{children}</div>
    </div>
  );
}
