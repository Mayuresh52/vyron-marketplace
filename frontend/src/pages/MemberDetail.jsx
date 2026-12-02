import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, errorText } from "../api";
import { useAuth } from "../AuthContext";
import Field from "../components/Field";
import PaymentFields from "../components/PaymentFields";
import SelectField from "../components/SelectField";
import { formatDate, formatMoney } from "../format";

const METHOD_LABEL = { cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer" };

const STATUS_STYLE = {
  active: "bg-emerald-500/20 text-emerald-400",
  upcoming: "bg-sky-500/20 text-sky-400",
  expired: "bg-slate-700 text-slate-400",
  cancelled: "bg-red-500/20 text-red-400",
};

function RenewPanel({ member, plans, onDone }) {
  const [planId, setPlanId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [payEnabled, setPayEnabled] = useState(true);
  const [pay, setPay] = useState({ amount: "", method: "cash", reference: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function choosePlan(event) {
    const value = event.target.value;
    setPlanId(value);
    const plan = plans.find((p) => String(p.id) === value);
    if (plan) setPay((current) => ({ ...current, amount: plan.price }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const body = { plan: Number(planId) };
    if (startDate) body.start_date = startDate;
    if (payEnabled && pay.amount) {
      body.payment = { amount: pay.amount, method: pay.method, reference: pay.reference.trim() };
    }
    try {
      await api(`/members/${member.id}/renew/`, { method: "POST", body });
      onDone("New subscription added.");
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl bg-slate-800/50 p-4">
      <h2 className="font-semibold">New plan / renewal</h2>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {plans.length === 0 ? (
        <p className="text-slate-400">There are no plans on sale. Add one on the Plans page.</p>
      ) : (
        <>
          <SelectField label="Plan" required value={planId} onChange={choosePlan}>
            <option value="">Choose a plan</option>
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} · {plan.duration_days} days · {formatMoney(plan.price)}
              </option>
            ))}
          </SelectField>
          <Field
            label="Start date (empty: right after the current plan ends, or today)"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={payEnabled}
              onChange={(e) => setPayEnabled(e.target.checked)}
            />
            Record a payment now
          </label>
          {payEnabled && <PaymentFields value={pay} onChange={setPay} />}
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Add subscription"}
          </button>
        </>
      )}
    </form>
  );
}

function PayPanel({ member, subscriptions, onDone }) {
  const [pay, setPay] = useState({ amount: "", method: "cash", reference: "" });
  const [subscriptionId, setSubscriptionId] = useState("");
  const [paidOn, setPaidOn] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const body = {
      member: member.id,
      amount: pay.amount,
      method: pay.method,
      reference: pay.reference.trim(),
    };
    if (subscriptionId) body.subscription = Number(subscriptionId);
    if (paidOn) body.paid_on = paidOn;
    try {
      await api("/payments/", { method: "POST", body });
      onDone("Payment recorded.");
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl bg-slate-800/50 p-4">
      <h2 className="font-semibold">Record a payment</h2>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <SelectField
        label="For which plan? (optional)"
        value={subscriptionId}
        onChange={(e) => setSubscriptionId(e.target.value)}
      >
        <option value="">Not linked to a plan</option>
        {subscriptions
          .filter((sub) => sub.status !== "cancelled")
          .map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.plan_name} ({formatDate(sub.start_date)} to {formatDate(sub.end_date)})
            </option>
          ))}
      </SelectField>
      <PaymentFields value={pay} onChange={setPay} amountRequired />
      <Field
        label="Payment date (empty: today)"
        type="date"
        value={paidOn}
        onChange={(e) => setPaidOn(e.target.value)}
      />
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
      >
        {busy ? "Saving..." : "Save payment"}
      </button>
    </form>
  );
}

