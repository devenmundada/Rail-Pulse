// Passenger: live view of one train. Read-only.
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth";
import { ago, hhmm, usePoll } from "../lib";
import { StopHistorySheet, Trail } from "../components/history";
import { ArchivedNote, Card, DelayAt, DelayChip, ErrorNote, Layout, SourceBadge, Spinner, Time } from "../components/ui";

function myStationKey(id) {
  return `railpulse.mystation.${id}`;
}

export default function TrainView() {
  const { id } = useParams();
  const { call } = useAuth();
  const run = usePoll(() => call(`/api/runs/${id}`), [id]);
  const trail = usePoll(() => call(`/api/runs/${id}/trail`), [id], 10000);
  const [tab, setTab] = useState("route");
  const [historyStop, setHistoryStop] = useState(null);
  const [mySeq, setMySeq] = useState(() => {
    try { return Number(localStorage.getItem(myStationKey(id))) || null; } catch { return null; }
  });

  if (run.loading && !run.data) return <Layout><Spinner /></Layout>;
  if (run.error && !run.data) return <Layout><ErrorNote error={run.error} /></Layout>;
  const v = run.data;
  const stops = v.stops;
  const mine = stops.find((s) => s.seq === mySeq) || stops[stops.length - 1];
  const myPoint = mine.arr.value ? mine.arr : mine.dep;
  const latestReason = (trail.data || []).find((e) => e.reason);
  const nextIdx = stops.findIndex((s) => !s.passed);

  function chooseStation(seq) {
    setMySeq(seq);
    try { localStorage.setItem(myStationKey(id), String(seq)); } catch { /* ignore */ }
  }

  return (
    <Layout>
      <Link to="/" className="text-sm text-[#0b3d91]">← All trains</Link>
      <div className="mb-3 mt-1">
        <h1 className="text-2xl font-bold">{v.train.number} · {v.train.name}</h1>
        <div className="text-slate-600">{v.from} → {v.to}</div>
      </div>
      {v.status === "ARCHIVED" && <div className="mb-4"><ArchivedNote to="/" label="See today's trains" /></div>}

      {/* The one answer a passenger wants, big */}
      <Card className="mb-4 border-[#0b3d91]/30 bg-blue-50/40">
        <label className="text-sm text-slate-600">
          Your station{" "}
          <select value={mine.seq} onChange={(e) => chooseStation(Number(e.target.value))}
            className="ml-1 rounded-md border bg-white px-2 py-1 font-medium text-slate-900">
            {stops.map((s) => <option key={s.seq} value={s.seq}>{s.name}</option>)}
          </select>
        </label>
        <div className="mt-2 flex flex-wrap items-end gap-3">
          <div>
            <div className="text-sm text-slate-500">
              {mine.arr.source === "ACTUAL" ? "Arrived at" : mine.arr.value ? "Expected arrival" : "Expected departure"}
            </div>
            <Time iso={myPoint.value} className="text-4xl font-bold" />
          </div>
          <DelayChip min={myPoint.delay_min} big />
          <SourceBadge point={myPoint} />
        </div>
        <div className="mt-2 text-sm text-slate-600">
          Scheduled <Time iso={mine.sched_arr || mine.sched_dep} /> ·{" "}
          <button onClick={() => setHistoryStop(mine)} className="font-medium text-[#0b3d91] underline">how has this changed?</button>
        </div>
      </Card>

      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold">🚆 {v.position}</div>
          <DelayAt min={v.delay_min} at={v.delay_at} />
        </div>
        <div className="mt-1 text-sm text-slate-500">
          {v.last_update ? <>Last update from the crew: <b>{v.last_update.by}</b>, {ago(v.last_update.at)}</> : "No updates from the crew yet. Showing the timetable."}
        </div>
        {latestReason && <div className="mt-1 text-sm italic text-slate-600">Latest reason: “{latestReason.reason}”</div>}
        <div className="mt-1 text-xs text-slate-400">Refreshes automatically every 5 seconds</div>
      </Card>

      <div className="mb-3 flex gap-2">
        {[["route", "Route"], ["updates", "Updates"]].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === k ? "bg-[#0b3d91] text-white" : "bg-white border"}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "route" ? (
        <Card className="p-0">
          <ol>
            {stops.map((s, i) => {
              const point = s.arr.value ? s.arr : s.dep;
              const isNext = i === nextIdx;
              return (
                <li key={s.seq}>
                  {isNext && i > 0 && stops[i - 1].passed && (
                    <div className="flex items-center gap-2 bg-blue-50 px-4 py-1.5 text-sm font-medium text-[#0b3d91]">
                      <span className="animate-pulse">🚆</span> Train is between {stops[i - 1].name} and {s.name}
                    </div>
                  )}
                  <button onClick={() => setHistoryStop(s)}
                    className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${s.seq === mine.seq ? "bg-amber-50/60" : ""}`}>
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${s.passed ? "bg-emerald-500 text-white" : isNext ? "bg-[#0b3d91] text-white" : "bg-slate-200 text-slate-600"}`}>
                      {s.passed ? "✓" : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{s.name} <span className="text-xs text-slate-400">{s.code}</span></span>
                      <span className="block text-xs text-slate-500">
                        Sched {s.sched_arr ? hhmm(s.sched_arr) : ""}{s.sched_arr && s.sched_dep ? " – " : ""}{s.sched_dep ? hhmm(s.sched_dep) : ""}
                      </span>
                    </span>
                    <span className="text-right">
                      <Time iso={point.value} className="block font-semibold" />
                      <span className="mt-0.5 flex justify-end gap-1"><DelayChip min={point.delay_min} /></span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </Card>
      ) : (
        <Card><Trail items={trail.data} /></Card>
      )}

      <StopHistorySheet runId={id} stop={historyStop} onClose={() => setHistoryStop(null)} />
    </Layout>
  );
}
