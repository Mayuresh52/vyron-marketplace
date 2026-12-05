import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Banknote, FileText, MessageCircle, Users, Wallet } from "lucide-react";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import { formatDate, formatMoney } from "../format";
import { whatsappLink } from "../whatsapp";
import { receiptWhatsappLink } from "../receipt";
import EmailReceiptButton from "../components/EmailReceiptButton";

const METHOD_LABEL = { cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer" };

const TONES = {
  emerald: "bg-emerald-500/15 text-emerald-400",
  rose: "bg-rose-500/15 text-rose-400",
  blue: "bg-sky-500/15 text-sky-400",
};

function initials(name) {
  return (name || "?").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

function Card({ icon: Icon, tone, label, value, hint }) {
  return (
    <div className="bg-slate-800/50 p-5">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon size={20} />
      </span>
      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-100">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function receiptWa(p, gymName) {
  return receiptWhatsappLink({
    phone: p.phone,
    gymName,
    memberName: p.full_name,
    number: p.receipt_number,
    amount: p.amount,
    paidOn: p.paid_on,
    planName: p.plan_name,
    token: p.receipt_token,
  });
}

export default function Payments() {
  const { session } = useAuth();
  const gymName = session.gym ? session.gym.name : "our gym";
  const [dues, setDues] = useState(null);
  const [recent, setRecent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([api("/reports/dues/"), api("/reports/recent-payments/")])
      .then(([d, r]) => {
        if (cancelled) return;
        setDues(d);
        setRecent(r.results);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!dues || !recent) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-36" />)}
        </div>
        <div className="skeleton h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Payments</h1>
        <p className="mt-1 text-slate-400">Collect pending dues and see the latest payments.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card icon={Banknote} tone="rose" label="Pending dues" value={formatMoney(dues.total_due)} hint="Plan price minus payments received" />
        <Card icon={Users} tone="blue" label="Members with dues" value={dues.count} hint="Waiting to pay the balance" />
        <Card icon={Wallet} tone="emerald" label="Collected today" value={formatMoney(dues.collected_today)} hint="Voided payments excluded" />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-100">Pending dues</h2>
        {dues.results.length === 0 ? (
          <div className="bg-slate-800/50 p-5 text-slate-400">No pending dues. Everyone has paid in full.</div>
        ) : (
          <div className="bg-slate-800/50 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Member</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Paid</th>
                  <th className="px-4 py-3 font-medium">Due</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {dues.results.map((r) => {
                  const href = whatsappLink(
                    r.phone,
                    `Hi ${r.full_name}, a balance of ${formatMoney(r.due)} is pending for your ${r.plan_name} membership at ${gymName}. Please clear it at the front desk. Thank you!`
                  );
                  return (
                    <tr key={r.member} className="transition-colors duration-150 hover:bg-slate-800">
                      <td className="px-4 py-3">
                        <Link to={`/members/${r.member}`} className="flex items-center gap-3 hover:text-emerald-400">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold">
                            {initials(r.full_name)}
                          </span>
                          <span className="font-medium">{r.full_name}</span>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{r.phone}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {r.plan_name}
                        {r.plans > 1 && <span className="ml-1 text-xs text-slate-500">+{r.plans - 1} more</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-300">{formatMoney(r.price)}</td>
                      <td className="px-4 py-3 text-slate-300">{formatMoney(r.paid)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-semibold text-red-400">
                          {formatMoney(r.due)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/members/${r.member}?pay=1&sub=${r.subscription}&amount=${r.subscription_due}`}
                            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors duration-150 hover:bg-emerald-400"
                          >
                            Collect
                          </Link>
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Send WhatsApp reminder to ${r.full_name}`}
                              className="rounded-lg p-2 text-emerald-400 transition-colors duration-150 hover:bg-emerald-500/15"
                            >
                              <MessageCircle size={18} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-100">Recent payments</h2>
        {recent.length === 0 ? (
          <div className="bg-slate-800/50 p-5 text-slate-400">No payments recorded yet.</div>
        ) : (
          <div className="bg-slate-800/50 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Member</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {recent.map((p) => (
                  <tr key={p.id} className="transition-colors duration-150 hover:bg-slate-800">
                    <td className="px-4 py-3 text-slate-300">{formatDate(p.paid_on)}</td>
                    <td className="px-4 py-3">
                      <Link to={`/members/${p.member}`} className="font-medium hover:text-emerald-400">
                        {p.full_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className={p.is_void ? "text-slate-500 line-through" : "font-semibold"}>
                        {formatMoney(p.amount)}
                      </span>
                      {p.is_void && <span className="ml-2 text-xs text-red-400">Void</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{METHOD_LABEL[p.method] || p.method}</td>
                    <td className="px-4 py-3 text-slate-300">{p.plan_name || "Not linked"}</td>
                    <td className="px-4 py-3 text-slate-400">{p.reference || "—"}</td>
                    <td className="px-4 py-3">
                      {p.receipt_token ? (
                        <div className="flex items-center gap-1">
                          <a
                            href={`/receipt/${p.receipt_token}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Open receipt ${p.receipt_number}`}
                            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 transition-colors duration-150 hover:bg-slate-700"
                          >
                            <FileText size={16} />
                            {p.receipt_number}
                          </a>
                          {!p.is_void && <EmailReceiptButton paymentId={p.id} name={p.full_name} label="" />}                          
                          {!p.is_void && receiptWa(p, gymName) && (
                            <a
                              href={receiptWa(p, gymName)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Send receipt to ${p.full_name} on WhatsApp`}
                              className="rounded-lg p-2 text-emerald-400 transition-colors duration-150 hover:bg-emerald-500/15"
                            >
                              <MessageCircle size={16} />
                            </a>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-slate-500">Showing the latest 30 payments. To void a payment, open the member (owner only).</p>
      </section>
    </div>
  );
}