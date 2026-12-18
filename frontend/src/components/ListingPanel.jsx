import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ImagePlus, MapPin, Star, Trash2, X } from "lucide-react";
import { api, errorText } from "../api";
import Field from "./Field";
import { groupsFor, isAllowed, offersLabel } from "../sports";

const TYPES = [["gym", "Gym"], ["turf", "Turf"], ["academy", "Academy"], ["club", "Club"]];
const MAX_PHOTOS = 8;

function toForm(data) {
  return {
    org_type: data.org_type || "gym",
    description: data.description || "",
    latitude: data.latitude ?? "",
    longitude: data.longitude ?? "",
    public_phone: data.public_phone || "",
    whatsapp_number: data.whatsapp_number || "",
    amenities: data.amenities || [],
    sports: data.sports || [],
    is_public: Boolean(data.is_public),
  };
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
          : "border-white/10 bg-slate-950/60 text-slate-300 hover:bg-white/[0.06]"
      }`}
    >
      {children}
    </button>
  );
}

// Empty box means "no value". Otherwise exactly 6 decimals, as the server stores them.
const toCoord = (value) => (String(value).trim() === "" ? null : Number(value));

export default function ListingPanel() {
  const fileRef = useRef(null);
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState("");
  const [gym, setGym] = useState(null);
  const [amenityOptions, setAmenityOptions] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [locNote, setLocNote] = useState("");

  useEffect(() => {
    let cancelled = false;
    api("/marketplace/listing/")
      .then((data) => {
        if (cancelled) return;
        const next = toForm(data);
        setForm(next);
        setSaved(JSON.stringify(next));
        setGym(data.gym);
        setAmenityOptions(data.amenity_options || []);
        setPhotos(data.photos || []);
      })
      .catch((err) => !cancelled && setError(errorText(err)));
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = form !== null && JSON.stringify(form) !== saved;
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  // Switching type drops sports that the new type cannot offer
  // (a gym cannot offer Football, a club cannot offer Yoga).
  function changeType(orgType) {
    setForm((f) => ({
      ...f,
      org_type: orgType,
      sports: f.sports.filter((s) => isAllowed(orgType, s)),
    }));
  }

  const toggle = (field, value) =>
    setForm((f) => ({
      ...f,
      [field]: f[field].includes(value) ? f[field].filter((v) => v !== value) : [...f[field], value],
    }));

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocNote("This browser cannot share a location. Type the numbers instead.");
      return;
    }
    setLocNote("Finding you...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((f) => ({
          ...f,
          latitude: coords.latitude.toFixed(6),
          longitude: coords.longitude.toFixed(6),
        }));
        setLocNote("Location filled in. Stand at your venue for the best result, then save.");
      },
      () => setLocNote("Location not shared. Type the numbers instead."),
    );
  }

  async function save() {
    if (!dirty) return;
    setError("");
    setNotice("");
    const lat = toCoord(form.latitude);
    const lng = toCoord(form.longitude);
    if ((lat !== null && !Number.isFinite(lat)) || (lng !== null && !Number.isFinite(lng))) {
      setError("Latitude and longitude must be numbers.");
      return;
    }
    setBusy(true);
    try {
      const data = await api("/marketplace/listing/", {
        method: "PATCH",
        body: {
          org_type: form.org_type,
          description: form.description.trim(),
          latitude: lat === null ? null : lat.toFixed(6),
          longitude: lng === null ? null : lng.toFixed(6),
          public_phone: form.public_phone.trim(),
          whatsapp_number: form.whatsapp_number.trim(),
          amenities: form.amenities,
          sports: form.sports,
          is_public: form.is_public,
        },
      });
      const next = toForm(data);
      setForm(next);
      setSaved(JSON.stringify(next));
      setPhotos(data.photos || []);
      setNotice("Marketplace listing saved.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  // Photos save by themselves, so refresh only the photos and keep unsaved edits.
  async function refreshPhotos() {
    const data = await api("/marketplace/listing/");
    setPhotos(data.photos || []);
  }

  async function uploadPhotos(e) {
    const files = [...e.target.files];
    e.target.value = "";
    if (files.length === 0) return;
    setPhotoBusy(true);
    setError("");
    try {
      for (const file of files) {
        const body = new FormData();
        body.append("image", file);
        await api("/marketplace/listing/photos/", { method: "POST", body });
      }
    } catch (err) {
      setError(errorText(err));
    }
    try {
      await refreshPhotos();
    } catch (err) {
      setError(errorText(err));
    }
    setPhotoBusy(false);
  }

  async function photoAction(id, options) {
    setPhotoBusy(true);
    setError("");
    try {
      await api(`/marketplace/listing/photos/${id}/`, options);
      await refreshPhotos();
    } catch (err) {
      setError(errorText(err));
    }
    setPhotoBusy(false);
  }

  if (form === null) {
    return error ? (
      <p role="alert" className="text-xs text-rose-300">{error}</p>
    ) : (
      <div className="skeleton h-48 rounded-2xl" />
    );
  }

  const textarea =
    "w-full rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 focus:border-emerald-400 focus:outline-none";

  return (
    // Enter inside a box must not submit the big Settings form behind this panel.
    <div
      className="space-y-5"
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault();
      }}
    >
      <div className="border-b border-white/[0.06] pb-3">
        <h2 className="text-base font-bold text-slate-100">Marketplace Listing</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          What visitors see on VYRON. Nothing is public until you switch it on below. This tab has its own
          Save button.
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="p-1 hover:text-white"><X size={14} /></button>
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-200">
          <span className="flex items-center gap-2"><CheckCircle2 size={14} className="text-emerald-400" />{notice}</span>
          <button type="button" onClick={() => setNotice("")} className="p-1 hover:text-white"><X size={14} /></button>
        </div>
      )}

      {gym && (
        <p className="rounded-xl border border-white/[0.06] bg-slate-950/60 p-3 text-xs text-slate-400">
          Name, city, address and timings come from the <b className="text-slate-200">General &amp; Branding</b> tab:{" "}
          {[gym.name, gym.address, gym.city].filter(Boolean).join(", ") || "not filled in yet"}.
        </p>
      )}

      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-300">What kind of business is this?</p>
        <div className="flex flex-wrap gap-2">
          {TYPES.map(([value, label]) => (
            <Chip key={value} active={form.org_type === value} onClick={() => changeType(value)}>{label}</Chip>
          ))}
        </div>
      </div>

      {groupsFor(form.org_type).map(([label, names]) => (
        <div key={label} className="space-y-2">
          <p className="text-xs font-semibold text-slate-300">{offersLabel(form.org_type)} you offer</p>
          <div className="flex flex-wrap gap-2">
            {names.map((name) => (
              <Chip key={name} active={form.sports.includes(name)} onClick={() => toggle("sports", name)}>{name}</Chip>
            ))}
          </div>
        </div>
      ))}

      <div>
        <p className="mb-1 text-sm font-medium text-slate-300">About your place</p>
        <textarea rows={4} maxLength={2000} className={textarea} value={form.description} onChange={set("description")} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Public phone" value={form.public_phone} onChange={set("public_phone")} maxLength={20} />
        <Field label="WhatsApp number" value={form.whatsapp_number} onChange={set("whatsapp_number")} maxLength={20} />
      </div>

      <div className="space-y-2">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Latitude" inputMode="decimal" value={form.latitude} onChange={set("latitude")} placeholder="e.g. 17.659920" />
          <Field label="Longitude" inputMode="decimal" value={form.longitude} onChange={set("longitude")} placeholder="e.g. 75.906387" />
        </div>
        <button
          type="button"
          onClick={useMyLocation}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
        >
          <MapPin size={14} className="text-emerald-400" /> Use my current location
        </button>
        {locNote && <p className="text-[11px] text-slate-400">{locNote}</p>}
      </div>

      {amenityOptions.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-300">Facilities</p>
          <div className="flex flex-wrap gap-2">
            {amenityOptions.map(({ id, name }) => (
              <Chip key={id} active={form.amenities.includes(id)} onClick={() => toggle("amenities", id)}>{name}</Chip>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-slate-950/60 p-3.5">
        <div>
          <p className="text-xs font-bold text-slate-100">Show on the VYRON marketplace</p>
          <p className="text-[11px] text-slate-400">Needs latitude and longitude. Switch off any time.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={form.is_public}
          aria-label="Show on the VYRON marketplace"
          onClick={() => setForm((f) => ({ ...f, is_public: !f.is_public }))}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150 ${form.is_public ? "bg-emerald-500" : "bg-slate-700"}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-150 ${form.is_public ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </div>

      <div className="flex items-center justify-end gap-2.5">
        {dirty && (
          <button type="button" onClick={() => setForm(JSON.parse(saved))} className="rounded-xl border border-white/10 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5">
            Discard
          </button>
        )}
        <button
          type="button"
          onClick={save}
          disabled={busy || !dirty}
          className="whitespace-nowrap rounded-xl bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
        >
          {busy ? "Saving..." : "Save Listing"}
        </button>
      </div>

      <div className="space-y-3 border-t border-white/[0.06] pt-5">
        <div>
          <h3 className="text-sm font-bold text-slate-100">Photos</h3>
          <p className="text-[11px] text-slate-400">
            Up to {MAX_PHOTOS} photos, PNG, JPG or WebP, 5 MB each. Photos save immediately. The cover photo is shown on search cards.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map((photo) => (
            <div key={photo.id} className="overflow-hidden rounded-xl border border-white/10 bg-slate-950">
              <img src={photo.url} alt="" className="h-24 w-full object-cover" />
              <div className="flex items-center justify-between gap-1 p-1.5">
                {photo.is_cover ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300"><Star size={12} /> Cover</span>
                ) : (
                  <button type="button" disabled={photoBusy} onClick={() => photoAction(photo.id, { method: "PATCH", body: { is_cover: true } })} className="text-[11px] font-semibold text-slate-300 hover:text-emerald-300">
                    Make cover
                  </button>
                )}
                <button type="button" aria-label="Delete photo" disabled={photoBusy} onClick={() => photoAction(photo.id, { method: "DELETE" })} className="p-1 text-slate-400 hover:text-rose-400">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={photoBusy || photos.length >= MAX_PHOTOS}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
        >
          <ImagePlus size={14} className="text-emerald-400" />
          {photoBusy ? "Working..." : "Add photos"}
        </button>
        <input ref={fileRef} type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={uploadPhotos} className="hidden" />
      </div>
    </div>
  );
}