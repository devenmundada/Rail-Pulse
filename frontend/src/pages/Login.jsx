import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, ShieldCheck, TrainFront, User } from "lucide-react";
import { useAuth } from "../auth";
import { ErrorNote, Lamp, Logo } from "../components/ui";

const DEMO = [
  { label: "Train manager", sub: "12722 Dakshin Express", email: "op.dakshin@railpulse.demo", Icon: TrainFront },
  { label: "Train manager", sub: "12951 Mumbai Rajdhani", email: "op.rajdhani@railpulse.demo", Icon: TrainFront },
  { label: "Passenger", sub: "Read-only, any train", email: "passenger@railpulse.demo", Icon: User },
  { label: "Control room admin", sub: "All trains, demo reset", email: "admin@railpulse.demo", Icon: ShieldCheck },
];
const DEMO_PASSWORD = "railpulse123";

// The product in one picture: a delay reported at Agra shrinks wherever the timetable has spare time.
// Exact engine output for 12722 after "arrived Agra 50 min late": likely (learned from past journeys)
// and best case (every spare minute won back).
const STORY = [
  { code: "AGC", name: "Agra Cantt", late: 50, best: null, note: "crew reports" },
  { code: "VGLJ", name: "Jhansi", late: 43, best: 37 },
  { code: "ET", name: "Itarsi Jn", late: 27, best: 10 },
  { code: "NGP", name: "Nagpur", late: 16, best: 0 },
  { code: "BPQ", name: "Ballarshah", late: 0, best: 0, note: "needs ~15 of 33 min" },
];
const signed = (m) => (m ? `+${m}` : "0");
const lampTone = (m) => (m === 0 ? "go" : m <= 15 ? "caution" : "stop");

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

  const input = "h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base outline-none transition focus:border-rail focus:ring-4 focus:ring-rail/10";

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Story panel */}
      <section className="relative overflow-hidden bg-rail px-6 pb-10 pt-8 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:py-12">
        <div className="sleepers pointer-events-none absolute inset-x-0 bottom-0 h-3 opacity-60" aria-hidden />
        <Link to="/" className="flex items-center gap-2.5">
          <Logo className="h-9 w-9" />
          <span className="text-xl font-bold tracking-tight">RailPulse</span>
        </Link>
        <div className="mt-8 max-w-lg lg:mt-0">
          <h1 className="font-display text-4xl font-bold uppercase leading-[0.95] tracking-tight sm:text-5xl">
            When will my train <span className="text-board">really</span> reach my station?
          </h1>
          <p className="mt-4 text-base text-white/80 sm:text-lg">
            The train crew reports what happens. RailPulse recalculates every station ahead, including the time a late train
            wins back, and passengers see it within seconds. Every change is kept with who made it and why.
          </p>

          <ol className="mt-8 rounded-2xl bg-rail-deep/70 p-4 ring-1 ring-white/10" aria-label="Example: a 50 minute delay at Agra shrinks to 16 minutes by Nagpur and is gone by Ballarshah">
            {STORY.map((s, i) => (
              <li key={s.code} className="relative flex items-center gap-3 py-1.5">
                {i < STORY.length - 1 && <span className="absolute left-[7px] top-6 h-full w-0.5 bg-white/25" aria-hidden />}
                <span className="relative z-10 flex h-4 w-4 items-center justify-center rounded-full bg-white">
                  <Lamp tone={lampTone(s.late)} className="h-2.5 w-2.5" />
                </span>
                <span className="w-12 font-display text-sm font-bold tracking-wider text-board">{s.code}</span>
                <span className="flex-1 text-sm text-white/90">{s.name}</span>
                <span className="time text-lg font-semibold">{signed(s.late)}<span className="ml-0.5 font-sans text-xs text-white/60">min</span></span>
                <span className="w-20 text-right text-xs text-white/60 sm:w-44">
                  {s.best !== null && s.best !== s.late ? <>best case <b className="time text-sm text-white/90">{signed(s.best)}</b></> : s.note}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-white/55">
            The timetable has spare minutes between stations. RailPulse learns from past journeys how many a late
            train really wins back, and shows the best case too.
          </p>
        </div>
        <p className="mt-8 hidden text-xs text-white/50 lg:block">A product case for Indian Railways · timetables are realistic demo data</p>
      </section>

      {/* Sign-in */}
      <section className="flex items-start justify-center px-4 py-8 sm:px-8 lg:items-center">
        <div className="w-full max-w-md">
          <Link to="/" className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:border-rail hover:shadow-lift">
            <span>
              <span className="block font-semibold">Travelling? No account needed</span>
              <span className="block text-sm text-slate-600">See live times for any train or station</span>
            </span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rail text-white transition group-hover:translate-x-0.5">
              <ArrowRight className="h-5 w-5" aria-hidden />
            </span>
          </Link>

          <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />Crew and accounts<span className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 text-sm">
            {["login", "register"].map((m) => (
              <button key={m} onClick={() => setMode(m)}
                className={`h-9 rounded-lg font-semibold transition ${mode === m ? "bg-white text-rail shadow-card" : "text-slate-600"}`}>
                {m === "login" ? "Log in" : "Passenger sign-up"}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="space-y-3">
            {mode === "register" && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-700">Your name</span>
                <input className={input} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Email</span>
              <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Password</span>
              <input className={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} />
            </label>
            <ErrorNote error={error} />
            <button disabled={busy} className="h-12 w-full rounded-xl bg-rail font-semibold text-white shadow-lift transition hover:bg-rail-deep disabled:opacity-60">
              {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create passenger account"}
            </button>
          </form>

          <div className="mt-8">
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-sm font-semibold">Demo accounts</span>
              <span className="text-xs text-slate-500">one tap · password <code className="rounded bg-slate-100 px-1">{DEMO_PASSWORD}</code></span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO.map((d) => (
                <button key={d.email} disabled={busy} onClick={(e) => submit(e, d.email)}
                  className="flex min-h-14 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:border-rail hover:bg-rail-soft disabled:opacity-60">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rail-soft text-rail"><d.Icon className="h-5 w-5" aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{d.label}</span>
                    <span className="block truncate text-xs text-slate-500">{d.sub}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
