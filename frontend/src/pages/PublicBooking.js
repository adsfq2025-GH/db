import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import api from "../lib/api";
import { LogoVideo } from "../components/brand";
import { PageLoader } from "../components/common";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Calendar } from "../components/ui/calendar";
import { Clock, Check, Minus, Plus, MapPin, CalendarCheck, Loader2, Sparkles, ShieldCheck, ChevronRight } from "lucide-react";

const money = (n, c = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency: c }).format(n || 0);

function calcPricing(s, taxRate, sel) {
  if (!s) return { base: 0, qty: 0, addon: 0, subtotal: 0, tax: 0, total: 0, duration: 30, addons: [] };
  let base, duration;
  if (s.pricing_type === "hourly") {
    const min = s.min_hours || 1; const h = Math.max(sel.hours || min, min);
    base = (s.hourly_rate || 0) * h; duration = Math.round(h * 60);
  } else { base = s.price || 0; duration = s.duration || 30; }
  let qty = 0;
  if (s.quantity_enabled) { const q = Math.max(sel.quantity || s.quantity_min || 1, s.quantity_min || 1); qty = q * (s.quantity_unit_price || 0); }
  const addons = (s.addons || []).filter((a) => (sel.addonIds || []).includes(a.id));
  const addon = addons.reduce((t, a) => t + (a.price || 0), 0);
  const addonDur = addons.reduce((t, a) => t + (a.duration || 0), 0);
  const subtotal = base + qty + addon;
  const tax = subtotal * (taxRate || 0) / 100;
  return { base, qty, addon, subtotal, tax, total: subtotal + tax, duration: duration + addonDur, addons };
}

