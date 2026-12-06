import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Download, FileSpreadsheet, Undo2, UploadCloud, X } from "lucide-react";
import { api, errorText } from "../api";
import { formatDateTime } from "../format";

const ROW_STYLE = {
  valid: "bg-emerald-500/20 text-emerald-400",
  imported: "bg-emerald-500/20 text-emerald-400",
  invalid: "bg-red-500/20 text-red-400",
  duplicate: "bg-slate-600/40 text-slate-300",
  skipped: "bg-slate-600/40 text-slate-300",
};
const OK_STATUSES = ["valid", "imported"];
const MAX_DRAWN = 200;
const MAX_BYTES = 2 * 1024 * 1024;

const COLS = [
  ["full_name", true], ["phone", true], ["email"], ["gender"], ["date_of_birth"],
  ["address"], ["emergency_contact"], ["membership_plan"], ["start_date"],
  ["end_date"], ["amount_paid"], ["payment_method"],
];

const fmtSize = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);

function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=@]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadErrorRows(batch) {
  const bad = batch.rows.filter((r) => r.status === "invalid");
  const header = [...COLS.map(([c]) => c), "error_reason"];
  const lines = [header.join(",")];
  bad.forEach((r) => {
    const cells = COLS.map(([c]) => csvCell(r.data?.[c]));
    cells.push(csvCell(r.errors.join("; ")));
    lines.push(cells.join(","));
  });
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `import_errors_${batch.filename.replace(/\.[^.]+$/, "")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

function Stepper({ step }) {
  const steps = ["Upload file", "Review & fix rows", "Confirm import"];
  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const current = n === step;
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                done || current ? "bg-emerald-500 text-slate-900" : "bg-slate-700 text-slate-400"
              }`}
            >
              {done ? <Check size={14} /> : n}
            </span>
            <span className={current ? "font-medium text-slate-100" : "text-slate-400"}>{label}</span>
            {n < steps.length && <span className="mx-1 h-px w-6 bg-slate-700" />}
          </li>
        );
      })}
    </ol>
  );
}

function Pill({ tone, children }) {
  const tones = {
    green: "bg-emerald-500/15 text-emerald-400",
    gray: "bg-slate-600/40 text-slate-300",
    red: "bg-red-500/15 text-red-400",
  };
  return <span className={`rounded-full px-3 py-1 text-sm font-medium ${tones[tone]}`}>{children}</span>;
}

