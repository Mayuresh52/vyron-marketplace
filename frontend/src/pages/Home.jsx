import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Building2, Dumbbell, GraduationCap, MapPin, Search, Star, Trophy, Users } from "lucide-react";
import { GYM_ACTIVITIES, VENUE_SPORTS } from "../sports";

const TYPES = [
  { value: "", label: "Everything", icon: Star },
  { value: "gym", label: "Gyms", icon: Dumbbell, text: "Lift, train and get stronger", glow: "from-lime-400/30" },
  { value: "turf", label: "Turfs", icon: Trophy, text: "Get your team on the ground", glow: "from-emerald-400/30" },
  { value: "academy", label: "Academies", icon: GraduationCap, text: "Learn a sport from coaches", glow: "from-sky-400/30" },
  { value: "club", label: "Clubs", icon: Users, text: "Meet people who play", glow: "from-violet-400/30" },
];
const STRIP = [...VENUE_SPORTS, ...GYM_ACTIVITIES];

const CSS = `
@keyframes rise { from { opacity: 0; transform: translateY(40px) skewY(3deg); } to { opacity: 1; transform: none; } }
@keyframes float { 50% { transform: translateY(-12px); } }
@keyframes slide { to { transform: translateX(-50%); } }
@keyframes ring { from { transform: scale(.3); opacity: 1; } to { transform: scale(2.6); opacity: 0; } }
.rise { animation: rise .8s cubic-bezier(.2,.8,.2,1) both; }
.float { animation: float 6s ease-in-out infinite; }
.slide { animation: slide 25s linear infinite; }
.ring { animation: ring 2.4s ease-out infinite; }
.fade-edges { mask-image: radial-gradient(ellipse at center, #000 45%, transparent 75%); }
@media (prefers-reduced-motion: reduce) { .rise, .float, .slide, .ring { animation: none; } }
`;

// A soft light that follows the mouse.
function follow(e) {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
}

