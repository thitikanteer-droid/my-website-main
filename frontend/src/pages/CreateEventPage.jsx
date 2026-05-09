import { useState, useEffect, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  ChevronRight, ChevronLeft, Save, MapPin,
  Type, DollarSign, CheckCircle,
  Image as ImageIcon, Users, Upload, X, AlertCircle
} from "lucide-react";
import { api } from "../api";

const BACKEND_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

// Venue templates: zone layouts per known venue
const VENUE_TEMPLATES = {
  "Moonlit Hall": {
    zones: [
      { zone_name: "FRONT ROW", price: 2800, total_seat: 20 },
      { zone_name: "BALCONY",   price: 1800, total_seat: 30 },
      { zone_name: "STANDING",  price: 1200, total_seat: 50 },
    ],
  },
  "Velvet Factory": {
    zones: [
      { zone_name: "GOLDEN PIT", price: 2400, total_seat: 25 },
      { zone_name: "MAIN FLOOR", price: 1500, total_seat: 45 },
    ],
  },
  "Thunder Dome": {
    zones: [
      { zone_name: "VIP PACKAGE", price: 6600, total_seat: 50 },
      { zone_name: "STANDING",    price: 5600, total_seat: 200 },
      { zone_name: "ZONE A",      price: 4700, total_seat: 100 },
      { zone_name: "ZONE B",      price: 3700, total_seat: 150 },
      { zone_name: "ZONE C",      price: 2700, total_seat: 200 },
    ],
  },
  "Impact Arena": {
    zones: [
      { zone_name: "GOLD",     price: 5500, total_seat: 60 },
      { zone_name: "SILVER",   price: 3500, total_seat: 120 },
      { zone_name: "BLUE",     price: 2000, total_seat: 200 },
    ],
  },
  default: {
    zones: [
      { zone_name: "VIP",      price: 4500, total_seat: 30 },
      { zone_name: "Standard", price: 2500, total_seat: 60 },
      { zone_name: "Economy",  price: 1500, total_seat: 100 },
    ],
  },
};

const KNOWN_VENUES = [
  {
    name: "Moonlit Hall",
    city: "Bangkok",
    address: "123 Moonlight Ave",
    capacity: 100,
  },
  {
    name: "Velvet Factory",
    city: "Bangkok",
    address: "45 Industrial Estate",
    capacity: 70,
  },
  {
    name: "Thunder Dome",
    city: "Bangkok",
    address: "Popular 3 Rd, Bangsue",
    lat: 13.8050, lng: 100.5135,
    capacity: 12000,
  },
  {
    name: "Impact Arena",
    city: "Bangkok",
    address: "Popular Rd, Pak Kret",
    lat: 13.9083, lng: 100.5469,
    capacity: 12000,
  },
];

// ─── Field-level validation ────────────────────────────────────────────────
function validateStage1(f) {
  const errs = {};
  if (!f.title.trim())      errs.title    = "Event name is required";
  if (!f.artist.trim())     errs.artist   = "Artist name is required";
  if (!f.venue_name)        errs.venue    = "Please select a venue";
  if (!f.show_date)         errs.date     = "Show date is required";
  if (!f.show_time)         errs.time     = "Show time is required";
  return errs;
}

function validateStage2(zones) {
  const errs = {};
  zones.forEach((z, i) => {
    if (!z.price || Number(z.price) <= 0) errs[i] = "Price must be > 0";
    if (!z.total_seat || Number(z.total_seat) <= 0) errs[`s${i}`] = "Seats must be > 0";
  });
  return errs;
}

