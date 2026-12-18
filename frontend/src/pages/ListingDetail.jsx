import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { offersLabel } from "../sports";
import { durationLabel, per30, rupees } from "../plans";

// WhatsApp wants digits only, with the country code. 10-digit numbers get India's 91.
function whatsappLink(number) {
  let digits = number.replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}`;
}

export default function ListingDetail() {
  const { code } = useParams();
  const [place, setPlace] = useState(null);
  const [error, setError] = useState("");
  const [photoIndex, setPhotoIndex] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setPlace(null);
    setError("");
    setPhotoIndex(0);
    fetch(`/api/marketplace/public/listings/${encodeURIComponent(code)}/`, { signal: controller.signal })
      .then((res) => {
        if (res.status === 404) throw new Error("This place was not found.");
        if (!res.ok) throw new Error("Could not load this place.");
        return res.json();
      })
      .then(setPlace)
      .catch((err) => err.name !== "AbortError" && setError(err.message));
    return () => controller.abort();
  }, [code]);

  const shell = (children) => (
    <div className="min-h-screen bg-[#05070a] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-5xl items-center justify-between p-4">
          <Link to="/" className="text-xl font-black italic text-lime-300">VYRON.</Link>
          <Link to="/explore" className="flex items-center gap-1 text-sm text-slate-300 hover:text-lime-300">
            <ArrowLeft size={16} /> All places
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-4">{children}</main>
    </div>
  );

  if (error) return shell(<p className="mt-8 text-red-400">{error}</p>);
  if (!place) return shell(<div className="mt-4 h-72 animate-pulse rounded-2xl bg-white/5" />);

  const photos = place.photos || [];
  const sports = place.sports || [];
  const plans = place.plans || [];
  const city = place.city || "";
  const lat = Number(place.latitude);
  const lng = Number(place.longitude);
  const box = `${lng - 0.006},${lat - 0.004},${lng + 0.006},${lat + 0.004}`;

  return shell(
    <>
      {photos.length > 0 ? (
        <div>
          <img src={photos[photoIndex]} alt={place.name} className="h-72 w-full rounded-2xl object-cover sm:h-96" />
          {photos.length > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {photos.map((url, i) => (
                <button key={url} type="button" onClick={() => setPhotoIndex(i)} aria-label={`Photo ${i + 1}`}
                  className={`shrink-0 overflow-hidden rounded-lg border-2 ${i === photoIndex ? "border-lime-300" : "border-transparent opacity-60"}`}>
                  <img src={url} alt="" className="h-16 w-24 object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex h-56 items-center justify-center rounded-2xl bg-lime-300/10 text-lime-300">No photos yet</div>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <p className="text-sm font-bold uppercase text-lime-300">{place.org_type}</p>
          <h1 className="mt-1 text-4xl font-black italic">{place.name}</h1>
          <p className="mt-2 flex items-center gap-1 text-slate-400">
            <MapPin size={16} /> {place.address && place.address.toLowerCase().includes(city.toLowerCase()) ? place.address : [place.address, city].filter(Boolean).join(", ")}
          </p>

          {place.description && <p className="mt-6 whitespace-pre-line text-slate-200">{place.description}</p>}

          {sports.length > 0 && (
            <div className="mt-6">
              <h2 className="text-lg">{offersLabel(place.org_type)}</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {sports.map((name) => (
                  <span key={name} className="rounded-full bg-lime-300 px-3 py-1 text-sm font-semibold text-black">{name}</span>
                ))}
              </div>
            </div>
          )}

          {plans.length > 0 && (
            <div className="mt-6">
              <h2 className="text-lg">Membership plans</h2>
              <ul className="mt-2 grid gap-3 sm:grid-cols-2">
                {plans.map((plan) => (
                  <li key={`${plan.name}-${plan.duration_days}`} className="rounded-xl border border-white/10 bg-[#0d1310] p-4">
                    <p className="font-bold">{plan.name}</p>
                    <p className="text-sm text-slate-400">{durationLabel(plan.duration_days)}</p>
                    <p className="mt-2 text-2xl font-black text-lime-300">{rupees(plan.price)}</p>
                    {Number(plan.duration_days) !== 30 && (
                      <p className="text-xs text-slate-400">{rupees(Math.round(per30(plan.price, plan.duration_days)))} per 30 days</p>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-slate-500">Prices are set by the gym. Call or WhatsApp them to join.</p>
            </div>
          )}

          {place.amenities.length > 0 && (
            <div className="mt-6">
              <h2 className="text-lg">Facilities</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {place.amenities.map((name) => (
                  <span key={name} className="rounded-full border border-white/20 px-3 py-1 text-sm">{name}</span>
                ))}
              </div>
            </div>
          )}

          {place.timings && (
            <div className="mt-6">
              <h2 className="flex items-center gap-2 text-lg"><Clock size={18} /> Timings</h2>
              <p className="mt-2 whitespace-pre-line text-slate-300">{place.timings}</p>
            </div>
          )}
        </section>

        <aside className="space-y-3">
          {place.public_phone && (
            <a href={`tel:${place.public_phone}`} className="flex items-center justify-center gap-2 rounded-full bg-lime-300 py-3 font-bold text-black hover:bg-lime-200">
              <Phone size={18} /> Call {place.public_phone}
            </a>
          )}
          {place.whatsapp_number && (
            <a href={whatsappLink(place.whatsapp_number)} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-full border border-lime-300 py-3 font-bold text-lime-300 hover:bg-lime-300/10">
              <MessageCircle size={18} /> WhatsApp
            </a>
          )}
          <iframe title={`Map of ${place.name}`} loading="lazy" className="h-56 w-full rounded-2xl border-0"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${box}&layer=mapnik&marker=${lat},${lng}`} />
          <a href={`https://www.google.com/maps?q=${lat},${lng}`} target="_blank" rel="noopener noreferrer"
            className="block text-center text-sm text-lime-300 hover:underline">Open in Google Maps</a>
        </aside>
      </div>
    </>,
  );
}