export default function Home() {
  const navigate = useNavigate();
  const [type, setType] = useState("");
  const [city, setCity] = useState("");

  function search(extra = {}) {
    const params = new URLSearchParams(extra);
    // A sport tile decides the kind of place by itself, so the type button is not added.
    if (type && !extra.org_type && !extra.sport) params.set("org_type", type);
    if (city.trim()) params.set("city", city.trim());
    navigate(`/explore?${params}`);
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#05070a] text-white">
      <style>{CSS}</style>

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05070a]/80 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 p-4 text-sm">
          <span className="text-2xl font-black italic text-lime-300">VYRON.</span>
          <div className="flex items-center gap-4">
            <Link to="/explore" className="hidden hover:text-lime-300 sm:block">Explore</Link>
            <Link to="/business" className="hover:text-lime-300">For Businesses</Link>
            <Link to="/login" className="rounded-full border border-white/20 px-4 py-1.5 hover:border-lime-300">Login</Link>
          </div>
        </nav>
      </header>

      <section onMouseMove={follow} className="relative">
        <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(450px at var(--x,70%) var(--y,30%), rgb(163 230 53 / .16), transparent)" }} />
        <div className="relative mx-auto grid max-w-6xl items-center gap-4 px-4 py-10 lg:grid-cols-2">
          <div className="relative z-10">
            <h1 className="text-5xl font-black italic leading-none sm:text-7xl">
              <span className="rise block">WHAT</span>
              <span className="rise block" style={{ animationDelay: ".15s" }}><span className="text-lime-300">MOVES</span> YOU?</span>
            </h1>
            <p className="rise mt-4 max-w-md text-lg italic text-slate-300" style={{ animationDelay: ".3s" }}>
              Find gyms, turfs, academies and sports clubs near you.
            </p>

            <div className="rise mt-6" style={{ animationDelay: ".45s" }}>
              <div className="flex flex-wrap gap-2">
                {TYPES.map(({ value, label, icon: Icon }) => (
                  <button key={label} type="button" aria-pressed={type === value} onClick={() => setType(value)}
                    className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${type === value ? "bg-lime-300 text-black shadow-[0_0_25px_rgb(190_242_100/.6)]" : "border border-white/15 hover:border-lime-300"}`}>
                    <Icon size={15} /> {label}
                  </button>
                ))}
              </div>

              <form onSubmit={(e) => { e.preventDefault(); search(); }}
                className="mt-3 flex items-center gap-2 rounded-full bg-white p-2 text-black focus-within:shadow-[0_0_35px_rgb(190_242_100/.5)]">
                <Search size={18} className="ml-2 shrink-0" />
                <input value={city} onChange={(e) => setCity(e.target.value)} maxLength={100} aria-label="City" placeholder="Type your city" className="min-w-0 flex-1 bg-transparent outline-none" />
                <button type="submit" aria-label="Search" className="rounded-full bg-lime-300 p-3 transition hover:scale-110"><ArrowRight size={18} /></button>
              </form>

              <button type="button" onClick={() => search({ near: 1 })} className="mt-3 flex items-center gap-2 text-sm text-lime-300 hover:underline">
                <MapPin size={16} className="animate-bounce" /> Or use my location
              </button>
            </div>
          </div>

          <img src="/hero-athletes.jpg" alt="Athletes playing different sports" className="float fade-edges w-full lg:scale-125" />
        </div>
      </section>

      <div aria-hidden="true" className="-rotate-1 overflow-hidden bg-lime-300 py-3 font-black italic uppercase text-black">
        <div className="slide flex w-max">
          {[...STRIP, ...STRIP, ...STRIP, ...STRIP].map((sport, i) => <span key={i} className="px-6">{sport} ★</span>)}
        </div>
      </div>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <p className="text-sm font-bold text-lime-300">● EXPLORE</p>
        <h2 className="text-3xl italic">What are you looking for?</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TYPES.slice(1).map(({ value, label, icon: Icon, text, glow }) => (
            <button key={value} type="button" onClick={() => search({ org_type: value })}
              className={`group rounded-2xl border border-white/10 bg-gradient-to-br ${glow} to-transparent p-6 text-left transition duration-300 hover:-translate-y-2 hover:border-lime-300`}>
              <Icon size={44} className="text-lime-300 transition duration-300 group-hover:-rotate-12 group-hover:scale-125" />
              <span className="mt-6 block text-xl font-bold">{label}</span>
              <span className="mt-1 block text-sm text-slate-400">{text}</span>
              <span className="mt-4 flex items-center gap-1 text-sm text-lime-300">Find now <ArrowRight size={14} className="transition group-hover:translate-x-2" /></span>
            </button>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <p className="text-sm font-bold text-lime-300">● SPORTS</p>
        <h2 className="text-3xl italic">Pick a sport</h2>
        <p className="mt-1 text-sm text-slate-400">Turfs, clubs and academies that play it.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {VENUE_SPORTS.map((sport) => (
            <button key={sport} type="button" onClick={() => search({ sport })}
              className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold transition hover:-translate-y-1 hover:border-lime-300 hover:text-lime-300">
              {sport}
            </button>
          ))}
        </div>
        <p className="mt-8 text-sm text-slate-400">Gym activities</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {GYM_ACTIVITIES.map((activity) => (
            <button key={activity} type="button" onClick={() => search({ sport: activity })}
              className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold transition hover:-translate-y-1 hover:border-lime-300 hover:text-lime-300">
              {activity}
            </button>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-14 md:grid-cols-2">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0b1110] p-8">
          <div className="absolute right-10 top-10 h-16 w-16">
            <span className="ring absolute inset-0 rounded-full border-2 border-lime-300" />
            <span className="ring absolute inset-0 rounded-full border-2 border-lime-300" style={{ animationDelay: "1.2s" }} />
            <MapPin size={32} className="absolute left-4 top-4 text-lime-300" />
          </div>
          <h2 className="max-w-[70%] text-2xl italic">Discover places near you</h2>
          <p className="mt-2 max-w-[70%] text-slate-400">Share your location and see the closest ones first.</p>
          <button type="button" onClick={() => search({ near: 1 })} className="mt-6 rounded-full bg-lime-300 px-5 py-2.5 font-bold text-black transition hover:scale-105">Show nearby</button>
        </div>
        <div className="rounded-3xl bg-lime-300 p-8 text-black">
          <Building2 size={36} className="float" />
          <h2 className="mt-3 text-2xl italic">Own a gym or turf?</h2>
          <p className="mt-2">Run your business and get listed on VYRON.</p>
          <Link to="/business" className="mt-6 inline-block rounded-full bg-black px-5 py-2.5 font-bold text-white transition hover:scale-105">List your business</Link>
        </div>
      </section>

      <footer className="border-t border-white/10 p-6 text-center text-sm text-slate-500">© {new Date().getFullYear()} VYRON</footer>
    </div>
  );
}