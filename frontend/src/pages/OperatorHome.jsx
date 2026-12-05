import { useState } from "react";
import { Link } from "react-router-dom";
import { TriangleAlert } from "lucide-react";
import { useAuth } from "../auth";
import { ago, usePoll } from "../lib";
import { Card, DelayAt, ErrorNote, Layout, Spinner } from "../components/ui";

export default function OperatorHome() {
  const { call, user } = useAuth();
  const runs = usePoll(() => call("/api/operator/runs"), [], 10000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function resetDemo() {
    if (!window.confirm("Start fresh demo journeys from the current time? Old journeys are archived (never deleted).")) return;
    setBusy(true);
    setError(null);
    try {
      await call("/api/admin/demo/reset", { method: "POST" });
      await runs.reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout>
      <h1 className="text-2xl font-bold">Namaste, {user.name.split(" (")[0]}</h1>
      <p className="mb-4 text-slate-600">
        {user.role === "ADMIN" ? "All trains running today." : "Your train today. Tap it to report arrivals, departures and estimates."}
      </p>
      <ErrorNote error={runs.error || error} />
      {runs.loading && !runs.data ? <Spinner /> : (
        <div className="space-y-3">
          {(runs.data || []).map((r) => (
            <Link key={r.id} to={`/operator/run/${r.id}`} className="block">
              <Card className="hover:border-[#0b3d91]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-lg font-semibold">{r.train.number} · {r.train.name}</div>
                    <div className="text-sm text-slate-500">{r.from} → {r.to}</div>
                    <div className="mt-1">{r.position}</div>
                    {r.last_update && <div className="text-xs text-slate-500">Last update {ago(r.last_update.at)} by {r.last_update.by}</div>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <DelayAt min={r.delay_min} at={r.delay_at} />
                    {r.needs_review_count > 0 && (
                      <span className="inline-flex items-center gap-1 rounded bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800"><TriangleAlert className="h-3.5 w-3.5" aria-hidden />{r.needs_review_count} to review</span>
                    )}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
          {runs.data?.length === 0 && <p className="text-slate-500">No train is assigned to you right now.</p>}
        </div>
      )}
      <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600">
        <p><b>Demo tools.</b> Journeys are created relative to the current time so the demo works at any hour.</p>
        <button onClick={resetDemo} disabled={busy} className="mt-2 rounded-lg bg-slate-800 px-3 py-1.5 text-white disabled:opacity-50">
          {busy ? "Resetting…" : "Reset demo journeys"}
        </button>
      </div>
    </Layout>
  );
}
