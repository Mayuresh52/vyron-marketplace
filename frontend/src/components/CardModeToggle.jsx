import { CreditCard } from "lucide-react";

export default function CardModeToggle({ on, onToggle }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
        on ? "border-emerald-500/50 bg-emerald-500/10" : "border-slate-700 bg-slate-800/40"
      }`}
    >
      <div className="flex items-center gap-3">
        <CreditCard size={18} className={on ? "text-emerald-400" : "text-slate-500"} />
        <div>
          <p className="text-sm font-medium text-slate-100">Card scanner {on ? "ON" : "off"}</p>
          <p className="text-xs text-slate-400">
            {on
              ? "Whatever is tapped or typed in the box below is read as a card number."
              : "Turn on to check members in by tapping an RFID card."}
          </p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Card scanner"
        onClick={onToggle}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          on ? "bg-emerald-500" : "bg-slate-700"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
            on ? "left-[22px]" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}