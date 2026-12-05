// Passenger: every train at one station, like the platform display board.
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth";
import { usePoll } from "../lib";
import { Card, DelayChip, ErrorNote, Layout, SourceBadge, Spinner, Time } from "../components/ui";

export default function StationBoard() {
  const { code } = useParams();
  const { call } = useAuth();
  const { data, error, loading } = usePoll(() => call(`/api/stations/${code}/board`), [code]);

  return (
    <Layout>
      <Link to="/" className="text-sm font-medium text-[#0b3d91]">← Search</Link>
      {loading && !data ? <Spinner /> : error && !data ? <ErrorNote error={error} /> : (
        <>
          <h1 className="mb-1 mt-1 text-2xl font-bold">{data.station.name} <span className="text-slate-500">{data.station.code}</span></h1>
          <p className="mb-4 text-slate-600">Trains arriving and departing. Updates every 5 seconds.</p>
          <div className="space-y-3">
            {data.trains.map((t) => {
              const s = t.stop;
              const point = s.arr.value ? s.arr : s.dep;
              return (
                <Link key={t.run_id} to={`/train/${t.run_id}?at=${t.stop.seq}`} className="block">
                  <Card className={`hover:border-[#0b3d91] ${s.passed ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold">{t.train.number} · {t.train.name}</div>
                        <div className="text-sm text-slate-500">{t.from} → {t.to}</div>
                        <div className="mt-1 text-sm">{s.passed ? "Already left this station" : t.position}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-slate-500">{s.arr.value ? (s.arr.source === "ACTUAL" ? "Arrived" : "Arrives") : "Departs"}</div>
                        <Time iso={point.value} className="block text-2xl font-bold" />
                        <div className="text-xs text-slate-500">sched <Time iso={s.sched_arr || s.sched_dep} /></div>
                        <div className="mt-1 flex justify-end gap-1"><DelayChip min={point.delay_min} /></div>
                      </div>
                    </div>
                    <div className="mt-2"><SourceBadge point={point} /></div>
                  </Card>
                </Link>
              );
            })}
            {data.trains.length === 0 && <p className="text-slate-500">No trains at this station in the next day.</p>}
          </div>
        </>
      )}
    </Layout>
  );
}
