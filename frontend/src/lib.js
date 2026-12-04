// Small shared helpers: API calls, auth storage, time formatting, polling.
import { useCallback, useEffect, useRef, useState } from "react";

// ───────────── auth storage ─────────────
const KEY = "railpulse.session";

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: session lives in memory only */
  }
}

// ───────────── API ─────────────
export class ApiError extends Error {
  constructor(status, message, detail) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export async function api(path, { method = "GET", body, token } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data.detail;
    let message = "Something went wrong. Please try again.";
    if (typeof d === "string") message = d;
    else if (d && typeof d.message === "string") message = d.message;
    else if (Array.isArray(d) && d[0]?.msg) message = d[0].msg;
    throw new ApiError(res.status, message, d);
  }
  return data;
}

export function newId() {
  return (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random()}`;
}

// ───────────── time (all display in Indian Standard Time) ─────────────
const TZ = "Asia/Kolkata";
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ });
const dayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
const dateKeyFmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TZ });

export function hhmm(iso) {
  return iso ? timeFmt.format(new Date(iso)) : "--:--";
}

export function dayLabel(iso) {
  if (!iso) return "";
  const d = dateKeyFmt.format(new Date(iso));
  const today = dateKeyFmt.format(new Date());
  const tomorrow = dateKeyFmt.format(new Date(Date.now() + 86400000));
  if (d === today) return "";
  if (d === tomorrow) return "tomorrow";
  return dayFmt.format(new Date(iso));
}

export function ago(iso) {
  if (!iso) return "";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min ago`;
}

// "2026-12-04T21:15" in IST for <input type="datetime-local">
export function toIstInput(iso) {
  const d = new Date(iso || Date.now());
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
      hour12: false, timeZone: TZ,
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  const hour = p.hour === "24" ? "00" : p.hour;
  return `${p.year}-${p.month}-${p.day}T${hour}:${p.minute}`;
}

// The input value is IST wall-clock time; send it with the +05:30 offset.
export function fromIstInput(value) {
  return value ? new Date(`${value}:00+05:30`).toISOString() : null;
}

export function addMinutes(iso, n) {
  return new Date(new Date(iso).getTime() + n * 60000).toISOString();
}

// ───────────── polling hook ─────────────
export function usePoll(fetcher, deps = [], everyMs = 5000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const reload = useCallback(async () => {
    try {
      const d = await fetchRef.current();
      setData(d);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    reload();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, everyMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, loading, reload, setData };
}
