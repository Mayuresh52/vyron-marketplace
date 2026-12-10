import { useState } from "react";
import {
  LayoutDashboard,
  QrCode,
  Trophy,
  Receipt,
  UploadCloud,
  CheckCircle2,
  CreditCard,
  TrendingUp,
  FileSpreadsheet,
  Sparkles,
} from "lucide-react";

const TABS = [
  { id: "dashboard", label: "Command Dashboard", icon: LayoutDashboard },
  { id: "checkin", label: "QR & Card Check-In", icon: QrCode },
  { id: "rewards", label: "CP Loyalty & Ranks", icon: Trophy },
  { id: "payments", label: "Payments & Stats", icon: Receipt },
  { id: "import", label: "Data Import", icon: UploadCloud },
];

export default function LandingPreviewTabs() {
  const [active, setActive] = useState("dashboard");
  const [boostMode, setBoostMode] = useState(false);

  return (
    <div className="mx-auto max-w-6xl">
      {/* Interactive Page Switcher Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isSelected = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActive(tab.id)}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium transition-all sm:text-sm ${
                isSelected
                  ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-300 shadow-lg shadow-emerald-500/10"
                  : "border-slate-800 bg-[#0b111d] text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <Icon size={16} className={isSelected ? "text-emerald-400" : "text-slate-500"} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Browser Bezel Frame */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0a0f1a] shadow-[0_24px_80px_-15px_rgba(16,185,129,0.14)]">
        {/* Top Chrome Bar */}
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#070b14] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <div className="rounded-md border border-slate-800/80 bg-[#0c1220] px-3 py-1 font-mono text-[11px] text-slate-400">
            vyron.app/{active === "dashboard" ? "dashboard" : active}
          </div>
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-emerald-400 sm:flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            Interactive Preview
          </span>
        </div>

        {/* Screen 1: Command Dashboard */}
        {active === "dashboard" && (
          <div className="space-y-5 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-100 sm:text-lg">
                  Owner Command Overview
                </h3>
                <p className="text-xs text-slate-400">
                  Live footfall, collection velocity, and renewal alerts in one screen.
                </p>
              </div>
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                Zero WhatsApp API Fees Active
              </span>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Active Members", val: "418", delta: "+24 this month", tone: "text-emerald-400" },
                { label: "Today's Check-Ins", val: "136", delta: "QR & Card scans", tone: "text-slate-300" },
                { label: "Pending Balances", val: "₹18,500", delta: "7 partial plans due", tone: "text-amber-400" },
                { label: "CP Coupons Unlocked", val: "34", delta: "Ready for renewal", tone: "text-emerald-400" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-800/80 bg-[#0f1626] p-4"
                >
                  <p className="text-xs text-slate-400">{stat.label}</p>
                  <p className="mt-1.5 text-2xl font-bold text-slate-100">{stat.val}</p>
                  <p className={`mt-1 text-xs ${stat.tone}`}>{stat.delta}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-800/80 bg-[#0f1626] p-4 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Expiring Soon — 1-Click WhatsApp Nudge
                  </p>
                  <span className="text-xs text-emerald-400">Instant pre-filled chat</span>
                </div>
                <div className="mt-3 space-y-2.5">
                  {[
                    { name: "Rohan Deshmukh", plan: "Quarterly Strength", due: "Expires in 2 days", cp: "520 CP (10% off ready)" },
                    { name: "Sneha Kulkarni", plan: "Annual Transformation", due: "Expires tomorrow", cp: "1,040 CP (15% off ready)" },
                  ].map((m) => (
                    <div
                      key={m.name}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090e18] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-100">{m.name}</p>
                        <p className="text-slate-400">
                          {m.plan} · <span className="text-amber-400">{m.due}</span>
                        </p>
                      </div>
                      <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 font-medium text-emerald-400">
                        {m.cp}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/80 bg-[#0f1626] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Role Access Control
                </p>
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="rounded-lg bg-[#090e18] p-2.5">
                    <p className="font-semibold text-emerald-400">Owner</p>
                    <p className="text-slate-400">Full revenue stats, CP rules & exports</p>
                  </div>
                  <div className="rounded-lg bg-[#090e18] p-2.5">
                    <p className="font-semibold text-slate-200">Receptionist</p>
                    <p className="text-slate-400">Check-in scan, renewals & WhatsApp desk</p>
                  </div>
                  <div className="rounded-lg bg-[#090e18] p-2.5">
                    <p className="font-semibold text-slate-200">Trainer</p>
                    <p className="text-slate-400">Member profiles & workout assignments</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Screen 2: QR & Card Check-In */}
        {active === "checkin" && (
          <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-5">
            <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0f1626] p-5 lg:col-span-2">
              <div className="flex items-center gap-2 text-emerald-400">
                <CreditCard size={18} />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Dual-Mode Front Desk
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-100">
                QR Code + Member Card Tap
              </h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Scan a member&apos;s phone QR or tap their assigned gym card number. VYRON checks
                plan validity, blocks expired entries automatically, and awards daily Check-in Points.
              </p>
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                <span className="font-semibold">Card #VY-1042 Verified:</span> Entry logged in 0.4s · +10 CP credited
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0f1626] p-5 lg:col-span-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Live Desk Scan Feed
              </p>
              {[
                { name: "Aarti Chavan", method: "Card #108", time: "07:12 AM", status: "Active · +10 CP", ok: true },
                { name: "Vikram Patil", method: "QR Scan", time: "07:08 AM", status: "Active · +10 CP", ok: true },
                { name: "Karan Jadhav", method: "Card #042", time: "06:59 AM", status: "Plan Expired — Renewal Due", ok: false },
              ].map((row) => (
                <div
                  key={row.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090e18] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-100">{row.name}</p>
                    <p className="text-slate-500">
                      {row.method} · {row.time}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 font-medium ${
                      row.ok
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Screen 3: CP Loyalty & Ranks */}
        {active === "rewards" && (
          <div className="space-y-5 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-100 sm:text-lg">
                  Gamified CP Loyalty &amp; 7-Tier Rank Engine
                </h3>
                <p className="text-xs text-slate-400">
                  Toggle Festival Boost mode to see how fast members unlock renewal discounts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBoostMode((b) => !b)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  boostMode
                    ? "border-emerald-400 bg-emerald-500 text-slate-950"
                    : "border-slate-700 bg-[#0f1626] text-emerald-400 hover:border-emerald-500/50"
                }`}
              >
                <Sparkles size={14} />
                {boostMode ? "Festival Boost Active (+15 CP/visit)" : "Test Festival Boost (+15 CP)"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {[
                { name: "Bronze", cp: "600 CP" },
                { name: "Silver", cp: "1,000 CP" },
                { name: "Gold", cp: "1,500 CP" },
                { name: "Platinum", cp: "2,200 CP" },
                { name: "Diamond", cp: "3,000 CP" },
                { name: "Heroic", cp: "4,500 CP" },
                { name: "Grandmaster", cp: "7,000 CP" },
              ].map((tier, idx) => (
                <div
                  key={tier.name}
                  className={`rounded-xl border p-3 text-center ${
                    idx >= 5
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "border-slate-800 bg-[#0f1626]"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-100">{tier.name}</p>
                  <p className="mt-1 text-[11px] text-emerald-400">{tier.cp}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
              <span className="font-semibold">Live Member Preview:</span> Checking in today awards{" "}
              <span className="font-bold text-white">{boostMode ? "15 CP" : "10 CP"}</span> —{" "}
              {boostMode ? "34 visits" : "50 visits"} to unlock a{" "}
              <span className="font-bold text-white">10% Renewal Discount Coupon</span>.
            </div>
          </div>
        )}

        {/* Screen 4: Payments & Statistics */}
        {active === "payments" && (
          <div className="space-y-5 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-100 sm:text-lg">
                  Full &amp; Partial Fee Tracking + Revenue Analytics
                </h3>
                <p className="text-xs text-slate-400">
                  Track admission fees, installment balances, GST receipts, and plan performance.
                </p>
              </div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                <TrendingUp size={15} />
                100% Audit-Ready Ledger
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-[#0f1626] p-4">
                <p className="text-xs text-slate-400">Full Plan Payment</p>
                <p className="mt-1 text-lg font-bold text-emerald-400">₹6,000 Paid + 200 CP</p>
                <p className="mt-1 text-xs text-slate-500">Instant GST invoice &amp; full-pay bonus</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0f1626] p-4">
                <p className="text-xs text-slate-400">Partial Installment</p>
                <p className="mt-1 text-lg font-bold text-amber-400">₹3,000 Paid · ₹3,000 Due</p>
                <p className="mt-1 text-xs text-slate-500">Auto-tracked balance &amp; due alert</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0f1626] p-4">
                <p className="text-xs text-slate-400">Coupon Redemption</p>
                <p className="mt-1 text-lg font-bold text-slate-100">-15% (500 CP Spent)</p>
                <p className="mt-1 text-xs text-slate-500">Lifetime rank stays intact</p>
              </div>
            </div>
          </div>
        )}

        {/* Screen 5: Data Import */}
        {active === "import" && (
          <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0f1626] p-5">
              <div className="flex items-center gap-2 text-emerald-400">
                <FileSpreadsheet size={18} />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Zero-Friction Migration
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-100">
                Import Your Existing Excel or CSV Records
              </h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Switching from notebooks or old gym software? Upload your member list with phone
                numbers, active plans, expiry dates, and pending balances in one clean import.
              </p>
            </div>

            <div className="space-y-2.5 rounded-xl border border-dashed border-emerald-500/40 bg-[#0f1626]/70 p-5 text-xs">
              <p className="font-semibold text-slate-200">Included in Bulk Migration:</p>
              {[
                "Member profiles, phone numbers & emergency contacts",
                "Active subscription plans & exact expiry dates",
                "Existing card numbers & admission records",
                "Validation preview before committing rows",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}