function Dropzone({ file, onFile, onError }) {
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);

  function take(f) {
    if (!f) return;
    if (!/\.(csv|xlsx)$/i.test(f.name)) return onError("Please choose a .csv or .xlsx file.");
    if (f.size > MAX_BYTES) return onError("That file is over 2 MB. Split it into smaller files.");
    onError("");
    onFile(f);
  }

  if (file) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4">
        <div className="flex items-center gap-3">
          <FileSpreadsheet size={28} className="text-emerald-400" />
          <div>
            <p className="font-medium text-slate-100">{file.name}</p>
            <p className="text-xs text-slate-400">{fmtSize(file.size)}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onFile(null)}
          aria-label="Remove file"
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-slate-100"
        >
          <X size={18} />
        </button>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files[0]);
      }}
      className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
        over ? "border-emerald-400 bg-emerald-500/10" : "border-slate-600 hover:border-emerald-500/60 hover:bg-slate-800/60"
      }`}
    >
      <UploadCloud size={32} className="text-emerald-400" />
      <p className="text-slate-200">Drag &amp; drop your .csv or .xlsx file here, or click to browse</p>
      <p className="text-xs text-slate-500">Up to 2,000 rows and 2 MB</p>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.xlsx"
        className="hidden"
        onChange={(e) => {
          take(e.target.files[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export default function Import() {
  const [batch, setBatch] = useState(null);
  const [ignored, setIgnored] = useState([]);
  const [history, setHistory] = useState(null);
  const [file, setFile] = useState(null);
  const [filter, setFilter] = useState("problems");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(() => {
    try {
      return localStorage.getItem("gym-import-history-open") === "1";
    } catch {
      return false;
    }
  });

  function toggleHistory() {
    const next = !historyOpen;
    setHistoryOpen(next);
    try {
      localStorage.setItem("gym-import-history-open", next ? "1" : "0");
    } catch {
      // Storage can be blocked; the list still works, it just forgets.
    }
  }

  useEffect(() => {
    let cancelled = false;
    api("/imports/")
      .then((result) => !cancelled && setHistory(result.results))
      .catch((err) => !cancelled && setError(errorText(err)));
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function upload(event) {
    event.preventDefault();
    if (!file) return;
    setError("");
    setNotice("");
    setBusy(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const result = await api("/imports/", { method: "POST", body: form });
      setIgnored(result.ignored_columns || []);
      setBatch(result);
      setFilter(result.invalid_count + result.duplicate_count > 0 ? "problems" : "all");
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function openBatch(id) {
    setError("");
    try {
      const detail = await api(`/imports/${id}/`);
      setIgnored([]);
      setBatch(detail);
      setFilter(detail.status === "completed" ? "all" : "problems");
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function confirm() {
    if (!window.confirm(`Import ${batch.valid_count} member(s) into your gym?`)) return;
    setError("");
    setBusy(true);
    try {
      const result = await api(`/imports/${batch.id}/confirm/`, { method: "POST" });
      setBatch(result);
      setFilter("all");
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function undo(item) {
    const ok = window.confirm(
      `Undo “${item.filename}”?\n\nThe ${item.imported_count} imported members will be deactivated, their memberships cancelled and their payments voided. Nothing is deleted. This only works within 24 hours and if none of them have checked in or paid since.`,
    );
    if (!ok) return;
    setError("");
    setNotice("");
    try {
      await api(`/imports/${item.id}/undo/`, { method: "POST" });
      setNotice(`Import “${item.filename}” was undone.`);
      setBatch(null);
      setFile(null);
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    }
  }

  function startOver() {
    setBatch(null);
    setFile(null);
    setIgnored([]);
    setError("");
  }

  // ---- Stage 1: upload -------------------------------------------------
  if (batch === null) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold text-emerald-400">Import members</h1>
        {error && <p className="text-sm text-red-400">{error}</p>}
        {notice && <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">{notice}</p>}

        <section className="space-y-5 rounded-2xl bg-slate-800/50 p-6">
          <Stepper step={1} />
          <p className="text-slate-300">
            Bring your existing members in from a spreadsheet. You review everything first, and
            nothing is saved until you confirm.
          </p>

          <div className="space-y-3">
            <a
              href="/api/imports/template/"
              className="inline-block rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
            >
              Download the template (CSV)
            </a>
            <div>
              <p className="mb-2 text-xs uppercase tracking-wide text-slate-500">
                Column names must match exactly (* required)
              </p>
              <div className="flex flex-wrap gap-2">
                {COLS.map(([name, required]) => (
                  <span
                    key={name}
                    className={`rounded-md px-2 py-1 font-mono text-xs ${
                      required ? "bg-emerald-500/15 text-emerald-400" : "bg-slate-700/70 text-slate-300"
                    }`}
                  >
                    {name}
                    {required ? "*" : ""}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-xs text-slate-500">
              A membership is created only when both <b>membership_plan</b> and <b>start_date</b> are filled.
              Money needs <b>amount_paid</b> and a <b>payment_method</b> (cash, upi, bank transfer). Dates can be
              2026-11-30 or 30-11-2026. A member whose phone already exists is skipped and never changed.
            </p>
          </div>

          <form onSubmit={upload} className="space-y-3">
            <Dropzone file={file} onFile={setFile} onError={setError} />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!file || busy}
                className="whitespace-nowrap rounded-lg bg-emerald-500 px-5 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
              >
                {busy ? "Checking..." : "Upload and check"}
              </button>
            </div>
          </form>
        </section>

        <section>
          <h2>
            <button
              type="button"
              onClick={toggleHistory}
              aria-expanded={historyOpen}
              className="flex w-full items-center justify-between rounded-xl border border-slate-700 px-5 py-4 text-left transition-colors duration-150 hover:bg-slate-800"
            >
              <span className="flex items-center gap-3">
                <span className="text-sm font-semibold uppercase text-slate-400">Earlier imports</span>
                <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                  {history ? history.length : 0}
                </span>
              </span>
              <ChevronDown
                size={20}
                className={`text-slate-400 transition-transform duration-200 ${historyOpen ? "rotate-180" : ""}`}
              />
            </button>
          </h2>

          {historyOpen && (
            <div className="mt-4">
              {history === null ? (
                <p className="text-slate-400">Loading...</p>
              ) : history.length === 0 ? (
                <p className="text-slate-400">No imports yet.</p>
              ) : (
                <ul className="space-y-2">
                  {history.map((item) => (
                    <li key={item.id} className="rounded-2xl bg-slate-800/50 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="font-medium">
                            {item.filename}
                            {item.undone_at && (
                              <span className="ml-2 rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-400">
                                Undone
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDateTime(item.created_at)}
                            {item.created_by_name ? ` · by ${item.created_by_name}` : ""}
                          </p>
                          <button
                            type="button"
                            onClick={() => openBatch(item.id)}
                            className="text-left text-sm text-slate-300 hover:text-emerald-400 hover:underline"
                          >
                            {item.status === "completed"
                              ? `${item.imported_count} imported · ${item.duplicate_count} skipped · ${item.invalid_count} errors`
                              : `Preview only · ${item.valid_count} ready · ${item.duplicate_count} skipped · ${item.invalid_count} errors`}
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.can_undo && (
                            <button
                              type="button"
                              onClick={() => undo(item)}
                              className="flex items-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-1 text-sm text-red-400 hover:bg-red-500/10"
                            >
                              <Undo2 size={14} /> Undo import
                            </button>
                          )}
                          <button
                            onClick={() => openBatch(item.id)}
                            className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800"
                          >
                            View
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ---- Stage 2 and 3: preview or result --------------------------------
  const completed = batch.status === "completed";
  const warningCount = batch.rows.filter((row) => row.warnings.length > 0).length;
  const rows = batch.rows.filter((row) => {
    if (filter === "all") return true;
    if (filter === "valid") return OK_STATUSES.includes(row.status);
    return !OK_STATUSES.includes(row.status);
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-emerald-400">{batch.filename}</h1>
          <p className="text-sm text-slate-400">
            {batch.undone_at
              ? "This import was undone."
              : completed
                ? "Import completed."
                : "Preview only: nothing has been saved yet."}
          </p>
        </div>
        <button onClick={startOver} className="text-sm text-slate-400 hover:underline">
          {completed ? "Import another file" : "Choose a different file"}
        </button>
      </div>

      <Stepper step={completed ? 3 : 2} />

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        {completed ? (
          <Pill tone="green">Imported ({batch.imported_count})</Pill>
        ) : (
          <Pill tone="green">Ready to import ({batch.valid_count})</Pill>
        )}
        <Pill tone="gray">Skipped duplicates ({batch.duplicate_count})</Pill>
        <Pill tone="red">Errors to fix ({batch.invalid_count})</Pill>
        <span className="text-sm text-slate-500">{batch.total_rows} rows in file</span>
      </div>

      {ignored.length > 0 && (
        <p className="text-sm text-amber-400">Ignored columns: {ignored.join(", ")}</p>
      )}
      {!completed && warningCount > 0 && (
        <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-400">
          {warningCount} row(s) will be imported <b>without a membership</b> because the plan or the
          start date is missing.
        </p>
      )}

      {!completed && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={confirm}
              disabled={busy || batch.valid_count === 0}
              className="whitespace-nowrap rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
            >
              {busy ? "Importing..." : `Import ${batch.valid_count} valid row(s)`}
            </button>
            {batch.invalid_count > 0 && (
              <button
                onClick={() => downloadErrorRows(batch)}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
              >
                <Download size={15} /> Download {batch.invalid_count} error row(s)
              </button>
            )}
          </div>
          <p className="text-sm text-slate-400">
            Invalid and duplicate rows are skipped. Existing members are never changed. You can import
            the valid rows now, then fix the error rows in Excel and upload them again.
          </p>
        </div>
      )}
      {completed && (
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/members" className="text-emerald-400 hover:underline">
            View members
          </Link>
          {batch.can_undo && (
            <button
              type="button"
              onClick={() => undo(batch)}
              className="flex items-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-1 text-sm text-red-400 hover:bg-red-500/10"
            >
              <Undo2 size={14} /> Undo import
            </button>
          )}
        </div>
      )}

      <div className="flex gap-2 text-sm">
        {[
          ["problems", "Needs attention"],
          ["valid", completed ? "Imported" : "Valid"],
          ["all", "All rows"],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            className={`rounded-lg px-3 py-1 ${
              filter === value ? "bg-emerald-500/20 text-emerald-400" : "text-slate-400 hover:bg-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="text-slate-400">Nothing to show here.</p>
      ) : (
        <ul className="space-y-2">
          {rows.slice(0, MAX_DRAWN).map((row) => (
            <li key={row.row} className="rounded-2xl bg-slate-800/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    <span className="mr-2 text-sm text-slate-500">Row {row.row}</span>
                    {row.data.full_name || "(no name)"}
                  </p>
                  <p className="text-sm text-slate-400">{row.data.phone || "(no phone)"}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${ROW_STYLE[row.status]}`}>
                  {row.status}
                </span>
              </div>
              {row.errors.map((message) => (
                <p key={message} className="mt-2 text-sm text-red-400">
                  {message}
                </p>
              ))}
              {row.warnings.map((message) => (
                <p key={message} className="mt-2 text-sm text-amber-400">
                  {message}
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
      {rows.length > MAX_DRAWN && (
        <p className="text-sm text-slate-500">
          Showing the first {MAX_DRAWN} of {rows.length} rows. The counts above cover the whole file.
        </p>
      )}
    </div>
  );
}