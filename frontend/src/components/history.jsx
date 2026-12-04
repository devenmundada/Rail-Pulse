// "How did this time change?" for one station, and the full trail of a run.
import { useEffect, useState } from "react";
import { useAuth } from "../auth";
import { ago, hhmm } from "../lib";
import { DelayChip, ErrorNote, Sheet, SourceBadge, Spinner, Time } from "./ui";

function causeSentence(c) {
  if (!c) return "Planned in the timetable";
  const what = c.kind === "arr" ? "arrival at" : "departure from";
  if (c.type === "ACTUAL") return `${c.by} recorded ${what} ${c.station} at ${hhmm(c.value)}`;
  if (c.type === "OVERRIDE") return `${c.by} estimated ${what} ${c.station} at ${hhmm(c.value)}`;
  return `${c.by} confirmed the ${what} ${c.station}`;
}

export function StopHistorySheet({ runId, stop, onClose }) {
  const { call } = useAuth();
  const [kind, setKind] = useState("arr");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!stop) return;
    setKind(stop.sched_arr ? "arr" : "dep");
  }, [stop]);

  useEffect(() => {
    if (!stop) return;
    let live = true;   // ignore a slow answer for a station/kind the user already left
    setData(null);
    setError(null);
    call(`/api/runs/${runId}/stops/${stop.seq}/history?kind=${kind}`)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e));
    return () => { live = false; };
  }, [runId, stop, kind, call]);

  if (!stop) return null;
  const revs = data?.revisions || [];
  const first = revs[0];
  const last = revs[revs.length - 1];
  // Count real time changes only (a revision can also just change the source, e.g. timetable -> estimated).
  const moved = revs.filter((r, i) => i > 0 && r.eta !== revs[i - 1].eta).length;
  return (
    <Sheet open title={`How the plan changed · ${stop.name}`} onClose={onClose}>
      <div className="mb-3 flex gap-2">
        {stop.sched_arr && (
          <button onClick={() => setKind("arr")} className={`rounded-full px-3 py-1 text-sm ${kind === "arr" ? "bg-[#0b3d91] text-white" : "bg-slate-100"}`}>Arrival</button>
        )}
        {stop.sched_dep && (
          <button onClick={() => setKind("dep")} className={`rounded-full px-3 py-1 text-sm ${kind === "dep" ? "bg-[#0b3d91] text-white" : "bg-slate-100"}`}>Departure</button>
        )}
      </div>
      <ErrorNote error={error} />
      {!data ? <Spinner /> : (
        <>
          {first && last && (
            <div className="mb-4 rounded-xl bg-slate-50 p-3 text-sm">
              Planned <b className="tabular">{hhmm(data.scheduled)}</b> →{" "}
              {last.source === "ACTUAL" ? "actual" : "now expected"} <b className="tabular">{hhmm(last.eta)}</b>{" "}
              <DelayChip min={last.delay_min} /> ·{" "}
              {moved === 0 ? "no change so far" : `changed ${moved} time${moved === 1 ? "" : "s"}`}
            </div>
          )}
          <ol className="relative ml-2 border-l-2 border-slate-200">
            {revs.map((r, i) => (
              <li key={i} className="mb-4 ml-4">
                <span className={`absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full ${i === revs.length - 1 ? "bg-[#0b3d91]" : "bg-slate-300"}`} />
                <div className="flex flex-wrap items-center gap-2">
                  <Time iso={r.eta} className="text-lg font-bold" />
                  <DelayChip min={r.delay_min} />
                  <SourceBadge point={{ source: r.source, needs_review: r.needs_review }} />
                </div>
                <div className="text-sm text-slate-600">{causeSentence(r.cause)}</div>
                {r.cause?.reason && <div className="text-sm italic text-slate-500">“{r.cause.reason}”</div>}
                <div className="text-xs text-slate-400">changed at {hhmm(r.at)} · {ago(r.at)}</div>
              </li>
            ))}
          </ol>
        </>
      )}
    </Sheet>
  );
}

const TYPE_LABEL = {
  ACTUAL: (e) => `${e.is_correction ? "Corrected " : "Recorded "}${e.kind === "arr" ? "arrival at" : "departure from"} ${e.station}`,
  OVERRIDE: (e) => `Estimated ${e.kind === "arr" ? "arrival at" : "departure from"} ${e.station}`,
  CONFIRM: (e) => `Confirmed the system's ${e.kind === "arr" ? "arrival" : "departure"} time at ${e.station}`,
};

export function Trail({ items }) {
  const [open, setOpen] = useState(null);
  if (!items) return <Spinner />;
  if (!items.length) return <p className="py-6 text-center text-slate-500">No updates yet. The timetable is shown.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((e) => (
        <li key={e.id} className="py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-medium">
                {TYPE_LABEL[e.type](e)}
                {e.value && <span className="tabular"> · {hhmm(e.value)}</span>}
                {e.is_correction && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-900">correction</span>}
              </div>
              {e.reason && <div className="text-sm italic text-slate-600">“{e.reason}”</div>}
              <div className="text-xs text-slate-500">
                by <b>{e.by.name}</b> · {hhmm(e.at)} · {ago(e.at)}
              </div>
            </div>
            {e.impact.length > 0 && (
              <button onClick={() => setOpen(open === e.id ? null : e.id)} className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs">
                {e.impact.length} time{e.impact.length > 1 ? "s" : ""} updated {open === e.id ? "▲" : "▼"}
              </button>
            )}
          </div>
          {open === e.id && (
            <ul className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-slate-50 p-2 text-xs sm:grid-cols-3">
              {e.impact.map((c, i) => (
                <li key={i}>
                  {c.station} {c.kind === "arr" ? "arr" : "dep"} → <b className="tabular">{hhmm(c.eta)}</b>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
