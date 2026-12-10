import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  CircleCheck,
  CircleX,
  Gift,
  Maximize2,
  MessageCircle,
  Trash2,
  TriangleAlert,
  Users,
  X,
  Zap,
} from "lucide-react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import { formatDateTime, formatMoney } from "../format";
import { whatsappLink } from "../whatsapp";
import CameraScanner from "../components/CameraScanner";
import useScannerFocus from "../components/useScannerFocus";
import CardModeToggle from "../components/CardModeToggle";
import CheckInHistory from "../components/CheckInHistory";

const CARD = {
  ok: { box: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300", Icon: CircleCheck },
  warn: { box: "border-amber-500/40 bg-amber-500/10 text-amber-300", Icon: TriangleAlert },
  blocked: { box: "border-red-500/40 bg-red-500/10 text-red-300", Icon: CircleX },
  error: { box: "border-red-500/40 bg-red-500/10 text-red-300", Icon: CircleX },
};

const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
const todayKey = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local
const deniedKey = () => `gym-denied-${todayKey()}`;
const FLOOR_MINUTES = 90;
const PASS = /^GM-/i; // member passes (QR / barcode) always start with GM-
const PASS_FULL = /^(GM-)?[0-9a-f]{24}$/i; // a whole code, even if the scanner dropped the "GM-"

// A short beep after a scan: high = welcome, low = denied. Sound is optional.
function beep(good) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.frequency.value = good ? 880 : 220;
    osc.connect(ctx.destination);
    osc.onended = () => ctx.close();
    osc.start();
    osc.stop(ctx.currentTime + (good ? 0.12 : 0.4));
  } catch {
    /* no sound available: the card is still shown */
  }
}

function readDenied() {
  try {
    return Number(localStorage.getItem(deniedKey()) || 0);
  } catch {
    return 0;
  }
}
function bumpDenied() {
  const next = readDenied() + 1;
  try {
    localStorage.setItem(deniedKey(), String(next));
  } catch {
    /* storage unavailable: the count just stays on screen */
  }
  return next;
}

