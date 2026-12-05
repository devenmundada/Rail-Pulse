// Passenger: live view of one train. Read-only, no account needed.
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, History, MapPin, TrainFront } from "lucide-react";
import { useAuth } from "../auth";
import { ago, hhmm, usePoll } from "../lib";
import { StopHistorySheet, Trail } from "../components/history";
import { ArchivedNote, Card, DelayAt, DelayChip, ErrorNote, Layout, Skeleton, SourceBadge, Time } from "../components/ui";

const stationKey = (trainNumber) => `railpulse.mystation.${trainNumber}`;

function loadStation(trainNumber) {
  try { return Number(localStorage.getItem(stationKey(trainNumber))) || null; } catch { return null; }
}

export default function TrainView() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { call } = useAuth();
  const run = usePoll(() => call(`/api/runs/${id}`), [id]);
  const trail = usePoll(() => call(`/api/runs/${id}/trail`), [id], 10000);
  const [tab, setTab] = useState("route");
  const [historyStop, setHistoryStop] = useState(null);
  const [chosen, setChosen] = useState(null);

  if (run.loading && !run.data) return <Layout wide><Skeleton rows={4} /></Layout>;
  if (run.error && !run.data) return <Layout wide><ErrorNote error={run.error} /></Layout>;
  const v = run.data;
  const stops = v.stops;
  // Your station: picked here, or from the station board link (?at=seq), or remembered for this train.
  const mySeq = chosen ?? (Number(params.get("at")) || loadStation(v.train.number));
  const mine = stops.find((s) => s.seq === mySeq) || null;
  const latestReason = (trail.data || []).find((e) => e.reason);
  const nextIdx = stops.findIndex((s) => !s.passed);

  function chooseStation(seq) {
    setChosen(seq);
    try { localStorage.setItem(stationKey(v.train.number), String(seq)); } catch { /* ignore */ }
  }

  return (
    <Layout wide>
      <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-[#0b3d91]">
        <ChevronLeft className="h-4 w-4" aria-hidden /> All trains
      </Link>
      <div className="mb-3 mt-1">
        <h1 className="text-2xl font-bold tracking-tight">{v.train.number} · {v.train.name}</h1>
        <div className="text-slate-700">{v.from} → {v.to}</div>
      </div>
      {v.status === "ARCHIVED" && <div className="mb-4"><ArchivedNote to="/" label="See today's trains" /></div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {mine ? <MyStation stop={mine} stops={stops} onChange={chooseStation} onHistory={() => setHistoryStop(mine)} />
            : <StationPicker stops={stops} onPick={chooseStation} />}

          <Card>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold"><TrainFront className="h-5 w-5 text-[#0b3d91]" aria-hidden />{v.position}</div>
              <DelayAt min={v.delay_min} at={v.delay_at} />
            </div>
            <div className="mt-1 text-sm text-slate-700">
              {v.last_update ? <>Last update from the crew: <b>{v.last_update.by}</b>, {ago(v.last_update.at)}</> : "No updates from the crew yet. Showing the timetable."}
            </div>
            {latestReason && <div className="mt-1 text-sm italic text-slate-700">Latest reason: “{latestReason.reason}”</div>}
            <div className="mt-1 text-xs text-slate-500">Refreshes automatically every 5 seconds</div>
          </Card>
        </section>

        <section>
          <div className="mb-3 flex gap-2" role="tablist">
            {[["route", "Route"], ["updates", "Updates"]].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`rounded-full px-4 py-2 text-sm font-medium ${tab === k ? "bg-[#0b3d91] text-white" : "border border-slate-300 bg-white"}`}>
                {label}
              </button>
            ))}
          </div>
          {tab === "route" ? (
            <Card className="p-0">
              <RouteLine stops={stops} nextIdx={nextIdx} mineSeq={mine?.seq} onPick={setHistoryStop} />
            </Card>
          ) : (
            <Card><Trail items={trail.data} /></Card>
          )}
        </section>
      </div>

      <StopHistorySheet runId={id} stop={historyStop} onClose={() => setHistoryStop(null)} />
    </Layout>
  );
}

