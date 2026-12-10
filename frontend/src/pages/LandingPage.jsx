import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Trophy,
  MessageCircle,
  QrCode,
  Receipt,
  Shield,
  UploadCloud,
  ArrowRight,
  Check,
  ChevronDown,
  Mail,
  Phone,
  Menu,
  X,
  Sparkles,
  Layers,
} from "lucide-react";
import LandingPreviewTabs from "../components/LandingPreviewTabs";

const WHATSAPP_NUMBER = "919822189548";
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Hi Mayuresh, I'd like to know pricing and details for VYRON Gym Management SaaS."
)}`;
const CONTACT_EMAIL = "mayureshchilka42@gmail.com";
// Add your Instagram profile URL here once created (e.g. "https://instagram.com/vyron.fit")
const INSTAGRAM_URL = "";

const PILLARS = [
  {
    icon: Trophy,
    title: "CP Loyalty & Rank System",
    desc: "Turn irregular walk-ins into committed regulars with daily Check-in Points, Bronze-to-Grandmaster lifetime ranks, festival boosts, and renewal coupons.",
  },
  {
    icon: MessageCircle,
    title: "Zero-Overhead WhatsApp Desk",
    desc: "Send fee receipts, expiry reminders, and renewal nudges straight from your desk WhatsApp—with zero per-message Meta API charges.",
  },
  {
    icon: QrCode,
    title: "QR Code & Card Check-Ins",
    desc: "Verify active memberships in under a second via phone QR or gym card number. Expired memberships trigger instant front-desk alerts.",
  },
  {
    icon: Receipt,
    title: "Full & Partial Payment Tracking",
    desc: "Track admission fees, installment balances, GST-ready receipts, and real-time revenue statistics without juggling manual registers.",
  },
  {
    icon: Shield,
    title: "Flexible Operation Roles",
    desc: "Assign tailored permissions for owners, receptionists, and trainers—run front-desk operations smoothly while keeping revenue analytics private.",
  },
  {
    icon: UploadCloud,
    title: "Flexible Legacy Data Import",
    desc: "Migrate existing member lists, active plans, card IDs, and expiry dates from Excel or CSV sheets cleanly in minutes.",
  },
];

const FAQS = [
  {
    q: "How does the 15-day free trial work?",
    a: "Create your gym workspace in under two minutes and explore every VYRON module—including CP loyalty ranks, QR/card check-ins, payment tracking, and bulk data import—free for up to 15 days with no upfront commitment.",
  },
  {
    q: "How do I get pricing for my gym?",
    a: "Every gym has a different member count and branch setup. Message us directly on WhatsApp (+91 98221 89548) and we will share a tailored plan for your gym right away.",
  },
  {
    q: "Do I have to pay extra for WhatsApp API credits?",
    a: "No. VYRON is designed for a zero-overhead desk—your staff can send formatted fee receipts, due reminders, and renewal messages in one click without recurring WhatsApp API bills.",
  },
  {
    q: "Can we migrate our existing Excel sheets or register data?",
    a: "Yes. VYRON includes a built-in bulk import workflow so you can upload your current members, active plans, and expiry dates without re-typing records manually.",
  },
  {
    q: "Can I restrict what my receptionists and trainers can see?",
    a: "Yes. VYRON supports granular role permissions so receptionists handle check-ins and fee collection, trainers access workouts and member profiles, and only owners view full revenue statistics.",
  },
];

function VyronLogo({ className = "h-9 w-9" }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="11"
        fill="url(#vyron_bg)"
        stroke="url(#vyron_stroke)"
        strokeWidth="1.5"
      />
      <path
        d="M11 12.5L20 28.5L29 12.5H24.2L20 20.5L15.8 12.5H11Z"
        fill="url(#vyron_v)"
      />
      <path
        d="M17.5 11.5L20 16L22.5 11.5H17.5Z"
        fill="#A7F3D0"
      />
      <defs>
        <linearGradient id="vyron_bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0F1F1C" />
          <stop offset="1" stopColor="#070B12" />
        </linearGradient>
        <linearGradient id="vyron_stroke" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34D399" stopOpacity="0.65" />
          <stop offset="1" stopColor="#059669" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="vyron_v" x1="11" y1="12" x2="29" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6EE7B7" />
          <stop offset="1" stopColor="#10B981" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function InstagramIcon({ className = "h-4 w-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export default function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#06090f] text-slate-100 selection:bg-emerald-500 selection:text-slate-950">
      {/* Ambient Radial Luxury Lighting */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[520px] w-[960px] -translate-x-1/2 rounded-full bg-emerald-500/[0.08] blur-[130px]" />
        <div className="absolute top-[45%] -right-40 h-[420px] w-[420px] rounded-full bg-emerald-600/[0.05] blur-[120px]" />
      </div>

      {/* Sticky Glass Navigation */}
      <header className="sticky top-0 z-50 border-b border-slate-800/70 bg-[#06090f]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a href="#" className="flex items-center gap-3">
            <VyronLogo />
            <div>
              <span
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                className="block text-lg font-extrabold tracking-wider text-white"
              >
                VYRON
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.2em] text-emerald-400">
                Own Your Performance
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-400 md:flex">
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#preview" className="transition hover:text-white">
              Product Preview
            </a>
            <a href="#onboarding" className="transition hover:text-white">
              How It Works
            </a>
            <a href="#faq" className="transition hover:text-white">
              FAQ
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              Start 15-Day Free Trial
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="rounded-xl border border-slate-800 bg-slate-900/80 p-2 text-slate-300 md:hidden"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="space-y-4 border-t border-slate-800/80 bg-[#080c15] px-5 py-5 md:hidden">
            <nav className="flex flex-col space-y-3 text-sm font-medium text-slate-300">
              <a href="#features" onClick={() => setMobileOpen(false)}>
                Features
              </a>
              <a href="#preview" onClick={() => setMobileOpen(false)}>
                Product Preview
              </a>
              <a href="#onboarding" onClick={() => setMobileOpen(false)}>
                How It Works
              </a>
              <a href="#faq" onClick={() => setMobileOpen(false)}>
                FAQ
              </a>
            </nav>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-slate-700 py-2.5 text-center text-sm font-medium text-slate-200"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-emerald-500 py-2.5 text-center text-sm font-semibold text-slate-950"
              >
                Free Trial
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="mx-auto max-w-7xl px-5 text-center sm:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300">
            <Sparkles size={14} className="text-emerald-400" />
            VYRON · Own Your Performance
          </div>

          <h1
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            className="mx-auto mt-7 max-w-4xl text-4xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-6xl"
          >
            The Luxury Operating System for{" "}
            <span className="bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              High-Retention Gyms.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Turn daily check-ins into long-term renewals with gamified CP loyalty &amp; ranks,
            run a zero-overhead WhatsApp desk with no API fees, track full &amp; partial payments,
            and manage your entire team in one refined workspace.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              to="/register"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 py-3.5 text-base font-semibold text-slate-950 shadow-[0_0_40px_-8px_rgba(16,185,129,0.55)] transition hover:bg-emerald-400 sm:w-auto"
            >
              Get Up to 15 Days Free Trial
              <ArrowRight size={18} />
            </Link>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-700/90 bg-[#0c121e] px-7 py-3.5 text-base font-medium text-slate-100 transition hover:border-emerald-500/50 hover:bg-[#101829] sm:w-auto"
            >
              <MessageCircle size={18} className="text-emerald-400" />
              DM on WhatsApp for Pricing
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <Check size={14} className="text-emerald-400" />
              Up to 15 days full-access trial
            </span>
            <span className="flex items-center gap-1.5">
              <Check size={14} className="text-emerald-400" />
              Zero WhatsApp API charges
            </span>
            <span className="flex items-center gap-1.5">
              <Check size={14} className="text-emerald-400" />
              1-click Excel/CSV member import
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Product Pages Preview */}
      <section id="preview" className="border-t border-slate-800/70 bg-[#080c15]/80 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Inside VYRON
            </span>
            <h2
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Built for speed at the front desk.
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Switch between modules below to preview how VYRON handles daily check-ins, CP
              loyalty ranks, payments, and legacy data imports.
            </p>
          </div>

          <LandingPreviewTabs />
        </div>
      </section>

      {/* Core Pillars Bento Grid */}
      <section id="features" className="border-t border-slate-800/70 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Platform Capabilities
            </span>
            <h2
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Every tool to run, retain, and scale your gym.
            </h2>
            <p className="mt-3 text-slate-400">
              Engineered to eliminate front-desk friction, protect revenue, and keep members
              coming back consistently.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group relative rounded-2xl border border-slate-800/90 bg-gradient-to-b from-[#0d1422] to-[#090e18] p-7 transition duration-200 hover:border-emerald-500/40"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-400 transition group-hover:scale-105 group-hover:bg-emerald-500/20">
                    <Icon size={22} />
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3-Step Onboarding Flow */}
      <section id="onboarding" className="border-t border-slate-800/70 bg-[#080c15] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Effortless Setup
            </span>
            <h2
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Go live in three simple steps.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Import Existing Member Data",
                desc: "Upload your existing Excel or CSV member list with plans, phone numbers, and expiry dates—no manual re-entry needed.",
              },
              {
                step: "02",
                title: "Set CP Loyalty & Staff Roles",
                desc: "Configure daily Check-in Points, festival boosts, renewal discount coupons, and access levels for receptionists and trainers.",
              },
              {
                step: "03",
                title: "Run a Zero-Overhead Desk",
                desc: "Scan QR codes or member cards, collect full or partial payments, and send instant WhatsApp reminders with zero API fees.",
              },
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-800/90 bg-[#0c121e] p-7"
              >
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-bold text-emerald-400">
                  <Layers size={13} />
                  STEP {s.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-white">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section id="faq" className="border-t border-slate-800/70 py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <div className="text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Questions &amp; Answers
            </span>
            <h2
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Everything gym owners ask before switching.
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0b111d]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-semibold text-slate-100 sm:text-base"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-emerald-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-800/70 px-6 py-4 text-sm leading-relaxed text-slate-400">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Conversion CTA Card */}
      <section className="border-t border-slate-800/70 py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-[#0e221d] via-[#0b121f] to-[#080c15] p-8 text-center shadow-2xl sm:p-14">
            <h2
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
            >
              Ready to elevate how your gym operates?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Start your 15-day free trial today or message us directly on WhatsApp for tailored
              gym pricing and onboarding support.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                to="/register"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 sm:w-auto sm:text-base"
              >
                Start 15-Day Free Trial
                <ArrowRight size={18} />
              </Link>

              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-7 py-3.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20 sm:w-auto sm:text-base"
              >
                <MessageCircle size={18} />
                WhatsApp for Pricing (+91 98221 89548)
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Luxury Footer with Direct Contact & Instagram Slot */}
      <footer className="border-t border-slate-800/80 bg-[#05070c] py-12">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="flex items-center gap-3">
              <VyronLogo className="h-9 w-9" />
              <div>
                <p
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  className="text-base font-extrabold tracking-wider text-white"
                >
                  VYRON
                </p>
                <p className="text-xs text-emerald-400">Own Your Performance</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm text-slate-400">
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 transition hover:text-emerald-400"
              >
                <Phone size={15} className="text-emerald-400" />
                +91 98221 89548
              </a>

              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="flex items-center gap-2 transition hover:text-emerald-400"
              >
                <Mail size={15} className="text-emerald-400" />
                {CONTACT_EMAIL}
              </a>

              {INSTAGRAM_URL ? (
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="VYRON on Instagram"
                  className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-400"
                >
                  <InstagramIcon className="h-3.5 w-3.5 text-emerald-400" />
                  Instagram
                </a>
              ) : (
                <span
                  title="Instagram handle coming soon"
                  className="flex items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/40 px-3 py-1.5 text-xs text-slate-500"
                >
                  <InstagramIcon className="h-3.5 w-3.5" />
                  Instagram (Coming Soon)
                </span>
              )}
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-slate-800/60 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>© {new Date().getFullYear()} VYRON. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link to="/login" className="transition hover:text-slate-300">
                Sign In
              </Link>
              <Link to="/register" className="transition hover:text-slate-300">
                15-Day Free Trial
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}