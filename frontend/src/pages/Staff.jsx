import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Mail,
  MoreHorizontal,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCog,
  UserX,
  X,
  Zap,
} from "lucide-react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import Field from "../components/Field";

/* ---------- small helpers ---------- */

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-400 focus:outline-none";

const ROLE_LABEL = { receptionist: "Receptionist", trainer: "Trainer" };
const ROLE_BADGE = {
  receptionist: "bg-blue-500/10 text-blue-400",
  trainer: "bg-violet-500/10 text-violet-300",
};

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function lastLogin(value) {
  if (!value) return "Never logged in";
  const d = new Date(value);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const now = new Date();
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `Today, ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function initials(name) {
  const letters = (name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  return letters || "?";
}

// The part after the @ for instant logins, made from the gym code (for example tns-8124.gym).
function domainFor(code) {
  const clean = String(code || "gym")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-");
  return `${clean}.gym`;
}

function buildLoginId(typed, code) {
  const value = typed.trim().toLowerCase().replace(/\s+/g, "");
  if (!value) return "";
  if (value.includes("@")) return value;
  return `${value}@${domainFor(code)}`;
}

// Password generator: 10 characters, no look-alike letters (no 0/O, 1/l/I), always letters and digits.
const LOWER = "abcdefghjkmnpqrstuvwxyz";
const UPPER = "ACDEFGHJKLMNPQRTUVWXY";
const DIGITS = "346789";

function randomInt(max) {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return bytes[0] % max;
}

function pick(chars) {
  return chars[randomInt(chars.length)];
}

function generatePassword() {
  const chars = [pick(UPPER), pick(UPPER), pick(DIGITS), pick(DIGITS), pick(DIGITS)];
  while (chars.length < 10) chars.push(pick(LOWER + UPPER + DIGITS));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/* ---------- reusable pieces ---------- */

function Modal({ title, onClose, busy = false, children }) {
  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-[#253349] bg-[#151f30] p-6 shadow-2xl sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

function ConfirmModal({ title, message, confirmLabel, danger, busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel} busy={busy}>
      <p className="mt-3 text-sm text-slate-400">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${
            danger
              ? "bg-red-500 text-white hover:bg-red-400"
              : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
          }`}
        >
          {busy ? "Working..." : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

// Password box with an eye (show/hide), a Generate button and a Copy button.
function PasswordField({ label, value, onChange }) {
  const id = useId();
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!value) return;
    if (await copyText(value)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  function generate() {
    onChange(generatePassword());
    setShow(true);
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-300">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          required
          type={show ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          className={`${inputClass} pr-10`}
        />
        <button
          type="button"
          onClick={() => setShow((current) => !current)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-100"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">Not too common, not only digits.</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={generate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
          >
            <Sparkles size={13} /> Generate
          </button>
          <button
            type="button"
            onClick={copy}
            disabled={!value}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}

// A small "•••" menu. It is drawn on top of the page so the table never clips it.
function RowMenu({ items, disabled, label }) {
  const buttonRef = useRef(null);
  const [pos, setPos] = useState(null);

  useEffect(() => {
    if (!pos) return undefined;
    const close = () => setPos(null);
    function onKey(event) {
      if (event.key === "Escape") close();
    }
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [pos]);

  function toggle() {
    if (pos) {
      setPos(null);
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    const menuHeight = items.length * 40 + 16;
    const top =
      rect.bottom + menuHeight > window.innerHeight ? rect.top - menuHeight - 4 : rect.bottom + 4;
    setPos({ top, right: window.innerWidth - rect.right });
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={Boolean(pos)}
        className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
      >
        <MoreHorizontal size={18} />
      </button>
      {pos &&
        createPortal(
          <>
            <div className="fixed inset-0 z-40" onMouseDown={() => setPos(null)} />
            <div
              role="menu"
              style={{ top: pos.top, right: pos.right }}
              className="fixed z-50 w-60 rounded-xl border border-[#253349] bg-[#151f30] p-1.5 shadow-xl"
            >
              {items.map((item) =>
                item.divider ? (
                  <div key={item.key} className="my-1 h-px bg-[#253349]" />
                ) : (
                  <button
                    key={item.key}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPos(null);
                      item.onClick();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-800 ${
                      item.danger ? "text-red-400" : "text-slate-200"
                    }`}
                  >
                    <item.Icon size={16} className="shrink-0" />
                    {item.label}
                  </button>
                )
              )}
            </div>
          </>,
          document.body
        )}
    </>
  );
}

// A card whose header opens and closes it. The choice is remembered in the browser.
function Collapsible({ id, title, count, defaultOpen = true, children }) {
  const storageKey = `gym-staff-${id}-open`;
  const [open, setOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved === null ? defaultOpen : saved !== "0";
    } catch {
      return defaultOpen;
    }
  });

  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {
      // Storage can be blocked; the section still works, it just forgets.
    }
  }

  return (
    <section>
      <h2>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700 px-5 py-4 text-left transition-colors duration-150 hover:bg-slate-800"
        >
          <span className="flex items-center gap-3 text-lg font-semibold text-slate-100">
            {title}
            {count !== undefined && (
              <span className="rounded-full bg-slate-700/60 px-2 py-0.5 text-xs font-medium text-slate-300">
                {count}
              </span>
            )}
          </span>
          <ChevronDown
            size={20}
            className={`shrink-0 text-slate-400 transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </h2>
      {open && <div className="mt-4">{children}</div>}
    </section>
  );
}

/* ---------- role permissions ---------- */

const ROLE_INFO = [
  {
    name: "Owner",
    summary: "Full access",
    can: [
      "Everything the others can do",
      "Revenue, Settings and billing details",
      "Staff, import and export",
      "Void payments, cancel plans",
    ],
    cannot: [],
  },
  {
    name: "Receptionist",
    summary: "Front desk",
    can: [
      "Check members in",
      "Add and renew members",
      "Collect payments, send receipts",
      "Manage plans, assign trainers",
      "Send WhatsApp reminders",
    ],
    cannot: [
      "Void payments or cancel plans",
      "Change Settings, see revenue",
      "Import, export or manage staff",
    ],
  },
  {
    name: "Trainer",
    summary: "Floor and workouts",
    can: ["See only their assigned members", "Build workout plans"],
    cannot: [
      "Check members in",
      "See payments, dues or revenue",
      "Add members or change plans",
    ],
  },
];

function RolePermissions() {
  const storageKey = "gym-staff-roles-open";
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === "1";
    } catch {
      return false;
    }
  });

  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {
      // Storage can be blocked; the panel still works.
    }
  }

  return (
    <section className="rounded-xl border border-slate-700">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-5 py-3 text-left hover:bg-slate-800"
      >
        <span className="flex items-center gap-2.5 text-sm font-medium text-slate-200">
          <Info size={16} className="text-emerald-400" />
          What can each role see and do?
        </span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-slate-400 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <div className="grid gap-4 border-t border-slate-700 p-5 md:grid-cols-3">
          {ROLE_INFO.map((role) => (
            <div key={role.name}>
              <p className="flex items-center gap-2 font-semibold text-slate-100">
                <ShieldCheck size={16} className="text-emerald-400" />
                {role.name}
                <span className="text-xs font-normal text-slate-500">{role.summary}</span>
              </p>
              <ul className="mt-3 space-y-1.5">
                {role.can.map((text) => (
                  <li key={text} className="flex gap-2 text-sm text-slate-300">
                    <Check size={15} className="mt-0.5 shrink-0 text-emerald-400" />
                    {text}
                  </li>
                ))}
                {role.cannot.map((text) => (
                  <li key={text} className="flex gap-2 text-sm text-slate-500">
                    <X size={15} className="mt-0.5 shrink-0 text-red-400/70" />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------- Add staff modal ---------- */

function AddStaffModal({ gymCode, onClose, onChanged }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [loginPart, setLoginPart] = useState("");
  const [password, setPassword] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [role, setRole] = useState("receptionist");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  const loginId = buildLoginId(loginPart, gymCode);
  const typedHasAt = loginPart.includes("@");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await api("/staff/create/", {
          method: "POST",
          body: { full_name: name.trim(), email: loginId, password, role },
        });
        setCreated({ loginId, password, name: name.trim() });
      } else {
        await api("/staff/invitations/", {
          method: "POST",
          body: { email: inviteEmail.trim(), role },
        });
        setCreated({ invited: inviteEmail.trim() });
      }
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyCredentials() {
    const text = `Login ID: ${created.loginId}\nPassword: ${created.password}`;
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  if (created) {
    return (
      <Modal title={created.invited ? "Invitation sent" : "Staff account created"} onClose={onClose}>
        {created.invited ? (
          <p className="mt-3 text-sm text-slate-400">
            An email with an acceptance link was sent to{" "}
            <span className="text-slate-200">{created.invited}</span>. The link works for 72 hours.
            You can track it under Invitations.
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm text-slate-400">
              Give these to <span className="text-slate-200">{created.name}</span> now. The password
              cannot be shown again later (you can set a new one from the ••• menu).
            </p>
            <dl className="mt-4 space-y-3 rounded-xl border border-slate-700 bg-slate-800/60 p-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Login ID</dt>
                <dd className="mt-0.5 break-all font-medium text-slate-100">{created.loginId}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Password</dt>
                <dd className="mt-0.5 break-all font-mono font-medium text-slate-100">
                  {created.password}
                </dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={copyCredentials}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copied" : "Copy login ID and password"}
            </button>
          </>
        )}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Done
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Add staff" onClose={onClose} busy={busy}>
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-700 bg-slate-800/60 p-1">
        {[
          { key: "login", label: "Instant login", Icon: Zap },
          { key: "invite", label: "Email invite", Icon: Mail },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => {
              setMode(key);
              setError("");
            }}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              mode === key
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-slate-400">
        {mode === "login"
          ? "No email inbox needed. You choose the login ID and the password."
          : "Sends an acceptance link to their own email. They choose their own password."}
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={submit} className="mt-4 space-y-4">
        {mode === "login" ? (
          <>
            <Field
              label="Full name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="For example Priya Patil"
            />
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-300">Login ID</span>
              <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800 focus-within:border-emerald-400">
                <input
                  required
                  value={loginPart}
                  onChange={(event) => setLoginPart(event.target.value)}
                  placeholder="reception1"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Login ID"
                  className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
                {!typedHasAt && (
                  <span className="shrink-0 pr-3 text-sm text-slate-500">
                    @{domainFor(gymCode)}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {loginId ? (
                  <>
                    They will sign in with{" "}
                    <span className="break-all text-slate-300">{loginId}</span>
                  </>
                ) : (
                  "Type just the first part. The rest is added for you."
                )}
              </p>
            </div>
            <PasswordField label="Password" value={password} onChange={setPassword} />
          </>
        ) : (
          <Field
            label="Email address"
            type="email"
            required
            value={inviteEmail}
            onChange={(event) => setInviteEmail(event.target.value)}
            placeholder="staff@example.com"
          />
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-300">Role</label>
          <select value={role} onChange={(event) => setRole(event.target.value)} className={inputClass}>
            <option value="receptionist">Receptionist</option>
            <option value="trainer">Trainer</option>
          </select>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy
              ? mode === "login"
                ? "Creating..."
                : "Sending..."
              : mode === "login"
                ? "Create account"
                : "Send invitation"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Reset password modal ---------- */

function ResetPasswordModal({ person, onClose }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/staff/members/${person.id}/reset-password/`, {
        method: "POST",
        body: { password },
      });
      setDone(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyCredentials() {
    const text = `Login ID: ${person.email}\nPassword: ${password}`;
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  if (done) {
    return (
      <Modal title="Password changed" onClose={onClose}>
        <p className="mt-3 text-sm text-slate-400">
          Give the new password to <span className="text-slate-200">{person.full_name}</span>.
        </p>
        <dl className="mt-4 space-y-3 rounded-xl border border-slate-700 bg-slate-800/60 p-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Login ID</dt>
            <dd className="mt-0.5 break-all font-medium text-slate-100">{person.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">New password</dt>
            <dd className="mt-0.5 break-all font-mono font-medium text-slate-100">{password}</dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={copyCredentials}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "Copied" : "Copy login ID and password"}
        </button>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Done
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={`Reset password for ${person.full_name}`} onClose={onClose} busy={busy}>
      <p className="mt-3 text-sm text-slate-400">
        Choose a new password. Their old password stops working at once.
      </p>
      {error && (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}
      <form onSubmit={submit} className="mt-4 space-y-4">
        <PasswordField label="New password" value={password} onChange={setPassword} />
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Change password"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- the page ---------- */

export default function Staff() {
  const { session } = useAuth();
  const gymCode = session?.gym?.code;

  const [staff, setStaff] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [staffData, invitationData] = await Promise.all([
        api("/staff/members/"),
        api("/staff/invitations/"),
      ]);
      setStaff(staffData);
      setInvitations(invitationData);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function runAction(id, request, okMessage) {
    setActionId(id);
    setError("");
    setSuccess("");
    try {
      await request();
      setSuccess(okMessage);
      await loadData(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setActionId(null);
      setConfirm(null);
    }
  }

  function runConfirmed() {
    if (!confirm) return;
    if (confirm.kind === "revoke") {
      runAction(
        `m-${confirm.member.id}`,
        () => api(`/staff/members/${confirm.member.id}/`, { method: "DELETE" }),
        `${confirm.member.full_name} can no longer log in.`
      );
    } else if (confirm.kind === "role") {
      runAction(
        `m-${confirm.member.id}`,
        () =>
          api(`/staff/members/${confirm.member.id}/`, {
            method: "PATCH",
            body: { role: confirm.role },
          }),
        `${confirm.member.full_name} is now a ${ROLE_LABEL[confirm.role].toLowerCase()}.`
      );
    } else if (confirm.kind === "invite") {
      runAction(
        `i-${confirm.invitation.id}`,
        () => api(`/staff/invitations/${confirm.invitation.id}/`, { method: "DELETE" }),
        "Invitation cancelled."
      );
    }
  }

  function confirmText() {
    if (!confirm) return null;
    if (confirm.kind === "revoke") {
      return {
        title: `Revoke access for ${confirm.member.full_name}?`,
        message:
          "They will not be able to log in any more. Payments and check-ins they recorded stay in your records.",
        confirmLabel: "Revoke access",
        danger: true,
        busy: actionId === `m-${confirm.member.id}`,
      };
    }
    if (confirm.kind === "role") {
      const toTrainer = confirm.role === "trainer";
      return {
        title: `Change ${confirm.member.full_name} to ${ROLE_LABEL[confirm.role]}?`,
        message: toTrainer
          ? "They will lose the front desk screens (check-in, payments) and see only the members assigned to them."
          : "They will get the front desk screens: check-in, members and payments. They will no longer be limited to assigned members.",
        confirmLabel: `Make ${ROLE_LABEL[confirm.role]}`,
        danger: false,
        busy: actionId === `m-${confirm.member.id}`,
      };
    }
    return {
      title: "Cancel this invitation?",
      message: `The link sent to ${confirm.invitation.email} will stop working.`,
      confirmLabel: "Cancel invitation",
      danger: true,
      busy: actionId === `i-${confirm.invitation.id}`,
    };
  }

  const activeCount = staff.filter((member) => member.is_active).length;
  const sortedStaff = [...staff].sort((a, b) => Number(b.is_active) - Number(a.is_active));
  const pending = invitations.filter(
    (invitation) => !invitation.accepted_at && new Date(invitation.expires_at) > new Date()
  ).length;
  const accepted = invitations.filter((invitation) => invitation.accepted_at).length;
  const expired = invitations.length - pending - accepted;
  const confirmInfo = confirmText();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Staff</h1>
          <p className="mt-1 text-sm text-slate-400">
            Add and manage your gym's receptionists and trainers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSuccess("");
            setAddOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          <Plus size={16} /> Add staff
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {success}
        </div>
      )}

      {/* Staff members: always open */}
      <section className="bg-slate-800/50">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="flex items-center gap-3 text-lg font-semibold text-slate-100">
            Staff members
            <span className="rounded-full bg-slate-700/60 px-2 py-0.5 text-xs font-medium text-slate-300">
              {activeCount}
            </span>
          </h2>
          <button
            type="button"
            onClick={() => loadData()}
            disabled={loading}
            aria-label="Refresh staff list"
            title="Refresh"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {loading ? (
          <div className="space-y-3 px-5 pb-5">
            {[0, 1, 2].map((row) => (
              <div key={row} className="skeleton h-14 rounded-lg" />
            ))}
          </div>
        ) : staff.length === 0 ? (
          <div className="px-5 pb-8 pt-2 text-center text-slate-400">
            <p>No staff yet.</p>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              <Plus size={15} /> Add your first staff member
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-700">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Staff member</th>
                  <th className="px-3 py-3 font-medium">Role</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Last login</th>
                  <th className="w-14 px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {sortedStaff.map((member) => {
                  const busy = actionId === `m-${member.id}`;
                  const otherRole = member.role === "trainer" ? "receptionist" : "trainer";
                  return (
                    <tr key={member.id} className={member.is_active ? "" : "opacity-60"}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-300">
                            {initials(member.full_name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-100">
                              {member.full_name}
                            </p>
                            <p className="truncate text-xs text-slate-400">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs ${
                            ROLE_BADGE[member.role] || "bg-slate-700 text-slate-300"
                          }`}
                        >
                          {ROLE_LABEL[member.role] || member.role}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs ${
                            member.is_active
                              ? "bg-emerald-500/10 text-emerald-400"
                              : "bg-slate-700 text-slate-400"
                          }`}
                        >
                          {member.is_active ? "Active" : "Access revoked"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-300">{lastLogin(member.last_login)}</td>
                      <td className="px-3 py-3 text-right">
                        {member.is_active && (
                          <RowMenu
                            label={`Actions for ${member.full_name}`}
                            disabled={busy}
                            items={[
                              {
                                key: "reset",
                                label: "Reset password",
                                Icon: KeyRound,
                                onClick: () => setResetTarget(member),
                              },
                              {
                                key: "role",
                                label: `Change role to ${ROLE_LABEL[otherRole]}`,
                                Icon: UserCog,
                                onClick: () =>
                                  setConfirm({ kind: "role", member, role: otherRole }),
                              },
                              { key: "line", divider: true },
                              {
                                key: "revoke",
                                label: "Revoke access",
                                Icon: UserX,
                                danger: true,
                                onClick: () => setConfirm({ kind: "revoke", member }),
                              },
                            ]}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="rounded-lg bg-slate-800/50 p-3 text-sm text-slate-400">
        What each role can do is set by the owner in Settings, under Roles &amp; Access.
      </p>

      {/* Invitations */}
      <Collapsible id="invitations" title="Invitations" count={invitations.length}>
        {loading ? (
          <p className="py-6 text-center text-slate-400">Loading invitations...</p>
        ) : invitations.length === 0 ? (
          <div className="rounded-xl border border-slate-800 p-6 text-center text-slate-400">
            No invitations yet. Use Add staff, then Email invite.
          </div>
        ) : (
          <div className="space-y-3">
            {invitations.map((invitation) => {
              const isAccepted = Boolean(invitation.accepted_at);
              const isExpired = !isAccepted && new Date(invitation.expires_at) <= new Date();
              return (
                <div
                  key={invitation.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-medium text-slate-100">{invitation.email}</p>
                    <p className="mt-1 text-xs capitalize text-slate-400">{invitation.role}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Expires: {formatDate(invitation.expires_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        isAccepted
                          ? "bg-emerald-500/10 text-emerald-400"
                          : isExpired
                            ? "bg-amber-500/10 text-amber-400"
                            : "bg-blue-500/10 text-blue-400"
                      }`}
                    >
                      {isAccepted ? "Accepted" : isExpired ? "Expired" : "Pending"}
                    </span>
                    {!isAccepted && (
                      <button
                        type="button"
                        onClick={() => setConfirm({ kind: "invite", invitation })}
                        disabled={actionId === `i-${invitation.id}`}
                        className="text-sm text-red-400 hover:text-red-300 disabled:opacity-50"
                      >
                        {actionId === `i-${invitation.id}` ? "Working..." : "Revoke"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-slate-500">
              {pending} pending · {accepted} accepted · {expired} expired
            </p>
          </div>
        )}
      </Collapsible>

      {addOpen && (
        <AddStaffModal
          gymCode={gymCode}
          onClose={() => setAddOpen(false)}
          onChanged={() => loadData(true)}
        />
      )}
      {resetTarget && (
        <ResetPasswordModal person={resetTarget} onClose={() => setResetTarget(null)} />
      )}
      {confirmInfo && (
        <ConfirmModal
          {...confirmInfo}
          onConfirm={runConfirmed}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
