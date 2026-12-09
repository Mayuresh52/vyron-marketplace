import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { api, errorText } from "../api";
import { formatDate } from "../format";
import RankBadge from "./RankBadge";

const TITLES = {
  issued: "Total CP issued",
  redeemed: "Coupons redeemed",
  near: "Members near reward",
};

const EMPTY = {
  issued: "No CP have been earned yet.",
  redeemed: "No renewal has used a coupon yet.",
  near: "Nobody is close to a coupon right now.",
};

const HEADS = {
  issued: ["Member", "Earned", "Balance"],
  redeemed: ["Member", "Plan", "CP used", "Started"],
  near: ["Member", "Balance", "Needs"],
};

function MemberCell({ row, withRank }) {
  return (
    <div className="flex items-center gap-3">
      {withRank && (row.rank ? <RankBadge rank={row.rank.key} size={26} name={row.rank.name} /> : <span className="w-[26px]" />)}
      <div className="min-w-0">
        <Link to={`/members/${row.member}`} className="font-medium text-slate-100 hover:text-emerald-400">
          {row.full_name}
        </Link>
        {row.is_active === false && (
          <span className="ml-2 rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-400">Deactivated</span>
        )}
        <p className="text-xs text-slate-500">{row.phone}</p>
      </div>
    </div>
  );
}

function ListModal({ group, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    api(`/loyalty/lists/?group=${group}`)
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [group]);

  const rows = data ? data.results : [];
  const cell = "px-3 py-2.5";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={TITLES[group]}
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-100">{TITLES[group]}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}
        {!error && data === null && <div className="skeleton h-40" />}
        {data && rows.length === 0 && <p className="text-sm text-slate-400">{EMPTY[group]}</p>}

        {rows.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-left text-xs uppercase text-slate-500">
                {HEADS[group].map((h, i) => (
                  <th key={h} className={`${cell} font-medium ${i > 0 ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={`${row.member}-${i}`} className="border-b border-slate-800 last:border-0">
                  <td className={cell}>
                    <MemberCell row={row} withRank={group === "issued"} />
                  </td>
                  {group === "issued" && (
                    <>
                      <td className={`${cell} text-right font-semibold text-emerald-400`}>
                        {row.earned.toLocaleString("en-IN")} CP
                      </td>
                      <td className={`${cell} text-right text-slate-300`}>
                        {row.cp_balance.toLocaleString("en-IN")} CP
                      </td>
                    </>
                  )}
                  {group === "redeemed" && (
                    <>
                      <td className={`${cell} text-right text-slate-300`}>{row.plan_name}</td>
                      <td className={`${cell} text-right font-semibold text-emerald-400`}>{row.cp_spent} CP</td>
                      <td className={`${cell} text-right text-slate-400`}>{formatDate(row.start_date)}</td>
                    </>
                  )}
                  {group === "near" && (
                    <>
                      <td className={`${cell} text-right text-slate-300`}>{row.cp_balance} CP</td>
                      <td className={`${cell} text-right font-semibold text-amber-400`}>
                        {row.cp_needed} more CP
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {data && data.count > rows.length && (
          <p className="mt-3 text-xs text-slate-500">
            Showing {rows.length} of {data.count}.
          </p>
        )}
      </div>
    </div>
  );
}

function Card({ label, value, hint, onClick }) {
  const loading = value === "...";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="rounded-2xl bg-slate-800/50 p-5 text-left transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 disabled:cursor-wait"
    >
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-100">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      <p className="mt-3 text-xs font-medium text-emerald-400">View members →</p>
    </button>
  );
}

export default function RewardsInsights({ stats }) {
  const [open, setOpen] = useState(null); // "issued" | "redeemed" | "near" | null
  const num = (v) => (stats ? v.toLocaleString("en-IN") : "...");

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card
          label="Total CP issued"
          value={num(stats ? stats.total_cp_issued : 0)}
          hint="Check-ins and plan bonuses, after reversals"
          onClick={() => setOpen("issued")}
        />
        <Card
          label="Coupons redeemed"
          value={num(stats ? stats.coupons_redeemed : 0)}
          hint="Renewals that used a coupon"
          onClick={() => setOpen("redeemed")}
        />
        <Card
          label="Members near reward"
          value={num(stats ? stats.members_near_reward : 0)}
          hint={
            stats && stats.lowest_coupon_cp
              ? `Between ${stats.near_reward_from_cp} and ${stats.lowest_coupon_cp - 1} CP`
              : "Add a coupon to see this"
          }
          onClick={() => setOpen("near")}
        />
      </div>
      {open && <ListModal group={open} onClose={() => setOpen(null)} />}
    </>
  );
}