export default function PublicBooking() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [biz, setBiz] = useState(null);
  const [services, setServices] = useState([]);
  const [taxRate, setTaxRate] = useState(0);
  const [taxLabel, setTaxLabel] = useState("Tax");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [service, setService] = useState(null);
  const [hours, setHours] = useState(1);
  const [quantity, setQuantity] = useState(1);
  const [addonIds, setAddonIds] = useState([]);
  const [staff, setStaff] = useState(null);
  const [date, setDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [time, setTime] = useState(null);
  const [slotStaffId, setSlotStaffId] = useState(null);
  const [details, setDetails] = useState({ name: "", email: "", phone: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);
  const [verifying, setVerifying] = useState(false);

  const pricing = useMemo(() => calcPricing(service, taxRate, { hours, quantity, addonIds }), [service, taxRate, hours, quantity, addonIds]);

  useEffect(() => {
    (async () => {
      try {
        const [b, s] = await Promise.all([api.get(`/public/business/${slug}`), api.get(`/public/services/${slug}`)]);
        setBiz(b.data.data); setServices(s.data.data); setTaxRate(s.data.tax_rate || 0); setTaxLabel(s.data.tax_label || "Tax");
      } catch (e) { setError(e.response?.data?.detail || "This booking page is unavailable."); }
      finally { setLoading(false); }
    })();
  }, [slug]);

  // payment return
  useEffect(() => {
    const sid = params.get("session_id");
    if (!sid) return;
    setVerifying(true);
    let n = 0;
    const poll = async () => {
      try {
        const r = await api.get(`/public/booking-status/${sid}`);
        if (r.data.data.payment_status === "paid") { setSuccess(r.data.data); setVerifying(false); setParams({}); return; }
        if (r.data.data.status === "expired") { toast.error("Payment session expired."); setVerifying(false); setParams({}); return; }
      } catch (e) {}
      if (n++ < 6) setTimeout(poll, 2000); else { setVerifying(false); setParams({}); }
    };
    poll();
  }, []); // eslint-disable-line

  const loadSlots = useCallback(() => {
    if (!date || !service) return;
    setSlotsLoading(true); setTime(null); setSlotStaffId(null);
    const ds = date.toISOString().slice(0, 10);
    api.get(`/public/availability/${slug}`, { params: { date: ds, service_id: service.id, staff_id: staff?.id || "", duration: pricing.duration } })
      .then((r) => setSlots(r.data.data.slots)).catch(() => setSlots([])).finally(() => setSlotsLoading(false));
  }, [date, service, staff, slug, pricing.duration]);
  useEffect(() => { loadSlots(); }, [loadSlots]);

  const accent = biz?.primary_color || "#1a1f36";
  const currency = biz?.currency || "USD";

  const selectService = (s) => {
    setService(s); setStaff(null); setTime(null); setDate(null);
    setHours(s.min_hours || 1); setQuantity(s.quantity_min || 1); setAddonIds([]);
  };
  const toggleAddon = (id) => setAddonIds((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);

  const canPay = service && date && time && details.name && details.email;

  const pay = async () => {
    setSubmitting(true);
    try {
      const ds = date.toISOString().slice(0, 10);
      const res = await api.post(`/public/book/${slug}`, {
        service_id: service.id, staff_id: staff?.id || slotStaffId || null, date: ds, time,
        hours: service.pricing_type === "hourly" ? hours : null,
        quantity: service.quantity_enabled ? quantity : null, addon_ids: addonIds,
        name: details.name, email: details.email, phone: details.phone, notes: details.notes,
        origin_url: window.location.origin,
      });
      if (res.data.data.requires_payment) { window.location.href = res.data.data.url; return; }
      setSuccess({ booking: res.data.data.booking, service_name: service.name, business_name: biz.name, staff_name: staff?.name });
    } catch (e) { toast.error(e.response?.data?.detail || "Booking failed. Try another slot."); }
    finally { setSubmitting(false); }
  };

  const downloadIcs = () => {
    const b = success.booking;
    const dt = (iso) => iso.replace(/[-:]/g, "").replace(/\.\d+/, "").replace("+0000", "Z");
    const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:${success.service_name} at ${success.business_name}\nDTSTART:${dt(b.start_time)}\nDTEND:${dt(b.end_time)}\nEND:VEVENT\nEND:VCALENDAR`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "appointment.ics"; a.click();
  };

  if (loading) return <PageLoader />;
  if (error) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted/30 p-6 text-center">
      <LogoVideo size={80} /><h1 className="font-heading text-2xl font-bold mt-6 text-navy">Unavailable</h1><p className="text-muted-foreground mt-2 max-w-sm">{error}</p>
    </div>
  );

  if (verifying) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted/30 gap-4">
      <Loader2 className="w-10 h-10 animate-spin text-gold" /><p className="text-muted-foreground">Confirming your payment…</p>
    </div>
  );

  if (success) return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-2xl border shadow-sm max-w-md w-full p-8 text-center" data-testid="booking-success">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }} className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center mx-auto"><CalendarCheck className="w-10 h-10 text-success" /></motion.div>
        <h2 className="font-heading text-2xl font-bold text-navy mt-5">You're booked!</h2>
        <p className="text-muted-foreground mt-2">A confirmation has been sent to your email.</p>
        <div className="bg-muted/40 rounded-xl divide-y mt-6 text-left">
          {[["Service", success.service_name], ["With", success.staff_name || "Any"],
            ["When", new Date(success.booking.start_time).toLocaleString("en-US", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" })],
            ["Paid", money(success.booking.total_price, currency)]].map(([k, v]) => (
            <div key={k} className="flex justify-between p-3.5 text-sm"><span className="text-muted-foreground">{k}</span><span className="font-medium text-navy">{v}</span></div>
          ))}
        </div>
        <Button onClick={downloadIcs} variant="outline" className="mt-6" data-testid="booking-add-calendar"><CalendarCheck className="w-4 h-4 mr-2" />Add to Calendar</Button>
      </motion.div>
    </div>
  );

  const Stepper = ({ value, set, min, max, step = 1, suffix }) => (
    <div className="flex items-center gap-3">
      <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={() => set(Math.max(min, +(value - step).toFixed(2)))} data-testid="stepper-minus"><Minus className="w-4 h-4" /></Button>
      <div className="font-heading font-bold text-navy text-lg w-20 text-center">{value}{suffix}</div>
      <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={() => set(Math.min(max, +(value + step).toFixed(2)))} data-testid="stepper-plus"><Plus className="w-4 h-4" /></Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/30 pb-28 lg:pb-0">
      <div className="relative h-40 sm:h-52 gradient-navy overflow-hidden">
        {biz.cover_image_url && <img src={biz.cover_image_url} alt="" className="w-full h-full object-cover opacity-60" />}
        <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(26,31,54,0.9), rgba(26,31,54,0.3))" }} />
      </div>

      <div className="max-w-6xl mx-auto px-4 -mt-14 relative z-10">
        <div className="bg-card rounded-2xl border shadow-sm p-5 flex items-center gap-4 mb-6">
          {biz.logo_url ? <img src={biz.logo_url} alt={biz.name} className="w-16 h-16 rounded-xl object-cover border" /> :
            <div className="w-16 h-16 rounded-xl flex items-center justify-center text-white font-heading font-bold text-2xl" style={{ backgroundColor: accent }}>{biz.name[0]}</div>}
          <div className="flex-1">
            <h1 className="font-heading text-xl font-bold text-navy" data-testid="booking-business-name">{biz.name}</h1>
            {biz.welcome_message && <p className="text-sm text-muted-foreground mt-0.5">{biz.welcome_message}</p>}
            {biz.city && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="w-3 h-3" />{biz.city}{biz.state ? `, ${biz.state}` : ""}</p>}
          </div>
        </div>

        <div className="grid lg:grid-cols-[360px_1fr] gap-6 items-start">
          {/* LEFT — live order summary */}
          <div className="lg:sticky lg:top-6 order-2 lg:order-1">
            <div className="bg-card rounded-2xl border shadow-sm overflow-hidden" data-testid="order-summary">
              <div className="px-5 py-4 gradient-navy text-white">
                <div className="text-xs uppercase tracking-widest text-white/50">Order summary</div>
                <div className="font-heading text-3xl font-bold mt-1" data-testid="summary-total">{money(pricing.total, currency)}</div>
                <div className="text-xs text-white/50">total{taxRate ? " incl. tax" : ""}</div>
              </div>
              <div className="p-5 space-y-3">
                {!service ? <p className="text-sm text-muted-foreground text-center py-4">Select a service to begin.</p> : (
                  <>
                    <Row label={service.name + (service.pricing_type === "hourly" ? ` · ${hours} hr${hours > 1 ? "s" : ""}` : "")} value={money(pricing.base, currency)} bold />
                    {service.quantity_enabled && pricing.qty > 0 && <Row label={`${service.quantity_label} × ${Math.max(quantity, service.quantity_min || 1)}`} value={money(pricing.qty, currency)} />}
                    {pricing.addons.map((a) => <Row key={a.id} label={`+ ${a.name}`} value={money(a.price, currency)} sub />)}
                    <div className="border-t pt-3 space-y-1.5">
                      <Row label="Subtotal" value={money(pricing.subtotal, currency)} />
                      {taxRate > 0 && <Row label={`${taxLabel} (${taxRate}%)`} value={money(pricing.tax, currency)} sub />}
                    </div>
                    <div className="border-t pt-3"><Row label="Total" value={money(pricing.total, currency)} bold big /></div>
                    {date && time && <div className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1"><Clock className="w-3.5 h-3.5" />{date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} at {time} · {pricing.duration} min</div>}
                  </>
                )}
                <Button onClick={pay} disabled={!canPay || submitting} className="w-full h-12 bg-gold hover:bg-gold/90 text-navy font-semibold text-base hidden lg:flex mt-2" data-testid="pay-now-button">
                  {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
                  {pricing.total > 0 ? `Pay ${money(pricing.total, currency)} & Book` : "Confirm Booking"}
                </Button>
                <p className="text-[11px] text-muted-foreground text-center hidden lg:block">Secure payment via Stripe</p>
              </div>
            </div>
          </div>

          {/* RIGHT — selections */}
          <div className="space-y-6 order-1 lg:order-2">
            {/* Service */}
            <Section num={1} title="Choose a service">
              <div className="space-y-2.5">
                {services.length === 0 && <p className="text-muted-foreground text-sm">No services available yet.</p>}
                {services.map((s) => {
                  const active = service?.id === s.id;
                  const from = s.pricing_type === "hourly" ? `${money(s.hourly_rate, currency)}/hr · min ${s.min_hours}h` : money(s.price, currency);
                  return (
                    <button key={s.id} onClick={() => selectService(s)} data-testid={`booking-service-${s.id}`}
                      className={`w-full text-left rounded-xl border-2 p-4 transition-all flex items-center justify-between ${active ? "border-gold bg-gold/5" : "border-border hover:border-navy/30"}`}>
                      <div><div className="font-semibold text-navy flex items-center gap-2">{active && <Check className="w-4 h-4 text-gold" />}{s.name}</div>
                        {s.description && <div className="text-sm text-muted-foreground mt-0.5">{s.description}</div>}
                        <div className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{s.pricing_type === "hourly" ? `${s.min_hours}h min` : `${s.duration} min`}</div>
                      </div>
                      <div className="text-right font-heading font-bold text-navy whitespace-nowrap">{from}</div>
                    </button>
                  );
                })}
              </div>
            </Section>

            {/* Configure */}
            {service && (service.pricing_type === "hourly" || service.quantity_enabled || (service.addons || []).length > 0) && (
              <Section num={2} title="Customize">
                <div className="space-y-5">
                  {service.pricing_type === "hourly" && (
                    <div className="flex items-center justify-between"><div><div className="font-medium text-navy">Hours</div><div className="text-xs text-muted-foreground">Minimum {service.min_hours} hrs · {money(service.hourly_rate, currency)}/hr</div></div>
                      <Stepper value={hours} set={setHours} min={service.min_hours || 1} max={24} step={0.5} suffix="h" /></div>
                  )}
                  {service.quantity_enabled && (
                    <div className="flex items-center justify-between"><div><div className="font-medium text-navy">{service.quantity_label}</div><div className="text-xs text-muted-foreground">{money(service.quantity_unit_price, currency)} each</div></div>
                      <Stepper value={Math.max(quantity, service.quantity_min || 1)} set={setQuantity} min={service.quantity_min || 1} max={service.quantity_max || 20} suffix="" /></div>
                  )}
                  {(service.addons || []).length > 0 && (
                    <div><div className="font-medium text-navy mb-2">Add-ons</div>
                      <div className="space-y-2">
                        {service.addons.map((a) => {
                          const on = addonIds.includes(a.id);
                          return (
                            <button key={a.id} onClick={() => toggleAddon(a.id)} data-testid={`booking-addon-${a.id}`}
                              className={`w-full flex items-center justify-between rounded-xl border-2 p-3 transition-all ${on ? "border-gold bg-gold/5" : "border-border hover:border-navy/30"}`}>
                              <span className="flex items-center gap-2.5 text-sm font-medium text-navy"><span className={`w-5 h-5 rounded-md border flex items-center justify-center ${on ? "bg-gold border-gold" : "border-muted-foreground/40"}`}>{on && <Check className="w-3.5 h-3.5 text-navy" />}</span>{a.name}</span>
                              <span className="font-semibold text-navy text-sm">+{money(a.price, currency)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </Section>
            )}

            {/* Staff */}
            {service && service.staff?.length > 0 && (
              <Section num={3} title="Choose a professional">
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <button onClick={() => setStaff(null)} data-testid="booking-staff-any" className={`flex items-center gap-3 rounded-xl border-2 p-3 transition-all ${!staff ? "border-gold bg-gold/5" : "border-border hover:border-navy/30"}`}>
                    <div className="w-10 h-10 rounded-full bg-gold/15 flex items-center justify-center"><Sparkles className="w-5 h-5 text-gold" /></div><span className="font-medium text-navy">Any available</span>
                  </button>
                  {service.staff.map((st) => (
                    <button key={st.id} onClick={() => setStaff(st)} data-testid={`booking-staff-${st.id}`} className={`flex items-center gap-3 rounded-xl border-2 p-3 transition-all ${staff?.id === st.id ? "border-gold bg-gold/5" : "border-border hover:border-navy/30"}`}>
                      {st.avatar_url ? <img src={st.avatar_url} className="w-10 h-10 rounded-full object-cover" alt={st.name} /> : <div className="w-10 h-10 rounded-full bg-navy text-white flex items-center justify-center font-semibold">{st.name[0]}</div>}
                      <span className="font-medium text-navy">{st.name}</span>
                    </button>
                  ))}
                </div>
              </Section>
            )}

            {/* Date & time */}
            {service && (
              <Section num={service.staff?.length > 0 ? 4 : 3} title="Pick a date & time">
                <div className="grid sm:grid-cols-[auto_1fr] gap-5">
                  <div className="rounded-xl border p-2 w-fit"><Calendar mode="single" selected={date} onSelect={setDate} disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))} /></div>
                  <div>
                    <div className="text-sm font-medium text-navy mb-2">{date ? "Available times" : "Select a date"}</div>
                    {!date ? <p className="text-sm text-muted-foreground">Choose a day to see open slots.</p> :
                      slotsLoading ? <div className="flex py-8 justify-center"><Loader2 className="w-5 h-5 animate-spin text-gold" /></div> :
                        slots.length === 0 ? <p className="text-sm text-muted-foreground py-4">No open slots this day. Try another date.</p> :
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-64 overflow-y-auto">
                            {slots.map((s) => (
                              <button key={s.time} onClick={() => { setTime(s.time); setSlotStaffId(s.staff_id || null); }} data-testid={`booking-slot-${s.time}`}
                                className={`py-2 rounded-lg text-sm font-medium border transition-all ${time === s.time ? "bg-navy text-white border-navy" : "bg-card text-navy border-border hover:border-gold"}`}>{s.time}</button>
                            ))}
                          </div>}
                  </div>
                </div>
              </Section>
            )}

            {/* Details */}
            {service && date && time && (
              <Section num={(service.staff?.length > 0 ? 5 : 4)} title="Your details">
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div><Label>Full name *</Label><Input value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} className="mt-1.5 h-11" data-testid="booking-name" /></div>
                    <div><Label>Email *</Label><Input type="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} className="mt-1.5 h-11" data-testid="booking-email" /></div>
                  </div>
                  <div><Label>Phone</Label><Input value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} className="mt-1.5 h-11" data-testid="booking-phone" /></div>
                  <div><Label>Notes (optional)</Label><Textarea value={details.notes} onChange={(e) => setDetails({ ...details, notes: e.target.value })} className="mt-1.5" placeholder="Anything we should know?" /></div>
                </div>
              </Section>
            )}
          </div>
        </div>

        {biz.show_branding && <div className="text-center mt-10 mb-6 text-xs text-muted-foreground">Powered by <span className="font-semibold text-navy">Diamond Booking</span></div>}
      </div>

      {/* Mobile sticky pay bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 bg-card border-t p-3 flex items-center gap-3 z-40 shadow-2xl">
        <div><div className="text-xs text-muted-foreground">Total</div><div className="font-heading text-xl font-bold text-navy">{money(pricing.total, currency)}</div></div>
        <Button onClick={pay} disabled={!canPay || submitting} className="flex-1 h-12 bg-gold hover:bg-gold/90 text-navy font-semibold" data-testid="pay-now-button-mobile">
          {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ShieldCheck className="w-4 h-4 mr-2" />}{pricing.total > 0 ? "Pay & Book" : "Confirm"}
        </Button>
      </div>
    </div>
  );
}

const Row = ({ label, value, bold, big, sub }) => (
  <div className={`flex justify-between ${big ? "text-lg" : "text-sm"}`}>
    <span className={`${sub ? "text-muted-foreground" : "text-navy"} ${bold ? "font-semibold" : ""}`}>{label}</span>
    <span className={`${bold ? "font-bold text-navy" : "text-navy"}`}>{value}</span>
  </div>
);

const Section = ({ num, title, children }) => (
  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="bg-card rounded-2xl border shadow-sm p-5">
    <div className="flex items-center gap-2.5 mb-4">
      <span className="w-7 h-7 rounded-full bg-navy text-white text-sm font-semibold flex items-center justify-center">{num}</span>
      <h2 className="font-heading text-lg font-semibold text-navy">{title}</h2>
    </div>
    {children}
  </motion.div>
);