export default function MemberDetail() {
  const { id } = useParams();
  const { session } = useAuth();
  const isOwner = session.role === "owner";

  const [member, setMember] = useState(null);
  const [subs, setSubs] = useState(null);
  const [payments, setPayments] = useState(null);
  const [plans, setPlans] = useState([]);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState(null); // "renew" | "pay" | null
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api(`/members/${id}/`),
      api(`/subscriptions/?member=${id}`),
      api(`/payments/?member=${id}`),
      api("/plans/"),
    ])
      .then(([memberData, subData, payData, planData]) => {
        if (cancelled) return;
        setMember(memberData);
        setSubs(subData);
        setPayments(payData);
        setPlans(planData.filter((plan) => plan.is_active));
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 404) setNotFound(true);
        else setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [id, reload]);

  function refresh(message) {
    setNotice(message || "");
    setPanel(null);
    setReload((n) => n + 1);
  }

  async function cancelSubscription(sub) {
    const label = `${sub.plan_name} (${formatDate(sub.start_date)} to ${formatDate(sub.end_date)})`;
    if (!window.confirm(`Cancel ${label}?`)) return;
    setError("");
    try {
      await api(`/subscriptions/${sub.id}/cancel/`, { method: "POST" });
      refresh("Subscription cancelled.");
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function voidPayment(payment) {
    const reason = window.prompt("Why is this payment being voided?");
    if (!reason || !reason.trim()) return;
    setError("");
    try {
      await api(`/payments/${payment.id}/void/`, {
        method: "POST",
        body: { reason: reason.trim() },
      });
      refresh("Payment voided.");
    } catch (err) {
      setError(errorText(err));
    }
  }

  if (notFound) {
    return (
      <div className="space-y-3">
        <p className="text-slate-300">Member not found.</p>
        <Link to="/members" className="text-emerald-400 hover:underline">
          Back to members
        </Link>
      </div>
    );
  }
  if (!member || !subs || !payments) {
    return <p className="text-slate-400">{error || "Loading..."}</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/members" className="text-sm text-slate-400 hover:underline">
        ← Members
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-emerald-400">{member.full_name}</h1>
          <p className="text-slate-400">
            {member.phone}
            {member.email ? ` · ${member.email}` : ""}
          </p>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${
            member.is_active ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-700 text-slate-400"
          }`}
        >
          {member.is_active ? "Active" : "Deactivated"}
        </span>
      </header>

      {notice && <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">{notice}</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex flex-wrap gap-3">
        {member.is_active && (
          <button
            onClick={() => setPanel(panel === "renew" ? null : "renew")}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400"
          >
            New plan / renewal
          </button>
        )}
        <button
          onClick={() => setPanel(panel === "pay" ? null : "pay")}
          className="rounded-lg border border-slate-600 px-4 py-2 text-sm hover:bg-slate-800"
        >
          Record payment
        </button>
      </div>
      {!member.is_active && (
        <p className="text-sm text-amber-400">
          Reactivate this member from the Members list before selling a new plan.
        </p>
      )}

      {panel === "renew" && <RenewPanel member={member} plans={plans} onDone={refresh} />}
      {panel === "pay" && (
        <PayPanel member={member} subscriptions={subs.results} onDone={refresh} />
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase text-slate-400">Subscriptions</h2>
        {subs.results.length === 0 ? (
          <p className="text-slate-400">No subscriptions yet.</p>
        ) : (
          <ul className="space-y-3">
            {subs.results.map((sub) => (
              <li
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-800/50 p-4"
              >
                <div>
                  <p className="font-semibold">
                    {sub.plan_name} · {formatMoney(sub.price)}
                  </p>
                  <p className="text-sm text-slate-400">
                    {formatDate(sub.start_date)} to {formatDate(sub.end_date)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLE[sub.status]}`}
                  >
                    {sub.status}
                  </span>
                  {isOwner && (sub.status === "active" || sub.status === "upcoming") && (
                    <button
                      onClick={() => cancelSubscription(sub)}
                      className="text-sm text-slate-400 hover:text-red-400"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase text-slate-400">Payments</h2>
        {payments.results.length === 0 ? (
          <p className="text-slate-400">No payments yet.</p>
        ) : (
          <ul className="space-y-3">
            {payments.results.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-800/50 p-4"
              >
                <div>
                  <p className={`font-semibold ${payment.is_void ? "text-slate-500 line-through" : ""}`}>
                    {formatMoney(payment.amount)}
                  </p>
                  <p className="text-sm text-slate-400">
                    {METHOD_LABEL[payment.method]} · {formatDate(payment.paid_on)}
                    {payment.reference ? ` · ${payment.reference}` : ""}
                  </p>
                  {payment.is_void && (
                    <p className="text-sm text-red-400">Void: {payment.void_reason}</p>
                  )}
                </div>
                {isOwner && !payment.is_void && (
                  <button
                    onClick={() => voidPayment(payment)}
                    className="text-sm text-slate-400 hover:text-red-400"
                  >
                    Void
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {payments.count > payments.results.length && (
          <p className="text-sm text-slate-500">
            Showing the latest {payments.results.length} of {payments.count}.
          </p>
        )}
      </section>
    </div>
  );
}