function initials(name) {
  return (name || "?").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

function ago(iso) {
  if (!iso) return "earlier today";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const h = Math.floor(mins / 60);
  return `${h}h ${mins % 60}m ago`;
}

function Pill({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-sm">
      <Icon size={15} className="text-emerald-400" />
      <span className="text-slate-400">{label}</span>
      <span className="font-semibold text-slate-100">{value}</span>
    </div>
  );
}

// The text that goes into the WhatsApp chat. The receptionist reads it and presses Send.
function progressMessage(member, loyalty, gymName) {
  const { cp_balance, ready_tier, next_tier } = loyalty;
  let text = `Hi ${member.full_name}, you now have ${cp_balance} CP at ${gymName}.`;
  if (ready_tier) {
    text += ` Your ${ready_tier.name} coupon (${ready_tier.discount_percent}% off your next renewal) is ready to use!`;
  }
  if (next_tier) {
    const visits = next_tier.visits_needed
      ? ` (about ${next_tier.visits_needed} more check-ins)`
      : "";
    text += ` Only ${next_tier.cp_needed} CP more${visits} to unlock ${next_tier.discount_percent}% off.`;
  }
  return text;
}

// The CP part of the result card: what was earned, progress, and a ready reward.
function LoyaltyPanel({ outcome, gymName, kiosk }) {
  const { loyalty, claimed, member } = outcome;

  // Second check-in on the same day: the server refused it, so no CP was given.
  if (claimed) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
        <span className="rounded-full bg-slate-700/70 px-3 py-1 text-sm text-slate-300">
          Daily CP already claimed
        </span>
        {typeof member?.cp_balance === "number" && (
          <span className="text-sm text-slate-300">Balance: {member.cp_balance} CP</span>
        )}
      </div>
    );
  }

  if (!loyalty || !loyalty.enabled) return null;

  const { awarded, promo_title, cp_balance, ready_tier, next_tier } = loyalty;
  const percent = next_tier
    ? Math.max(0, Math.min(100, Math.round((cp_balance / next_tier.cp_required) * 100)))
    : 0;
  const link =
    !kiosk && (ready_tier || next_tier)
      ? whatsappLink(member.phone, progressMessage(member, loyalty, gymName))
      : null;

  return (
    <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        {awarded > 0 && (
          <span
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${
              promo_title ? "bg-amber-500/20 text-amber-300" : "bg-emerald-500/20 text-emerald-300"
            }`}
          >
            <Zap size={14} />
            {promo_title ? `${promo_title}: +${awarded} CP earned!` : `+${awarded} CP`}
          </span>
        )}
        <span className="text-sm text-slate-300">Balance: {cp_balance} CP</span>
      </div>

      {ready_tier && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-500/15 px-3 py-2 text-sm font-semibold text-amber-300">
          <Gift size={16} className="shrink-0" />
          Reward Ready: {ready_tier.cp_required} CP ({ready_tier.discount_percent}% Renewal Coupon
          Available)
        </p>
      )}

      {next_tier && (
        <div className="space-y-1.5">
          <div
            className="h-2 overflow-hidden rounded-full bg-slate-700"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Progress to the next coupon"
          >
            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-sm text-slate-300">
            {cp_balance} / {next_tier.cp_required} CP ·{" "}
            {next_tier.visits_needed
              ? `${next_tier.visits_needed} more check-in${next_tier.visits_needed === 1 ? "" : "s"}`
              : `${next_tier.cp_needed} CP to go`}{" "}
            to unlock {next_tier.discount_percent}% OFF
          </p>
        </div>
      )}

      {link && (
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/60 px-3 py-1.5 text-sm font-medium text-emerald-300 hover:bg-emerald-500/10"
        >
          <MessageCircle size={15} />
          WhatsApp Progress
        </a>
      )}
    </div>
  );
}

export default function CheckIn() {
  const { session } = useAuth();
  const isOwner = session.role === "owner";
  const gymName = session.gym?.name || "our gym";
  const inputRef = useRef(null);
    useScannerFocus(inputRef, true);
  const seen = useRef({}); // member id -> member, so recent rows can show plan and dues

  const [kiosk, setKiosk] = useState(false);
  const [cardMode, setCardMode] = useState(() => { try { return localStorage.getItem("gym-card-mode") === "1"; } catch { return false; } });
  const toggleCard = () => setCardMode((on) => { try { localStorage.setItem("gym-card-mode", on ? "0" : "1"); } catch { /* storage unavailable */ } return !on; });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [outcome, setOutcome] = useState(null); // { kind, title, detail, member, loyalty?, claimed? }
  const [busyId, setBusyId] = useState(null);
  const [recent, setRecent] = useState(null);
  const [todayCount, setTodayCount] = useState(null);
  const [denied, setDenied] = useState(readDenied);
  const [confirmId, setConfirmId] = useState(null);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");

  // Wait until the person stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    // A pass code is not a name: never send it to the member search.
    if (query.length < 2 || PASS.test(query) || cardMode) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    const params = new URLSearchParams({ search: query, is_active: "true" });
    api(`/members/?${params}`)
      .then((result) => {
        if (cancelled) return;
        const list = result.results.slice(0, 8);
        list.forEach((m) => (seen.current[m.id] = m));
        setMatches(list);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [query, cardMode]);

  useEffect(() => {
    let cancelled = false;
    api("/attendance/")
      .then((result) => {
        if (!cancelled) setRecent(result.results);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    api(`/attendance/?date=${todayKey()}`)
      .then((result) => {
        if (!cancelled) setTodayCount(result.count);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reload]);

  // In kiosk mode the result card clears itself so the next person sees a clean screen.
  useEffect(() => {
    if (!kiosk || !outcome) return;
    const timer = setTimeout(() => setOutcome(null), 8000);
    return () => clearTimeout(timer);
  }, [kiosk, outcome]);

  useEffect(
    () => () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    },
    [],
  );

  function enterKiosk() {
    setKiosk(true);
    setOutcome(null);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function exitKiosk() {
    setKiosk(false);
    setOutcome(null);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  function lastCheckIn(memberId) {
    return recent?.find((r) => r.member === memberId || r.member_id === memberId);
  }

  // Manual check-in: pass a member. Scanned pass: pass null and the token (the server finds the member).
  async function checkIn(member, override = false, token = null) {
    if (busyId) return;
    setError("");
    setBusyId(member ? member.id : "scan");
    if (member) seen.current[member.id] = member;
    if (token) {
      // Clear the box now, so the next scan is never glued onto this one.
      setSearch("");
      setQuery("");
      setMatches([]);
    }
    try {
      const result = token
        ? await api("/attendance/scan/", { method: "POST", body: { token } })
        : await api("/attendance/", {
            method: "POST",
            body: { member: member.id, override },
          });
      if (token) {
        member = result.member;
        seen.current[member.id] = member;
      }
      const plan = result.membership;
      const loyalty = result.loyalty || null;
      const due = kiosk ? 0 : Number(member.pending_due || 0);
      if (!plan) {
        setOutcome({
          kind: "warn",
          member,
          loyalty,
          title: "Allowed",
          detail: "No active plan · recorded",
        });
      } else {
        const soon = plan.days_left <= 7;
        const left =
          plan.days_left === 0 ? "Expires today" : soon ? `Expires in ${days(plan.days_left)}` : `${days(plan.days_left)} left`;
        const parts = [`${plan.plan_name} plan`];
        if (due > 0) parts.push(`${formatMoney(due)} dues pending`);
        parts.push(left);
        const kind = due > 0 || soon ? "warn" : "ok";
        setOutcome({
          kind,
          member,
          loyalty,
          title: kind === "ok" ? "Access Granted" : "Allowed",
          detail: parts.join(" · "),
        });
      }
      if (token) beep(true);
      setSearch("");
      setQuery("");
      setMatches([]);
      setReload((n) => n + 1);
    } catch (err) {
      const code = err.data?.code;
      if (code === "unknown_pass") {
        setOutcome({
          kind: "error",
          member: null,
          title: "Pass not recognised",
          detail: kiosk
            ? "Please see the front desk"
            : "This QR, barcode or card does not belong to a member of this gym."
        });
        setDenied(bumpDenied());
        beep(false);
        return;
      }
      // A refused scan still tells us whose pass it was.
      member = member || err.data?.member || null;
      if (code === "already_checked_in") {
        const earlier = lastCheckIn(member.id);
        setOutcome({
          kind: "warn",
          member,
          claimed: true,
          title: "Already checked in",
          detail: ago(earlier?.checked_in_at),
        });
      } else if (code === "no_active_subscription" || code === "plan_expired") {
        const sub = member.current_subscription;
        const why = sub && sub.days_left < 0 ? `Plan expired ${days(-sub.days_left)} ago` : "No active plan";
        setOutcome({
          kind: "blocked",
          member,
          title: "Access Denied", hard: code === "plan_expired",
          detail: kiosk ? `${why} · Please see the front desk` : why,
        });
        setDenied(bumpDenied());
        if (token) beep(false);
      } else {
        setOutcome({
          kind: "error",
          member,
          title: code === "card_mode_off" ? "Card check-in is off" : "Something went wrong",
          detail: err.data?.detail || errorText(err),
        });
      }
    } finally {
      setBusyId(null);
      inputRef.current?.focus();
    }
  }

  // A USB scanner types the code and presses Enter. A GM- pass is scanned; otherwise
  // check in when exactly one member matches the typed name or phone.
  async function onEnter(e) {
    if (e.key !== "Enter" && !(e.key === "Tab" && /^(GM-)?[0-9a-f]{24}$/i.test(e.currentTarget.value.trim()))) return;
    e.preventDefault();
    const q = search.trim();
    if (q.length < 2 || busyId) return;
    if (PASS.test(q) || PASS_FULL.test(q) || cardMode) {
      checkIn(null, false, q);
      return;
    }
    try {
      const params = new URLSearchParams({ search: q, is_active: "true" });
      const result = await api(`/members/?${params}`);
      if (result.results.length === 1) checkIn(result.results[0]);
      else if (result.results.length === 0)
        setOutcome({ kind: "error", member: null, title: "Not found", detail: "No active member matches." });
      else setError("More than one member matches. Pick one from the list.");
    } catch (err) {
      setError(errorText(err));
    }
  }

  function admitAnyway() {
    const { member } = outcome;
    if (window.confirm(`Admit ${member.full_name} without an active subscription? This will be recorded.`)) {
      checkIn(member, true);
    }
  }

  async function removeCheckIn(item) {
    setError("");
    setConfirmId(null);
    try {
      await api(`/attendance/${item.id}/`, { method: "DELETE" });
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    }
  }

  function rowInfo(item) {
    const m = seen.current[item.member ?? item.member_id];
    return {
      sub: item.current_subscription ?? m?.current_subscription ?? null,
      due: Number(item.pending_due ?? m?.pending_due ?? 0),
    };
  }

  const onFloor = recent
    ? recent.filter((i) => Date.now() - new Date(i.checked_in_at).getTime() < FLOOR_MINUTES * 60000).length
    : null;

  const card = outcome ? CARD[outcome.kind] : null;

  const content = (
    <div className={`mx-auto space-y-6 ${kiosk ? "max-w-3xl" : "max-w-2xl"}`}>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-emerald-400">
          {kiosk ? "Welcome! Check in here" : "Check-in"}
        </h1>
        {kiosk ? (
          <button
            onClick={exitKiosk}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
          >
            <X size={15} /> Exit kiosk
          </button>
        ) : (
          <button
            onClick={enterKiosk}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
          >
            <Maximize2 size={15} /> Open Kiosk Mode
          </button>
        )}
      </div>

      {!kiosk && (
        <div className="flex flex-wrap gap-2">
          <Pill icon={Users} label="Checked in today" value={todayCount ?? "–"} />
          <Pill icon={Activity} label={`On floor (last ${FLOOR_MINUTES} min)`} value={onFloor ?? "–"} />
          <Pill icon={CircleX} label="Denied today" value={denied} />
        </div>
      )}

{error && <p className="text-sm text-red-400">{error}</p>}
      {!kiosk && <CardModeToggle on={cardMode} onToggle={toggleCard} />}

      <div className="space-y-3">
        <input
          ref={inputRef}
          type="search"
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={onEnter}
placeholder={cardMode ? "Tap a card on the reader" : kiosk ? "Type your name or phone number" : "Type a name or phone number, or scan a pass"}
          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-lg text-slate-100 placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
        />
        {!kiosk && <CameraScanner onCode={(code) => checkIn(null, false, code)} />}
        {outcome && (
          <div className={`rounded-2xl border p-5 ${card.box}`}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <card.Icon size={40} className="shrink-0" />
                <div>
                  {outcome.member && <p className="text-sm opacity-80">{outcome.member.full_name}</p>}
                  <p className="text-2xl font-bold">{outcome.title}</p>
                  <p className="text-base">{outcome.detail}</p>
                </div>
              </div>
              {outcome.kind === "blocked" && !kiosk && (
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/members/${outcome.member.id}?renew=1`}
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400"
                  >
                    Renew Now
                  </Link>
                  <button
                    onClick={admitAnyway} hidden={outcome.hard}
                    className="rounded-lg border border-red-400 px-4 py-2 text-sm hover:bg-red-500/10"
                  >
                    Admit anyway
                  </button>
                </div>
              )}
            </div>
            <LoyaltyPanel outcome={outcome} gymName={gymName} kiosk={kiosk} />
          </div>
        )}

