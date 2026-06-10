import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { api } from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Lock, User, ArrowLeft } from "lucide-react";

export default function AdminLogin() {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { username, password });
      localStorage.setItem("sfa_token", data.access_token);
      localStorage.setItem("sfa_user", data.username);
      toast.success("Logged in");
      nav("/admin");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:block relative bg-foreground">
        <img
          src="https://images.unsplash.com/photo-1488972685288-c3fd157d7c7a?crop=entropy&cs=srgb&fm=jpg&w=1400&q=70"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="relative h-full p-12 flex flex-col justify-between text-background">
          <Link to="/" data-testid="admin-login-back" className="text-xs tracking-[0.3em] uppercase flex items-center gap-2">
            <ArrowLeft className="w-3 h-3" /> Back to Kiosk
          </Link>
          <div>
            <div className="text-xs tracking-[0.3em] uppercase opacity-70 mb-2">Control Room</div>
            <h2 className="font-display text-5xl leading-[0.95]">
              Run attendance<br />like an operating system.
            </h2>
          </div>
          <div className="text-xs tracking-[0.2em] uppercase opacity-60">SMART FACE / v1.0</div>
        </div>
      </div>

      <div className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="text-xs tracking-[0.3em] uppercase text-muted-foreground mb-2">Admin Access</div>
          <h1 className="font-display text-4xl mb-8">Sign in.</h1>

          <div className="space-y-4">
            <div>
              <Label htmlFor="username" className="text-xs uppercase tracking-widest">Username</Label>
              <div className="relative mt-1">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="username"
                  data-testid="admin-login-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="pl-9 rounded-none"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="password" className="text-xs uppercase tracking-widest">Password</Label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  data-testid="admin-login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 rounded-none"
                  required
                />
              </div>
            </div>

            <Button
              data-testid="admin-login-submit"
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-none font-display tracking-widest"
            >
              {loading ? "SIGNING IN..." : "SIGN IN"}
            </Button>
          </div>

          <p className="mt-6 text-xs text-muted-foreground">
            Default: <span className="font-mono">admin</span> / <span className="font-mono">admin123</span>
          </p>
        </form>
      </div>
    </div>
  );
}
