import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { usePoll } from "../lib";
import { Search } from "lucide-react";
import { Card, DelayAt, ErrorNote, Layout, Spinner } from "../components/ui";

const POPULAR = ["NGP", "NDLS", "SC", "MMCT", "BPQ"];

export default function PassengerHome() {
  const { call } = useAuth();
  const [q, setQ] = useState("");
  const [stations, setStations] = useState([]);
  const runs = usePoll(() => call(`/api/runs?q=${encodeURIComponent(q)}`), [q], 10000);

  useEffect(() => {
    const id = setTimeout(() => {
      call(`/api/stations?q=${encodeURIComponent(q)}`).then(setStations).catch(() => setStations([]));
    }, 200);
    return () => clearTimeout(id);
  }, [q, call]);

  const shownStations = q ? stations : stations.filter((s) => POPULAR.includes(s.code));

  return (
    <Layout>
      <h1 className="text-2xl font-bold">Where is my train, really?</h1>
      <p className="mb-4 text-slate-700">Live times reported by the train crew. Search a train or a station. No account needed.</p>
      <label className="relative mb-5 block">
        <span className="sr-only">Search trains or stations</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} type="search"
          placeholder="Train or station, e.g. 12722, Nagpur"
          className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-base shadow-sm" />
      </label>

      <h2 className="mb-2 font-semibold text-slate-700">Trains today</h2>
      <ErrorNote error={runs.error} />
      {runs.loading && !runs.data ? <Spinner /> : (
        <div className="space-y-3">
          {(runs.data || []).map((r) => (
            <Link key={r.id} to={`/train/${r.id}`} className="block">
              <Card className="hover:border-[#0b3d91]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">{r.train.number} · {r.train.name}</div>
                    <div className="text-sm text-slate-500">{r.from} → {r.to}</div>
                    <div className="mt-1 text-sm">{r.position}</div>
                  </div>
                  <DelayAt min={r.delay_min} at={r.delay_at} />
                </div>
              </Card>
            </Link>
          ))}
          {runs.data?.length === 0 && <p className="text-slate-500">No trains match “{q}”.</p>}
        </div>
      )}

      <h2 className="mb-2 mt-6 font-semibold text-slate-700">{q ? "Stations" : "Popular stations"}</h2>
      <div className="flex flex-wrap gap-2">
        {shownStations.map((s) => (
          <Link key={s.code} to={`/station/${s.code}`}
            className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm hover:border-[#0b3d91]">
            {s.name} <span className="text-slate-400">{s.code}</span>
          </Link>
        ))}
      </div>
    </Layout>
  );
}
