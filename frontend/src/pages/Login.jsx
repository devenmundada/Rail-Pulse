import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, ShieldCheck, TrainFront, User } from "lucide-react";
import { useAuth } from "../auth";
import { Card, ErrorNote } from "../components/ui";

const DEMO = [
  { label: "Passenger (read-only)", email: "passenger@railpulse.demo", Icon: User },
  { label: "Train manager · 12722 Dakshin Exp", email: "op.dakshin@railpulse.demo", Icon: TrainFront },
  { label: "Train manager · 12951 Mumbai Rajdhani", email: "op.rajdhani@railpulse.demo", Icon: TrainFront },
  { label: "Admin · all trains", email: "admin@railpulse.demo", Icon: ShieldCheck },
];
const DEMO_PASSWORD = "railpulse123";

export default function Login() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={["OPERATOR", "ADMIN"].includes(user.role) ? "/operator" : "/"} replace />;

  async function submit(e, demoEmail) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const u = demoEmail
        ? await login(demoEmail, DEMO_PASSWORD)
        : mode === "login"
          ? await login(email, password)
          : await register(name, email, password);
      navigate(["OPERATOR", "ADMIN"].includes(u.role) ? "/operator" : "/", { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0b3d91] to-[#1d5fd1] px-4 py-10">
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-center text-white">
          <TrainFront className="mx-auto h-12 w-12" aria-hidden />
          <h1 className="mt-2 text-3xl font-bold">RailPulse</h1>
          <p className="mt-1 text-white/80">Know when your train will really arrive, straight from the crew.</p>
        </div>

        <Card>
          <div className="mb-4 flex rounded-full bg-slate-100 p-1 text-sm">
            {["login", "register"].map((m) => (
              <button key={m} onClick={() => setMode(m)}
                className={`flex-1 rounded-full py-1.5 font-medium ${mode === m ? "bg-white shadow" : "text-slate-500"}`}>
                {m === "login" ? "Log in" : "Sign up (passenger)"}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="space-y-3">
            {mode === "register" && (
              <input className="w-full rounded-lg border px-3 py-2" placeholder="Your name" value={name}
                onChange={(e) => setName(e.target.value)} required minLength={2} />
            )}
            <input className="w-full rounded-lg border px-3 py-2" placeholder="Email" type="email" value={email}
              onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
            <input className="w-full rounded-lg border px-3 py-2" placeholder="Password" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} required minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "login" ? "current-password" : "new-password"} />
            <ErrorNote error={error} />
            <button disabled={busy} className="w-full rounded-lg bg-[#0b3d91] py-2.5 font-semibold text-white disabled:opacity-60">
              {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create passenger account"}
            </button>
          </form>
        </Card>

        <Link to="/" className="mt-4 flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/15 font-semibold text-white ring-1 ring-inset ring-white/40 hover:bg-white/25">
          Continue without an account (read-only) <ArrowRight className="h-5 w-5" aria-hidden />
        </Link>

        <Card className="mt-4">
          <div className="mb-2 text-sm font-semibold text-slate-700">Try a demo account</div>
          <div className="grid gap-2">
            {DEMO.map((d) => (
              <button key={d.email} disabled={busy} onClick={(e) => submit(e, d.email)}
                className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-left hover:bg-slate-50">
                <d.Icon className="h-5 w-5 shrink-0 text-[#0b3d91]" aria-hidden />
                <span>
                  <span className="block font-medium">{d.label}</span>
                  <span className="block text-xs text-slate-500">{d.email}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Demo password for all: <code>{DEMO_PASSWORD}</code></p>
        </Card>
      </div>
    </div>
  );
}