function StationPicker({ stops, onPick }) {
  return (
    <Card className="border-[#0b3d91]/30 bg-blue-50/50">
      <div className="flex items-center gap-2 text-lg font-bold"><MapPin className="h-5 w-5 text-[#0b3d91]" aria-hidden />Where are you getting off?</div>
      <p className="text-sm text-slate-700">Pick your station to see when this train will really get there.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {stops.slice(1).map((s) => (
          <button key={s.seq} onClick={() => onPick(s.seq)} disabled={s.passed}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-sm font-medium hover:border-[#0b3d91] disabled:opacity-40">
            {s.name} <span className="block text-xs font-normal text-slate-500">{s.passed ? "already passed" : s.code}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}

function MyStation({ stop: mine, stops, onChange, onHistory }) {
  const point = mine.arr.value ? mine.arr : mine.dep;
  return (
    <Card className="border-[#0b3d91]/30 bg-blue-50/50">
      <label className="text-sm text-slate-700">
        Your station{" "}
        <select value={mine.seq} onChange={(e) => onChange(Number(e.target.value))}
          className="ml-1 h-9 rounded-lg border border-slate-300 bg-white px-2 font-medium text-slate-900">
          {stops.map((s) => <option key={s.seq} value={s.seq}>{s.name}</option>)}
        </select>
      </label>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <div className="text-sm text-slate-600">
            {mine.arr.source === "ACTUAL" ? "Arrived at" : mine.arr.value ? "Expected arrival" : "Expected departure"}
          </div>
          <Time iso={point.value} className="text-5xl font-bold tracking-tight" />
        </div>
        <DelayChip min={point.delay_min} big />
        <SourceBadge point={point} />
      </div>
      <div className="mt-2 text-sm text-slate-700">
        Scheduled <Time iso={mine.sched_arr || mine.sched_dep} /> ·{" "}
        <button onClick={onHistory} className="inline-flex items-center gap-1 font-medium text-[#0b3d91] underline">
          <History className="h-4 w-4" aria-hidden />how has this changed?
        </button>
      </div>
    </Card>
  );
}

// Metro-style line: green where the train has been, grey ahead, the train drawn between two stations.
function RouteLine({ stops, nextIdx, mineSeq, onPick }) {
  const last = stops.length - 1;
  return (
    <ol aria-label="Route">
      {stops.map((s, i) => {
        const point = s.arr.value ? s.arr : s.dep;
        const between = i === nextIdx && i > 0 && stops[i - 1].passed;
        const isNext = i === nextIdx;
        return (
          <li key={s.seq}>
            {between && (
              <div className="flex items-stretch bg-blue-50">
                <Rail top="done" bottom="todo">
                  <span className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-[#0b3d91] text-white shadow">
                    <TrainFront className="h-4 w-4" aria-hidden />
                  </span>
                </Rail>
                <div className="py-2 pr-4 text-sm font-medium text-[#0b3d91]">Between {stops[i - 1].name} and {s.name}</div>
              </div>
            )}
            <button onClick={() => onPick(s)}
              className={`flex w-full items-stretch text-left hover:bg-slate-50 ${s.seq === mineSeq ? "bg-amber-50" : ""}`}>
              <Rail top={i === 0 ? "none" : (stops[i - 1].passed ? "done" : "todo")} bottom={i === last ? "none" : (s.passed ? "done" : "todo")}>
                <span className={`relative z-10 h-4 w-4 rounded-full border-[3px] ${
                  s.passed ? "border-emerald-500 bg-emerald-500" : isNext ? "border-[#0b3d91] bg-white" : "border-slate-300 bg-white"}`} />
              </Rail>
              <span className="flex min-w-0 flex-1 items-center gap-3 border-b border-slate-100 py-3 pr-4">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {s.name} <span className="text-xs text-slate-500">{s.code}</span>
                  </span>
                  <span className="block text-xs text-slate-600">
                    {s.seq === mineSeq && <b className="text-amber-800">Your station · </b>}
                    Sched {[s.sched_arr, s.sched_dep].filter(Boolean).map(hhmm).join("–")}
                  </span>
                </span>
                <span className="text-right">
                  <Time iso={point.value} className="block font-semibold" />
                  <span className="mt-0.5 flex justify-end"><DelayChip min={point.delay_min} /></span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Rail({ top, bottom, children }) {
  const color = (part) => (part === "done" ? "bg-emerald-500" : part === "todo" ? "bg-slate-200" : "bg-transparent");
  return (
    <span className="relative flex w-12 shrink-0 items-center justify-center" aria-hidden>
      <span className={`absolute left-1/2 top-0 h-1/2 w-1 -translate-x-1/2 ${color(top)}`} />
      <span className={`absolute bottom-0 left-1/2 h-1/2 w-1 -translate-x-1/2 ${color(bottom)}`} />
      {children}
    </span>
  );
}
