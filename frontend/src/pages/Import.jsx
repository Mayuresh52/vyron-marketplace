import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { api, errorText } from "../api";
import { formatDateTime } from "../format";

const ROW_STYLE = {
  valid: "bg-emerald-500/20 text-emerald-400",
  imported: "bg-emerald-500/20 text-emerald-400",
  invalid: "bg-red-500/20 text-red-400",
  duplicate: "bg-amber-500/20 text-amber-400",
  skipped: "bg-amber-500/20 text-amber-400",
};
const OK_STATUSES = ["valid", "imported"];
const MAX_DRAWN = 200;

function Stat({ label, value, tone = "text-slate-100" }) {
  return (
    <div className="rounded-2xl bg-slate-800/50 p-4">
      <p className={`text-2xl font-bold ${tone}`}>{value}</p>
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}

export default function Import() {
  const [batch, setBatch] = useState(null); // the import being reviewed
  const [ignored, setIgnored] = useState([]);
  const [history, setHistory] = useState(null);
  const [file, setFile] = useState(null);
  const [filter, setFilter] = useState("problems");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
      .then((result) => {
        if (!cancelled) setHistory(result.results);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function upload(event) {
    event.preventDefault();
    if (!file) return;
    setError("");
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

        <section className="space-y-4 rounded-2xl bg-slate-800/50 p-6">
          <p className="text-slate-300">
            Bring your existing members in from a spreadsheet. You review everything
            first, and nothing is saved until you confirm.
          </p>
          <a
            href="/api/imports/template/"
            className="inline-block rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
          >
            Download the template (CSV)
          </a>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-400">
            <li>Only <b>full_name</b> and <b>phone</b> are required. Up to 2,000 rows and 2 MB, as .csv or .xlsx.</li>
            <li>A membership is created only when <b>both</b> the plan and the start date are filled in.</li>
            <li>Money needs <b>amount_paid</b>, a <b>payment_method</b> (cash, upi, bank transfer) and a start date, which is used as the payment date.</li>
            <li>Dates can be 2026-11-30 or 30-11-2026.</li>
            <li>A member whose phone already exists is skipped and never changed.</li>
          </ul>

          <form onSubmit={upload} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setFile(e.target.files[0] ?? null)}
              className="w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-700 file:px-3 file:py-2 file:text-slate-100"
            />
            <button
              type="submit"
              disabled={!file || busy}
              className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
            >
              {busy ? "Checking..." : "Upload and check"}
            </button>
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
                <span className="text-sm font-semibold uppercase text-slate-400">
                  Earlier imports
                </span>
                <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                  {history ? history.length : 0}
                </span>
              </span>
              <ChevronDown
                size={20}
                className={`text-slate-400 transition-transform duration-200 ${
                  historyOpen ? "rotate-180" : ""
                }`}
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
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-800/50 p-4"
                    >
                      <div>
                        <p className="font-medium">{item.filename}</p>
                        <p className="text-sm text-slate-400">
                          {formatDateTime(item.created_at)} ·{" "}
                          {item.status === "completed"
                            ? `imported ${item.imported_count}, skipped ${item.skipped_count}`
                            : `preview: ${item.valid_count} valid, ${item.invalid_count} invalid, ${item.duplicate_count} duplicate`}
                        </p>
                      </div>
                      <button
                        onClick={() => openBatch(item.id)}
                        className="rounded-lg border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800"
                      >
                        View
                      </button>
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
    return !OK_STATUSES.includes(row.status); // "problems"
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-emerald-400">{batch.filename}</h1>
          <p className="text-sm text-slate-400">
            {completed ? "Import completed." : "Preview only: nothing has been saved yet."}
          </p>
        </div>
        <button onClick={startOver} className="text-sm text-slate-400 hover:underline">
          {completed ? "Import another file" : "Choose a different file"}
        </button>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {completed ? (
          <>
            <Stat label="Imported" value={batch.imported_count} tone="text-emerald-400" />
            <Stat label="Skipped" value={batch.skipped_count} tone="text-amber-400" />
          </>
        ) : (
          <>
            <Stat label="Rows in file" value={batch.total_rows} />
            <Stat label="Ready to import" value={batch.valid_count} tone="text-emerald-400" />
          </>
        )}
        <Stat label="Invalid" value={batch.invalid_count} tone="text-red-400" />
        <Stat label="Duplicates" value={batch.duplicate_count} tone="text-amber-400" />
      </div>

      {ignored.length > 0 && (
        <p className="text-sm text-amber-400">Ignored columns: {ignored.join(", ")}</p>
      )}
      {!completed && warningCount > 0 && (
        <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-400">
          {warningCount} row(s) will be imported <b>without a membership</b> because the plan or
          the start date is missing.
        </p>
      )}

      {!completed && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={confirm}
            disabled={busy || batch.valid_count === 0}
            className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Importing..." : `Import ${batch.valid_count} valid row(s)`}
          </button>
          <p className="text-sm text-slate-400">
            Invalid and duplicate rows are skipped. Existing members are never changed.
          </p>
        </div>
      )}
      {completed && (
        <Link to="/members" className="inline-block text-emerald-400 hover:underline">
          View members
        </Link>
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