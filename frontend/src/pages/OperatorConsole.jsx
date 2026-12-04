// Operator: the run console. One big button for the next thing that happens,
// estimates with an impact preview before saving, and the full trail.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth";
import { addMinutes, ago, fromIstInput, hhmm, newId, toIstInput, usePoll } from "../lib";
import { StopHistorySheet, Trail } from "../components/history";
import { ArchivedNote, Card, DelayAt, DelayChip, ErrorNote, Layout, Sheet, SourceBadge, Spinner, Time } from "../components/ui";

const REASONS = [
  "Signal / track occupied", "Speed restriction", "Waiting for crossing / precedence", "Loco or coach issue",
  "Weather / fog", "Extra halt (passengers, medical)", "Making up time", "Other",
];

function nextAction(stops) {
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (i > 0 && s.arr.source !== "ACTUAL") return { stop: s, kind: "arr" };
    if (s.sched_dep && s.dep.source !== "ACTUAL") return { stop: s, kind: "dep" };
  }
  return null;
}

const label = (kind, name) => (kind === "arr" ? `Arrived at ${name}` : `Departed from ${name}`);
const changedText = (n) => (n ? `${n} expected time${n === 1 ? "" : "s"} updated` : "no other times changed");

export default function OperatorConsole() {
  const { id } = useParams();
  const { call } = useAuth();
  const run = usePoll(() => call(`/api/runs/${id}`), [id]);
  const trail = usePoll(() => call(`/api/runs/${id}/trail`), [id], 8000);
  const [tab, setTab] = useState("stations");
  const [sheet, setSheet] = useState(null);          // {stop, kind, mode: estimate|actual|correct}
  const [historyStop, setHistoryStop] = useState(null);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const v = run.data;
  const action = useMemo(() => (v ? nextAction(v.stops) : null), [v]);

  async function send(body, doneText) {
    setBusy(true);
    setError(null);
    try {
      const res = await call(`/api/operator/runs/${id}/events`, { method: "POST", body: { client_event_id: newId(), ...body } });
      if (res.run) run.setData(res.run);
      trail.reload();
      setToast(`${doneText} · ${changedText(res.changes?.length || 0)}`);
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (run.loading && !v) return <Layout><Spinner /></Layout>;
  if (run.error && !v) return <Layout><ErrorNote error={run.error} /></Layout>;

  const firstOpen = v.stops.findIndex((s) => !s.passed);
  const done = v.stops.filter((s) => s.passed);
  const upcoming = v.stops.filter((s) => !s.passed);
  const archived = v.status === "ARCHIVED";   // demo restarted: read-only
  const reviews = archived ? [] : v.stops.flatMap((s) => ["arr", "dep"].filter((k) => s[k].needs_review).map((k) => ({ stop: s, kind: k })));

  return (
    <Layout>
      <Link to="/operator" className="text-sm text-[#0b3d91]">← My trains</Link>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{v.train.number} · {v.train.name}</h1>
          <div className="text-slate-600">{v.position}</div>
          <div className="text-xs text-slate-500">
            {v.last_update ? <>Last update {ago(v.last_update.at)} by {v.last_update.by}</> : "No updates yet"}
          </div>
        </div>
        <DelayAt min={v.delay_min} at={v.delay_at} big />
      </div>

      {/* Floats over the page so the big button never moves under the operator's thumb. */}
      {toast && (
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-40 mx-auto max-w-md px-4">
          <div className="rounded-xl bg-emerald-600 px-4 py-3 font-medium text-white shadow-lg">✅ {toast}</div>
        </div>
      )}
      <div className="mt-3"><ErrorNote error={error} /></div>

      {/* Needs review: an earlier estimate has become impossible */}
      {reviews.map(({ stop, kind }) => (
        <Card key={`${stop.seq}${kind}`} className="mt-3 border-orange-300 bg-orange-50">
          <div className="font-semibold text-orange-900">⚠️ Your estimate for {kind === "arr" ? "arrival at" : "departure from"} {stop.name} is no longer possible</div>
          <div className="text-sm text-orange-900">
            You said <b className="tabular">{hhmm(stop[kind].override_value)}</b>; based on the latest times the system now expects{" "}
            <b className="tabular">{hhmm(stop[kind].value)}</b>.
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => send({ event_type: "CONFIRM", kind, stop_seq: stop.seq }, `Accepted ${hhmm(stop[kind].value)} for ${stop.name}`)}
              className="rounded-lg bg-orange-600 px-3 py-1.5 text-sm font-semibold text-white">Accept {hhmm(stop[kind].value)}</button>
            <button onClick={() => setSheet({ stop, kind, mode: "estimate" })} className="rounded-lg border border-orange-400 px-3 py-1.5 text-sm">Enter a new estimate</button>
          </div>
        </Card>
      ))}

      {/* The one big button */}
      {archived ? <ArchivedNote to="/operator" label="Open today's run" /> : action ? (
        <div className="mt-4">
          <button disabled={busy}
            onClick={() => send({ event_type: "ACTUAL", kind: action.kind, stop_seq: action.stop.seq }, `${label(action.kind, action.stop.name)} at ${hhmm(new Date().toISOString())}`)}
            className="w-full rounded-2xl bg-[#0b3d91] px-5 py-5 text-left text-white shadow-lg active:scale-[0.99] disabled:opacity-60">
            <div className="text-xs uppercase tracking-wider text-white/70">Tap when it happens</div>
            <div className="text-2xl font-bold">{action.kind === "arr" ? "🛬" : "🛫"} {label(action.kind, action.stop.name).toUpperCase()}</div>
            <div className="text-sm text-white/80">
              Records the time now · expected <span className="tabular">{hhmm(action.stop[action.kind].value)}</span>
            </div>
          </button>
          <button onClick={() => setSheet({ stop: action.stop, kind: action.kind, mode: "actual" })}
            className="mt-2 text-sm text-[#0b3d91] underline">It happened at a different time…</button>
        </div>
      ) : (
        <Card className="mt-4 bg-emerald-50 text-emerald-900">🏁 Journey complete. Thank you!</Card>
      )}

      <div className="mb-3 mt-6 flex gap-2">
        {[["stations", "Upcoming stations"], ["trail", "Trail (who changed what)"]].map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === k ? "bg-[#0b3d91] text-white" : "border bg-white"}`}>{t}</button>
        ))}
      </div>

      {tab === "trail" ? <Card><Trail items={trail.data} /></Card> : (
        <>
          <Card className="p-0">
            {upcoming.map((s, i) => (
              <StationRow key={s.seq} stop={s} isNext={i === 0 && firstOpen >= 0} busy={busy} readOnly={archived}
                onEdit={(kind) => setSheet({ stop: s, kind, mode: "estimate" })}
                onConfirm={(kind) => send({ event_type: "CONFIRM", kind, stop_seq: s.seq }, `Confirmed ${s.name} ${hhmm(s[kind].value)}`)}
                onHistory={() => setHistoryStop(s)} />
            ))}
          </Card>
          {done.length > 0 && (
            <div className="mt-4">
              <button onClick={() => setShowDone(!showDone)} className="text-sm font-medium text-slate-600">
                {showDone ? "▼" : "▶"} Completed stations ({done.length})
              </button>
              {showDone && (
                <Card className="mt-2 p-0">
                  {done.map((s) => (
                    <div key={s.seq} className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2 text-sm">
                      <button onClick={() => setHistoryStop(s)} className="text-left font-medium">{s.name}</button>
                      <div className="flex items-center gap-3">
                        {s.arr.value && <span>arr <b className="tabular">{hhmm(s.arr.value)}</b></span>}
                        {s.dep.value && <span>dep <b className="tabular">{hhmm(s.dep.value)}</b></span>}
                        {!archived && (
                          <button onClick={() => setSheet({ stop: s, kind: s.dep.value ? "dep" : "arr", mode: "correct" })}
                            className="rounded border px-2 py-0.5 text-xs">Correct</button>
                        )}
                      </div>
                    </div>
                  ))}
                </Card>
              )}
            </div>
          )}
        </>
      )}

      {sheet && (
        <EditSheet runId={id} sheet={sheet} stops={v.stops} onClose={() => setSheet(null)}
          onSaved={(res, text) => {
            if (res.run) run.setData(res.run);
            trail.reload();
            setToast(`${text} · ${changedText(res.changes?.length || 0)}`);
            setSheet(null);
          }} />
      )}
      <StopHistorySheet runId={id} stop={historyStop} onClose={() => setHistoryStop(null)} />
    </Layout>
  );
}

function StationRow({ stop: s, isNext, busy, readOnly, onEdit, onConfirm, onHistory }) {
  return (
    <div className={`border-b border-slate-100 px-4 py-3 ${isNext ? "bg-blue-50/50" : ""}`}>
      <div className="flex items-center justify-between">
        <button onClick={onHistory} className="text-left">
          <span className="font-semibold">{s.name}</span> <span className="text-xs text-slate-400">{s.code}</span>
          <span className="ml-2 text-xs text-[#0b3d91] underline">history</span>
        </button>
      </div>
      <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {["arr", "dep"].map((kind) => {
          const p = s[kind];
          const sched = kind === "arr" ? s.sched_arr : s.sched_dep;
          if (!sched) return <div key={kind} className="hidden sm:block" />;
          const happened = p.source === "ACTUAL";
          return (
            <div key={kind} className="rounded-lg bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{kind === "arr" ? "Arrival" : "Departure"} · sched {hhmm(sched)}</span>
                <SourceBadge point={p} />
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Time iso={p.value} className="text-xl font-bold" />
                  <DelayChip min={p.delay_min} />
                </span>
                {!happened && !readOnly && (
                  <span className="flex gap-1">
                    {p.source !== "OPERATOR" && (
                      <button disabled={busy} onClick={() => onConfirm(kind)} title="The calculated time looks right"
                        aria-label={`Confirm ${kind === "arr" ? "arrival at" : "departure from"} ${s.name} ${hhmm(p.value)}`}
                        className="rounded-lg border px-2 py-1 text-sm">✓</button>
                    )}
                    <button onClick={() => onEdit(kind)} aria-label={`Edit ${kind === "arr" ? "arrival at" : "departure from"} ${s.name}`}
                      className="rounded-lg bg-[#0b3d91] px-3 py-1 text-sm font-medium text-white">Edit</button>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EditSheet({ runId, sheet, stops, onClose, onSaved }) {
  const { call } = useAuth();
  const { stop, mode } = sheet;
  const [kind, setKind] = useState(sheet.kind);
  const start = mode === "estimate" ? stop[kind].value : mode === "correct" ? stop[kind].value : new Date().toISOString();
  const [value, setValue] = useState(toIstInput(start));
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const clientId = useRef(newId());

  const eventType = mode === "estimate" ? "OVERRIDE" : "ACTUAL";
  const needsReason = mode !== "actual";
  const body = { event_type: eventType, kind, stop_seq: stop.seq, value_time: fromIstInput(value), reason: reason || null };

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        // Preview needs a reason to pass validation; the real reason is required on save.
        const res = await call(`/api/operator/runs/${runId}/preview`, {
          method: "POST", body: { ...body, reason: reason || "preview" },
        });
        setPreview(res);
        setError(null);
      } catch (e) {
        setPreview(null);
        setError(e);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, kind]);

  async function save() {
    setSaving(true);
    try {
      const res = await call(`/api/operator/runs/${runId}/events`, { method: "POST", body: { ...body, client_event_id: clientId.current } });
      const what = mode === "estimate" ? "Estimate saved" : mode === "correct" ? "Correction saved" : "Recorded";
      onSaved(res, `${what}: ${stop.name} ${hhmm(body.value_time)}`);
    } catch (e) {
      setError(e);
    } finally {
      setSaving(false);
    }
  }

  const title = mode === "estimate" ? `New estimate · ${stop.name}` : mode === "correct" ? `Correct a recorded time · ${stop.name}` : `Record actual time · ${stop.name}`;
  const changes = preview?.changes || [];
  // Where the knock-on effect stops (spare time in the timetable absorbs it from there on).
  const lastChanged = changes.reduce((m, c) => Math.max(m, c.seq), stop.seq);
  const unaffectedFrom = changes.length > 0 ? stops.find((s) => s.seq > lastChanged) : null;
  const earliest = error?.detail?.earliest;
  return (
    <Sheet open title={title} onClose={onClose}>
      {mode !== "actual" && stop.sched_arr && stop.sched_dep && (
        <div className="mb-3 flex gap-2">
          {["arr", "dep"].map((k) => (
            <button key={k} onClick={() => { setKind(k); setValue(toIstInput(stop[k].value)); }}
              disabled={mode === "estimate" && stop[k].source === "ACTUAL"}
              className={`rounded-full px-3 py-1 text-sm disabled:opacity-40 ${kind === k ? "bg-[#0b3d91] text-white" : "bg-slate-100"}`}>
              {k === "arr" ? "Arrival" : "Departure"}
            </button>
          ))}
        </div>
      )}
      {mode === "estimate" && (
        <div className="mb-2 text-sm text-slate-600">
          Currently expected <b className="tabular">{hhmm(stop[kind].value)}</b> ({stop[kind].source === "OPERATOR" ? "your estimate" : "calculated"})
        </div>
      )}
      <label className="block text-sm font-medium">Time (IST)</label>
      <input type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)}
        className="mt-1 w-full rounded-lg border px-3 py-2 text-lg tabular" />
      {mode === "estimate" && (
        <div className="mt-2 flex flex-wrap gap-2">
          {[-5, 5, 10, 15, 30].map((n) => (
            <button key={n} onClick={() => setValue(toIstInput(addMinutes(fromIstInput(value), n)))}
              className="rounded-full border px-3 py-1 text-sm">{n > 0 ? `+${n}` : n} min</button>
          ))}
        </div>
      )}

      <label className="mt-4 block text-sm font-medium">Reason {needsReason ? "(required)" : "(optional)"}</label>
      <select value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2">
        <option value="">Choose a reason…</option>
        {(mode === "correct" ? ["Typed the wrong time", "Tapped too late", "Tapped by mistake", "Other"] : REASONS).map((r) => <option key={r}>{r}</option>)}
      </select>

      <div className="mt-4 rounded-xl bg-slate-50 p-3">
        <div className="mb-1 text-sm font-semibold">Impact before you save</div>
        {error ? (
          <>
            <ErrorNote error={error} />
            {earliest && (
              <button onClick={() => setValue(toIstInput(earliest))}
                className="mt-2 rounded-lg border border-[#0b3d91] bg-white px-3 py-1.5 text-sm font-medium text-[#0b3d91]">
                Use the earliest possible time ({hhmm(earliest)})
              </button>
            )}
          </>
        ) : !preview ? <div className="text-sm text-slate-500">Calculating…</div> : changes.length === 0 ? (
          <div className="text-sm text-slate-600">No other times change.</div>
        ) : (
          <>
            <div className="text-sm text-slate-700">{changes.length} expected time{changes.length > 1 ? "s" : ""} will change:</div>
            <ul className="mt-1 max-h-40 space-y-0.5 overflow-y-auto text-sm">
              {changes.map((c, i) => (
                <li key={i} className="flex justify-between">
                  <span>{c.station} {c.kind === "arr" ? "arr" : "dep"}</span>
                  <span className="tabular">{hhmm(c.before)} → <b>{hhmm(c.after)}</b></span>
                </li>
              ))}
            </ul>
            {unaffectedFrom && (
              <div className="mt-2 text-xs text-slate-600">
                Times from <b>{unaffectedFrom.name}</b> onwards stay the same: the timetable has spare time to absorb this.
              </div>
            )}
          </>
        )}
      </div>

      <button onClick={save} disabled={saving || !!error || !preview || (needsReason && !reason)}
        className="mt-4 w-full rounded-xl bg-[#0b3d91] py-3 font-semibold text-white disabled:opacity-50">
        {saving ? "Saving…" : needsReason && !reason ? "Choose a reason to save" : "Save"}
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">Nothing is ever overwritten. Every change is kept in the trail with your name.</p>
    </Sheet>
  );
}
