import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { groupsFor, isAllowed } from "../sports";
import { durationLabel, rupees } from "../plans";


const TYPES = [["", "All types"], ["gym", "Gyms"], ["turf", "Turfs"], ["academy", "Academies"], ["club", "Clubs"]];
const INPUT = "rounded-lg border border-white/20 bg-[#0d1310] px-3 py-2 text-white";
const BUTTON = "rounded-lg bg-lime-300 px-4 py-2 font-medium text-black hover:bg-lime-200";

export default function Explore() {
  const [start] = useState(() => new URLSearchParams(window.location.search));
  const startType = start.get("org_type") || "";
  const startSport = start.get("sport") || "";
  const [cityText, setCityText] = useState(start.get("city") || "");
  const [filters, setFilters] = useState({
    city: start.get("city") || "",
    orgType: startType,
    // An unknown name in the address bar is ignored, so the server never answers 400.
    sport: isAllowed("", startSport) ? startSport : "",
    amenities: [],
    coords: null,
    page: 1,
  });
  const [amenityNames, setAmenityNames] = useState([]);
  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [locationNote, setLocationNote] = useState("");

  // Any new filter starts again from page 1.
  const change = (part) => setFilters((old) => ({ ...old, page: 1, ...part }));

  useEffect(() => {
    fetch("/api/marketplace/public/amenities/")
      .then((res) => (res.ok ? res.json() : []))
      .then(setAmenityNames)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: filters.page });
    if (filters.city) params.set("city", filters.city);
    if (filters.orgType) params.set("org_type", filters.orgType);
    if (filters.sport) params.set("sport", filters.sport);
    filters.amenities.forEach((name) => params.append("amenity", name));
    if (filters.coords) {
      params.set("lat", filters.coords.lat);
      params.set("lng", filters.coords.lng);
    }

    async function load() {
      setLoading(true);
      setError("");
      if (filters.page === 1) setItems([]);
      try {
        const res = await fetch(`/api/marketplace/public/listings/?${params}`, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(res.status === 429 ? "Too many searches. Wait a minute and try again." : "Could not load results.");
        }
        const data = await res.json();
        setItems((old) => (filters.page === 1 ? data.results : [...old, ...data.results]));
        setHasMore(Boolean(data.next));
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message);
        setHasMore(false);
      }
      setLoading(false);
    }
    load();
    return () => controller.abort();
  }, [filters]);

  function findMe() {
    if (!navigator.geolocation) {
      setLocationNote("Your browser cannot share a location. Search by city instead.");
      return;
    }
    setLocationNote("Finding you...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocationNote("Showing nearest places first.");
        change({ coords: { lat: coords.latitude, lng: coords.longitude } });
      },
      () => setLocationNote("Location not shared. Search by city instead."),
    );
  }

  // The home page sends ?near=1 when the visitor wants nearby places.
  useEffect(() => {
    if (start.get("near")) findMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleAmenity(name) {
    const on = filters.amenities.includes(name);
    change({ amenities: on ? filters.amenities.filter((a) => a !== name) : [...filters.amenities, name].slice(0, 10) });
  }

  // Changing the type drops a chosen sport that this type cannot offer
  // (for example "Football" after switching to Gyms).
  function changeType(orgType) {
    change({ orgType, sport: filters.sport && isAllowed(orgType, filters.sport) ? filters.sport : "" });
  }

  const chip = (on) =>
    `rounded-full border px-3 py-1 text-sm ${on ? "border-lime-300 bg-lime-300 text-black" : "border-white/20 bg-[#0d1310] text-slate-200"}`;

  return (
    <div className="min-h-screen bg-[#05070a] text-white">
      <header className="border-b border-white/10 bg-[#0d1310]">
        <div className="mx-auto flex max-w-5xl items-center justify-between p-4">
          <Link to="/" className="text-xl font-black italic text-lime-300">VYRON.</Link>
          <Link to="/login" className="text-sm text-slate-400 hover:text-lime-300">Owner login</Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl p-4">
        <h1 className="my-4 text-2xl">Find sports and fitness near you</h1>

        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            change({ city: cityText.trim() });
          }}
        >
          <input className={INPUT} placeholder="City" maxLength={100} value={cityText} onChange={(e) => setCityText(e.target.value)} />
          <select className={INPUT} value={filters.orgType} onChange={(e) => changeType(e.target.value)}>
            {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button type="submit" className={BUTTON}>Search</button>
          <button type="button" className={BUTTON} onClick={findMe}>Use my location</button>
        </form>
        {locationNote && <p className="mt-2 text-sm text-slate-400">{locationNote}</p>}

        {groupsFor(filters.orgType).map(([label, names]) => (
          <div key={label} className="mt-3">
            <p className="mb-1 text-xs font-bold uppercase text-slate-500">{label}</p>
            <div className="flex flex-wrap gap-2">
              {names.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={filters.sport === name}
                  onClick={() => change({ sport: filters.sport === name ? "" : name })}
                  className={chip(filters.sport === name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        ))}

        {amenityNames.length > 0 && (
          <div className="mt-3">
            <p className="mb-1 text-xs font-bold uppercase text-slate-500">Facilities</p>
            <div className="flex flex-wrap gap-2">
              {amenityNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={filters.amenities.includes(name)}
                  onClick={() => toggleAmenity(name)}
                  className={chip(filters.amenities.includes(name))}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.code}
              to={`/explore/${item.code}`}
              className="block overflow-hidden rounded-xl border border-white/10 bg-[#0d1310] shadow-sm transition hover:-translate-y-1 hover:border-lime-300"
            >
              {item.cover_url ? (
                <img src={item.cover_url} alt={item.name} className="h-40 w-full object-cover" />
              ) : (
                <div className="flex h-40 items-center justify-center bg-lime-300/10 text-lime-300">No photo yet</div>
              )}
              <div className="p-4">
                <h2 className="text-lg">{item.name}</h2>
                <p className="text-sm capitalize text-slate-400">
                  {[item.org_type, item.city].filter(Boolean).join(" · ")}
                  {item.distance_km !== undefined && ` · ${item.distance_km} km`}
                </p>
                {(item.sports || []).length > 0 && (
                  <p className="mt-2 text-sm font-medium text-lime-300">{item.sports.join(" · ")}</p>
                )}
                <p className="mt-1 text-sm text-slate-400">{item.amenities.join(", ")}</p>
                {item.plans_from && (
                  <p className="mt-3">
                    <span className="text-sm text-slate-400">from </span>
                    <b className="text-lg text-lime-300">{rupees(item.plans_from.price)}</b>
                    <span className="text-sm text-slate-400"> · {durationLabel(item.plans_from.duration_days)}</span>
                  </p>
                )}                
              </div>
            </Link>
          ))}
        </div>

        {loading && <p className="mt-6 text-slate-400">Loading...</p>}
        {error && <p className="mt-6 text-red-400">{error}</p>}
        {!loading && !error && items.length === 0 && <p className="mt-6 text-slate-400">No places found. Try fewer filters.</p>}
        {!loading && hasMore && (
          <button type="button" className={`${BUTTON} mt-6`} onClick={() => setFilters((old) => ({ ...old, page: old.page + 1 }))}>
            Load more
          </button>
        )}
      </main>
    </div>
  );
}