{!cardMode && query.length >= 2 && !PASS.test(query) && matches.length === 0 && (
          <p className="text-sm text-slate-400">No active member matches.</p>
        )}
        <ul className="space-y-2">
          {matches.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-slate-800/50 p-4"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-slate-200">
                  {initials(member.full_name)}
                </span>
                <div>
                  <p className="font-semibold">{member.full_name}</p>
                  <p className="text-sm text-slate-400">{member.phone}</p>
                </div>
              </div>
              <button
                onClick={() => checkIn(member)}
                disabled={busyId === member.id}
                className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
              >
                {busyId === member.id ? "..." : "Check in"}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase text-slate-400">Recent check-ins</h2>
        {recent === null ? (
          <p className="text-slate-400">Loading...</p>
        ) : recent.length === 0 ? (
          <p className="text-slate-400">No check-ins yet.</p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {recent.map((item) => {
              const { sub, due } = rowInfo(item);
              const tag = !sub
                ? null
                : sub.days_left < 0
                  ? { text: "Expired", cls: "bg-red-500/15 text-red-400" }
                  : sub.days_left <= 7
                    ? { text: `${sub.plan_name} · ${days(sub.days_left)} left`, cls: "bg-amber-500/15 text-amber-400" }
                    : { text: sub.plan_name, cls: "bg-emerald-500/15 text-emerald-400" };
              return (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-slate-200">
                      {initials(item.member_name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.member_name}</p>
                      <p className="text-sm text-slate-400">{formatDateTime(item.checked_in_at)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {tag && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tag.cls}`}>{tag.text}</span>}
                    {!kiosk && due > 0 && (
                      <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-400">
                        {formatMoney(due)} due
                      </span>
                    )}
                    {item.was_override && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-400">
                        Override
                      </span>
                    )}
                    {isOwner && !kiosk &&
                      (confirmId === item.id ? (
                        <span className="flex items-center gap-1 text-xs">
                          <span className="text-slate-400">Remove?</span>
                          <button
                            onClick={() => removeCheckIn(item)}
                            className="rounded-md bg-red-500/15 px-2 py-1 font-semibold text-red-400 hover:bg-red-500/25"
                          >
                            Yes
                          </button>
                          <button
                            onClick={() => setConfirmId(null)}
                            className="rounded-md px-2 py-1 text-slate-400 hover:text-slate-200"
                          >
                            No
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => setConfirmId(item.id)}
                          title="Remove this check-in"
                          aria-label={`Remove check-in for ${item.member_name}`}
                          className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 size={16} />
                        </button>
                      ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {!kiosk && <CheckInHistory />}
    </div>
  );

  return kiosk ? (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#0b1120] p-6">{content}</div>
  ) : (
    content
  );
}