export default function CreateEventPage() {
  const [searchParams] = useSearchParams();
  const navigate       = useNavigate();
  const editId         = searchParams.get("edit"); // concert_id to edit

  const [stage,      setStage]      = useState(1);
  const [errors,     setErrors]     = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [uploading,  setUploading]  = useState(false);
  const [posterPrev, setPosterPrev] = useState(null);
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    title: "", artist: "", genre: "", description: "",
    venue_name: "", venue_city: "", venue_address: "", venue_capacity: "",
    show_date: "", show_time: "",
    sales_start: "", sales_end: "",
    poster_url: "",
    zones: [],
  });

  // ── Load existing concert when editing ────────────────────────────────────
  useEffect(() => {
    if (!editId) return;
    api.adminConcerts().then(list => {
      const c = list.find(x => String(x.concert_id) === editId);
      if (!c) return;
      setForm(prev => ({
        ...prev,
        title:  c.title  || "",
        artist: c.artist || "",
        genre:  c.genre  || "",
      }));
      if (c.poster_url) {
        setPosterPrev(`${BACKEND_URL}${c.poster_url}`);
        setForm(prev => ({ ...prev, poster_url: c.poster_url }));
      }
    });
  }, [editId]);

  // ── Venue selection → auto-fill zones ────────────────────────────────────
  const handleVenueSelect = (name) => {
    const venue    = KNOWN_VENUES.find(v => v.name === name) || {};
    const template = VENUE_TEMPLATES[name] || VENUE_TEMPLATES.default;
    setForm(prev => ({
      ...prev,
      venue_name:    name,
      venue_city:    venue.city    || "",
      venue_address: venue.address || "",
      zones: template.zones.map(z => ({ ...z })),
    }));
  };

  // ── Poster upload ─────────────────────────────────────────────────────────
  const handlePosterFile = async (file) => {
    if (!file) return;
    setPosterPrev(URL.createObjectURL(file));
    setUploading(true);
    try {
      const res = await api.uploadPoster(file);
      setForm(prev => ({ ...prev, poster_url: res.url }));
    } catch (err) {
      alert("Upload failed: " + err.message);
      setPosterPrev(null);
    } finally {
      setUploading(false);
    }
  };

  // ── Stage navigation with validation ─────────────────────────────────────
  const goNext = () => {
    let errs = {};
    if (stage === 1) errs = validateStage1(form);
    if (stage === 2) errs = validateStage2(form.zones);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setStage(s => s + 1);
  };

  // ── Submit → POST /api/admin/concerts ────────────────────────────────────
  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const payload = {
        title:           form.title,
        artist:          form.artist,
        genre:           form.genre  || null,
        description:     form.description || null,
        poster_url:      form.poster_url  || null,
        venue_name:      form.venue_name,
        venue_city:      form.venue_city,
        venue_address:   form.venue_address || null,
        venue_capacity:  form.venue_capacity ? Number(form.venue_capacity) : null,
        show_date:       form.show_date,
        show_time:       form.show_time,
        sales_start:     form.sales_start || null,
        sales_end:       form.sales_end   || null,
        zones: form.zones.map(z => ({
          zone_name:  z.zone_name,
          price:      Number(z.price),
          total_seat: Number(z.total_seat),
        })),
      };
      await api.createConcert(payload);
      navigate("/admin/events");
    } catch (err) {
      alert("Failed to create event: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedVenue = KNOWN_VENUES.find(v => v.name === form.venue_name);
  const isEditing = !!editId;

  // ── Helper: zone field change ─────────────────────────────────────────────
  const setZoneField = (idx, field, val) => {
    const z = [...form.zones];
    z[idx] = { ...z[idx], [field]: val };
    setForm(prev => ({ ...prev, zones: z }));
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="createEventShell">
      <div className="createEventContent">

        {/* Stepper */}
        <div className="stepperContainer">
          {["Basic Info & Media", "Zone Pricing", "Confirmation"].map((label, idx) => {
            const s = idx + 1;
            return (
              <div key={s} className={`stepItem ${stage === s ? "active" : ""} ${stage > s ? "completed" : ""}`}>
                <div className="stepCircle">{stage > s ? <CheckCircle size={16} /> : s}</div>
                <span className="stepLabel">{label}</span>
                {s < 3 && <div className="stepLine" />}
              </div>
            );
          })}
        </div>

        {/* ───── Card ───── */}
        <div className="stageCard">

          {/* ── STAGE 1: Basic Info ── */}
          {stage === 1 && (
            <div className="stageOneGrid">
              <div className="formSection">
                <h3><Type size={18} /> Basic Information</h3>

                <Field label="Event Name *" error={errors.title}>
                  <input value={form.title} placeholder="e.g. Mono in Bangkok"
                    onChange={e => setForm({ ...form, title: e.target.value })} />
                </Field>

                <Field label="Artist(s) *" error={errors.artist}>
                  <input value={form.artist} placeholder="e.g. JAEHYUN"
                    onChange={e => setForm({ ...form, artist: e.target.value })} />
                </Field>

                <Field label="Genre">
                  <input value={form.genre} placeholder="e.g. K-POP"
                    onChange={e => setForm({ ...form, genre: e.target.value })} />
                </Field>

                <div className="inputRow">
                  <Field label="Show Date *" error={errors.date}>
                    <input type="date" value={form.show_date}
                      onChange={e => setForm({ ...form, show_date: e.target.value })} />
                  </Field>
                  <Field label="Show Time *" error={errors.time}>
                    <input type="time" value={form.show_time}
                      onChange={e => setForm({ ...form, show_time: e.target.value })} />
                  </Field>
                </div>

                <Field label="Sales Start (optional)">
                  <input type="datetime-local" value={form.sales_start}
                    onChange={e => setForm({ ...form, sales_start: e.target.value })} />
                </Field>

                <Field label={isEditing ? "Venue (locked after creation)" : "Venue *"} error={errors.venue}>
                  <select
                    value={form.venue_name}
                    disabled={isEditing}
                    onChange={e => handleVenueSelect(e.target.value)}
                    style={isEditing ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
                  >
                    <option value="">Select Location...</option>
                    {KNOWN_VENUES.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
                  </select>
                  {isEditing && (
                    <span className="ceFieldError" style={{ color: 'var(--console-gold)' }}>
                      🔒 Venue cannot be changed after creation (seats already assigned)
                    </span>
                  )}
                </Field>

                {/* Poster Upload */}
                <Field label="Concert Poster (optional)">
                  <div
                    className={`posterDropzone ${posterPrev ? "hasImage" : ""}`}
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => { e.preventDefault(); handlePosterFile(e.dataTransfer.files[0]); }}
                    onClick={() => fileRef.current?.click()}
                  >
                    {posterPrev ? (
                      <>
                        <img src={posterPrev} alt="Poster" className="posterThumb" />
                        <button className="removePoster" onClick={e => {
                          e.stopPropagation();
                          setPosterPrev(null);
                          setForm(p => ({ ...p, poster_url: "" }));
                        }}><X size={14} /></button>
                        {uploading && <div className="uploadingOverlay">Uploading...</div>}
                      </>
                    ) : (
                      <div className="dropzoneInner">
                        <Upload size={32} strokeWidth={1.5} />
                        <p>Drag & drop or <span>browse</span></p>
                        <small>PNG, JPG, WEBP · max 10MB</small>
                      </div>
                    )}
                    <input ref={fileRef} type="file" accept="image/*" hidden
                      onChange={e => handlePosterFile(e.target.files[0])} />
                  </div>
                </Field>
              </div>

              {/* Venue Preview */}
              <div className="previewSection">
                <h3><MapPin size={18} /> Venue Info</h3>
                <div className="layoutPreviewBox" style={{ aspectRatio: 'unset', minHeight: 280 }}>
                  {form.venue_name ? (
                    <div className="venueInfoCard">
                      {/* CSS Seating Chart Preview */}
                      <div className="seatingPlanPreview">
                        <div className="stageBox">STAGE</div>
                        <div className="zonesLayout">
                          {(VENUE_TEMPLATES[form.venue_name] || VENUE_TEMPLATES.default).zones.map((z, i) => (
                            <div key={i} className="zoneBox">
                              <div className="zoneBoxHeader">{z.zone_name}</div>
                              <div className="zoneBoxBody">
                                <div className="zoneBoxPrice">฿{Number(z.price).toLocaleString()}</div>
                                <div className="zoneBoxSeats">{z.total_seat}/{z.total_seat} available</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="venueInfoName">{form.venue_name}</div>
                      <div className="venueInfoDetail">📍 {selectedVenue?.address || ""}</div>
                      <div className="venueInfoDetail">🏙️ {selectedVenue?.city || ""}</div>
                    </div>
                  ) : (
                    <div className="layoutPlaceholder">
                      <ImageIcon size={48} strokeWidth={1} />
                      <p>Select a venue to preview</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── STAGE 2: Zone Pricing ── */}
          {stage === 2 && (
            <div className="stageTwoContent">
              <div className="pricingHeader">
                <h3><DollarSign size={18} /> Zone Configuration</h3>
                <p>Set ticket prices &amp; seat counts for <strong>{form.venue_name}</strong></p>
              </div>

              <div className="zonesList">
                {form.zones.map((zone, idx) => (
                  <div className={`zonePriceItem ${errors[idx] || errors[`s${idx}`] ? "zoneError" : ""}`} key={idx}>
                    <div className="zoneInfo">
                      <input
                        className="zoneNameInput"
                        value={zone.zone_name}
                        onChange={e => setZoneField(idx, "zone_name", e.target.value)}
                      />
                      <div className="zoneSeatRow">
                        <Users size={12} />
                        <input
                          type="number"
                          className="zoneSeatInput"
                          value={zone.total_seat}
                          min="1"
                          onChange={e => setZoneField(idx, "total_seat", e.target.value)}
                        />
                        <span>seats</span>
                        {errors[`s${idx}`] && <span className="zoneFieldErr">{errors[`s${idx}`]}</span>}
                      </div>
                    </div>
                    <div className="priceInput">
                      <span>฿</span>
                      <input
                        type="number" value={zone.price} min="0"
                        onChange={e => setZoneField(idx, "price", e.target.value)}
                      />
                    </div>
                    {errors[idx] && <span className="zoneFieldErr">{errors[idx]}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── STAGE 3: Review ── */}
          {stage === 3 && (
            <div className="stageThreeContent">
              <h3 style={{ marginBottom: 28 }}>Review & Confirm</h3>
              <div className="reviewLayout">
                {posterPrev && <img src={posterPrev} alt="Poster" className="reviewPoster" />}
                <div className="reviewSummary">
                  <div className="reviewItem"><strong>Event</strong>      <span>{form.title}</span></div>
                  <div className="reviewItem"><strong>Artist</strong>     <span>{form.artist}</span></div>
                  <div className="reviewItem"><strong>Venue</strong>      <span>{form.venue_name}, {form.venue_city}</span></div>
                  <div className="reviewItem"><strong>Date & Time</strong><span>{form.show_date} · {form.show_time}</span></div>
                  <div className="reviewZones">
                    <strong style={{ marginBottom: 12, display: "block" }}>Zone Pricing</strong>
                    {form.zones.map((z, i) => (
                      <div key={i} className="reviewZoneRow">
                        <span>{z.zone_name} <small style={{ color: "var(--console-muted)" }}>({z.total_seat} seats)</small></span>
                        <strong>฿{Number(z.price).toLocaleString()}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="createActions">
          {stage > 1
            ? <button className="ceBtnBack" onClick={() => { setErrors({}); setStage(s => s - 1); }}>
                <ChevronLeft size={18} /> Back
              </button>
            : <button className="ceBtnBack" onClick={() => navigate("/admin")}>
                <ChevronLeft size={18} /> Cancel
              </button>
          }
          {stage < 3
            ? <button className="ceBtnNext" onClick={goNext}>
                Next Step <ChevronRight size={18} />
              </button>
            : <button className="ceBtnSubmit" onClick={handleSubmit} disabled={submitting}>
                <Save size={18} /> {submitting ? "Saving…" : "Create Event"}
              </button>
          }
        </div>

      </div>
    </div>
  );
}

// ─── Helper Components ────────────────────────────────────────────────────
function Field({ label, error, children }) {
  return (
    <div className="ceInputGroup">
      <label>{label}</label>
      {children}
      {error && (
        <span className="ceFieldError">
          <AlertCircle size={12} /> {error}
        </span>
      )}
    </div>
  );
}
