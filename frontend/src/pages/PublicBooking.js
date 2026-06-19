import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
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
import { Clock, Check, ArrowRight, ArrowLeft, MapPin, Phone, User, CalendarCheck, Loader2, Sparkles } from "lucide-react";

const STEPS = ["Service", "Staff", "Date & Time", "Details", "Confirm"];

export default function PublicBooking() {
  const { slug } = useParams();
  const [biz, setBiz] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [step, setStep] = useState(0);

  const [service, setService] = useState(null);
  const [staff, setStaff] = useState(null); // null = any
  const [date, setDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [time, setTime] = useState(null);
  const [details, setDetails] = useState({ name: "", email: "", phone: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [b, s] = await Promise.all([api.get(`/public/business/${slug}`), api.get(`/public/services/${slug}`)]);
        setBiz(b.data.data); setServices(s.data.data);
      } catch (e) {
        setError(e.response?.data?.detail || "This booking page is unavailable.");
      } finally { setLoading(false); }
    })();
  }, [slug]);

  useEffect(() => {
    if (step === 2 && date && service) {
      setSlotsLoading(true); setTime(null);
      const ds = date.toISOString().slice(0, 10);
      api.get(`/public/availability/${slug}`, { params: { date: ds, service_id: service.id, staff_id: staff?.id || "" } })
        .then((r) => setSlots(r.data.data.slots)).catch(() => setSlots([])).finally(() => setSlotsLoading(false));
    }
  }, [step, date, service, staff, slug]);

  const accent = biz?.primary_color || "#1a1f36";

  const selectService = (s) => {
    setService(s); setStaff(null);
    if (s.staff && s.staff.length > 1) setStep(1); else { setStaff(s.staff?.[0] || null); setStep(2); }
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      const ds = date.toISOString().slice(0, 10);
      const res = await api.post(`/public/book/${slug}`, {
        service_id: service.id, staff_id: staff?.id || null, date: ds, time,
        name: details.name, email: details.email, phone: details.phone, notes: details.notes,
      });
      setConfirmation(res.data.data); setStep(5);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Booking failed. Please try another slot.");
    } finally { setSubmitting(false); }
  };

  const downloadIcs = () => {
    const c = confirmation;
    const dt = (iso) => iso.replace(/[-:]/g, "").replace(/\.\d+/, "").replace("+0000", "Z");
    const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:${c.service_name} at ${c.business_name}\nDTSTART:${dt(c.start_time)}\nDTEND:${dt(c.end_time)}\nEND:VEVENT\nEND:VCALENDAR`;
    const blob = new Blob([ics], { type: "text/calendar" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "appointment.ics"; a.click();
  };

  if (loading) return <PageLoader />;
  if (error) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted/30 p-6 text-center">
      <LogoVideo size={80} /><h1 className="font-heading text-2xl font-bold mt-6 text-navy">Unavailable</h1>
      <p className="text-muted-foreground mt-2 max-w-sm">{error}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Cover */}
      <div className="relative h-48 sm:h-60 gradient-navy overflow-hidden">
        {biz.cover_image_url && <img src={biz.cover_image_url} alt="" className="w-full h-full object-cover opacity-60" />}
        <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(26,31,54,0.85), rgba(26,31,54,0.3))" }} />
      </div>
      <div className="max-w-2xl mx-auto px-4 -mt-16 relative z-10 pb-20">
        {/* Business header */}
        <div className="bg-card rounded-2xl border shadow-sm p-6 flex items-center gap-4">
          {biz.logo_url ? <img src={biz.logo_url} alt={biz.name} className="w-16 h-16 rounded-xl object-cover border" /> :
            <div className="w-16 h-16 rounded-xl flex items-center justify-center text-white font-heading font-bold text-2xl" style={{ backgroundColor: accent }}>{biz.name[0]}</div>}
          <div className="flex-1">
            <h1 className="font-heading text-xl font-bold text-navy" data-testid="booking-business-name">{biz.name}</h1>
            {biz.city && <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5"><MapPin className="w-3.5 h-3.5" />{biz.city}{biz.state ? `, ${biz.state}` : ""}</p>}
          </div>
        </div>
        {step === 0 && biz.welcome_message && <p className="text-center text-muted-foreground mt-4">{biz.welcome_message}</p>}

        {/* Progress */}
        {step < 5 && (
          <div className="flex items-center justify-between mt-8 mb-6 px-1">
            {STEPS.map((s, i) => (
              <React.Fragment key={s}>
                <div className="flex flex-col items-center gap-1.5">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${i < step ? "bg-gold text-navy" : i === step ? "bg-navy text-white ring-4 ring-navy/10" : "bg-muted text-muted-foreground"}`}>
                    {i < step ? <Check className="w-4 h-4" /> : i + 1}
                  </div>
                  <span className={`text-[10px] hidden sm:block ${i === step ? "text-navy font-medium" : "text-muted-foreground"}`}>{s}</span>
                </div>
                {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 mx-1 ${i < step ? "bg-gold" : "bg-border"}`} />}
              </React.Fragment>
            ))}
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}>
            {/* Step 0: Service */}
            {step === 0 && (
              <div className="space-y-3" data-testid="booking-step-service">
                <h2 className="font-heading text-lg font-semibold text-navy mb-1">Select a service</h2>
                {services.length === 0 && <p className="text-muted-foreground text-sm">No services available yet.</p>}
                {services.map((s) => (
                  <button key={s.id} onClick={() => selectService(s)} data-testid={`booking-service-${s.id}`}
                    className="w-full text-left bg-card rounded-xl border p-4 hover:border-gold hover:shadow-sm transition-all flex items-center justify-between group">
                    <div>
                      <div className="font-semibold text-navy">{s.name}</div>
                      {s.description && <div className="text-sm text-muted-foreground mt-0.5">{s.description}</div>}
                      <div className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{s.duration} min</div>
                    </div>
                    <div className="text-right"><div className="font-heading font-bold text-navy">${s.price}</div><ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-gold ml-auto mt-1 transition-colors" /></div>
                  </button>
                ))}
              </div>
            )}

            {/* Step 1: Staff */}
            {step === 1 && (
              <div className="space-y-3" data-testid="booking-step-staff">
                <h2 className="font-heading text-lg font-semibold text-navy mb-1">Choose a team member</h2>
                <button onClick={() => { setStaff(null); setStep(2); }} className="w-full text-left bg-card rounded-xl border p-4 hover:border-gold transition-all flex items-center gap-3" data-testid="booking-staff-any">
                  <div className="w-11 h-11 rounded-full bg-gold/15 flex items-center justify-center"><Sparkles className="w-5 h-5 text-gold" /></div>
                  <div><div className="font-semibold text-navy">Any available</div><div className="text-xs text-muted-foreground">First free professional</div></div>
                </button>
                {service.staff.map((st) => (
                  <button key={st.id} onClick={() => { setStaff(st); setStep(2); }} className="w-full text-left bg-card rounded-xl border p-4 hover:border-gold transition-all flex items-center gap-3" data-testid={`booking-staff-${st.id}`}>
                    {st.avatar_url ? <img src={st.avatar_url} className="w-11 h-11 rounded-full object-cover" alt={st.name} /> : <div className="w-11 h-11 rounded-full bg-navy text-white flex items-center justify-center font-semibold">{st.name[0]}</div>}
                    <div className="font-semibold text-navy">{st.name}</div>
                  </button>
                ))}
              </div>
            )}

            {/* Step 2: Date & Time */}
            {step === 2 && (
              <div data-testid="booking-step-datetime">
                <h2 className="font-heading text-lg font-semibold text-navy mb-3">Pick a date & time</h2>
                <div className="bg-card rounded-xl border p-4">
                  <Calendar mode="single" selected={date} onSelect={setDate} disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))} className="mx-auto" />
                </div>
                {date && (
                  <div className="mt-4">
                    <div className="text-sm font-medium text-navy mb-2">Available times</div>
                    {slotsLoading ? <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-gold" /></div> :
                      slots.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center bg-card rounded-xl border">No open slots this day. Try another date.</p> :
                        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                          {slots.map((s) => (
                            <button key={s.time} onClick={() => { setTime(s.time); if (!staff) setStaff(s.staff_id ? { id: s.staff_id } : null); }} data-testid={`booking-slot-${s.time}`}
                              className={`py-2 rounded-lg text-sm font-medium border transition-all ${time === s.time ? "bg-navy text-white border-navy" : "bg-card text-navy border-border hover:border-gold"}`}>{s.time}</button>
                          ))}
                        </div>}
                  </div>
                )}
                <div className="flex justify-between mt-6">
                  <Button variant="ghost" onClick={() => setStep(service.staff?.length > 1 ? 1 : 0)}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
                  <Button disabled={!time} onClick={() => setStep(3)} className="bg-navy text-white hover:bg-navy/90" data-testid="booking-datetime-next">Continue<ArrowRight className="w-4 h-4 ml-1" /></Button>
                </div>
              </div>
            )}

            {/* Step 3: Details */}
            {step === 3 && (
              <div data-testid="booking-step-details">
                <h2 className="font-heading text-lg font-semibold text-navy mb-3">Your details</h2>
                <div className="bg-card rounded-xl border p-5 space-y-4">
                  <div><Label>Full name *</Label><Input value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} className="mt-1.5 h-11" data-testid="booking-name" /></div>
                  <div><Label>Email *</Label><Input type="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} className="mt-1.5 h-11" data-testid="booking-email" /></div>
                  <div><Label>Phone</Label><Input value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} className="mt-1.5 h-11" data-testid="booking-phone" /></div>
                  <div><Label>Notes (optional)</Label><Textarea value={details.notes} onChange={(e) => setDetails({ ...details, notes: e.target.value })} className="mt-1.5" placeholder="Anything we should know?" /></div>
                </div>
                <div className="flex justify-between mt-6">
                  <Button variant="ghost" onClick={() => setStep(2)}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
                  <Button disabled={!details.name || !details.email} onClick={() => setStep(4)} className="bg-navy text-white hover:bg-navy/90" data-testid="booking-details-next">Review<ArrowRight className="w-4 h-4 ml-1" /></Button>
                </div>
              </div>
            )}

            {/* Step 4: Confirm */}
            {step === 4 && (
              <div data-testid="booking-step-confirm">
                <h2 className="font-heading text-lg font-semibold text-navy mb-3">Confirm your booking</h2>
                <div className="bg-card rounded-xl border divide-y">
                  {[["Service", service.name], ["Duration", `${service.duration} min`], ["With", staff?.name || "Any available"],
                    ["Date", date?.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })],
                    ["Time", time], ["Name", details.name], ["Price", `$${service.price}`]].map(([k, v]) => (
                    <div key={k} className="flex justify-between p-3.5 text-sm"><span className="text-muted-foreground">{k}</span><span className="font-medium text-navy">{v}</span></div>
                  ))}
                </div>
                <div className="flex justify-between mt-6">
                  <Button variant="ghost" onClick={() => setStep(3)}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
                  <Button disabled={submitting} onClick={submit} className="bg-gold text-navy hover:bg-gold/90 font-semibold" data-testid="booking-confirm-button">
                    {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Confirm Booking
                  </Button>
                </div>
              </div>
            )}

            {/* Step 5: Success */}
            {step === 5 && confirmation && (
              <div className="text-center py-6" data-testid="booking-success">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }} className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center mx-auto">
                  <CalendarCheck className="w-10 h-10 text-success" />
                </motion.div>
                <h2 className="font-heading text-2xl font-bold text-navy mt-5">You're booked!</h2>
                <p className="text-muted-foreground mt-2">{confirmation.status === "PENDING" ? "Your request is pending confirmation." : "A confirmation has been sent to your email."}</p>
                <div className="bg-card rounded-xl border divide-y mt-6 text-left">
                  {[["Service", confirmation.service_name], ["With", confirmation.staff_name || "Any"],
                    ["When", new Date(confirmation.start_time).toLocaleString("en-US", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" })],
                    ["At", confirmation.business_name]].map(([k, v]) => (
                    <div key={k} className="flex justify-between p-3.5 text-sm"><span className="text-muted-foreground">{k}</span><span className="font-medium text-navy">{v}</span></div>
                  ))}
                </div>
                <Button onClick={downloadIcs} variant="outline" className="mt-6" data-testid="booking-add-calendar"><CalendarCheck className="w-4 h-4 mr-2" />Add to Calendar</Button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {biz.show_branding && step < 5 && (
          <div className="text-center mt-10 text-xs text-muted-foreground">Powered by <span className="font-semibold text-navy">Diamond Booking</span></div>
        )}
      </div>
    </div>
  );
}
