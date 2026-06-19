import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { LogoFull } from "../components/brand";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Switch } from "../components/ui/switch";
import { Check, Loader2, ArrowRight, ArrowLeft } from "lucide-react";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const INDUSTRIES = ["Salon", "Barbershop", "Spa", "Clinic", "Fitness Studio", "Consultant", "Cleaning Service", "Other"];
const DURATIONS = [15, 30, 45, 60, 90, 120];

export default function Onboarding() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    name: "", industry: "Salon", phone: "",
    hours: DAYS.map((_, i) => ({ day_of_week: i, open_time: "09:00", close_time: "17:00", is_closed: i === 0 || i === 6 })),
    service: { name: "", duration: 30, price: "" },
    plan: "FREE",
  });

  const next = () => {
    if (step === 1 && !data.name.trim()) { toast.error("Please enter your business name"); return; }
    if (step === 3 && !data.service.name.trim()) { toast.error("Add at least one service"); return; }
    setStep(step + 1);
  };

  const finish = async () => {
    setLoading(true);
    try {
      await api.post("/auth/onboarding", {
        name: data.name, industry: data.industry, phone: data.phone,
        business_hours: data.hours,
        service: { name: data.service.name, duration: data.service.duration, price: parseFloat(data.service.price) || 0 },
        plan: data.plan,
      });
      await refresh();
      if (data.plan !== "FREE") {
        const origin = window.location.origin;
        const res = await api.post("/billing/create-checkout", { plan: data.plan, origin_url: origin });
        window.location.href = res.data.data.url;
        return;
      }
      toast.success("You're all set! Welcome to Diamond Booking.");
      navigate("/dashboard");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Setup failed");
      setLoading(false);
    }
  };

  const plans = [
    { id: "FREE", name: "Free", price: 0, desc: "1 staff · 3 services · 20 bookings/mo" },
    { id: "STARTER", name: "Starter", price: 29, desc: "3 staff · 10 services · 100 bookings/mo" },
    { id: "PROFESSIONAL", name: "Professional", price: 59, desc: "10 staff · unlimited services & bookings", popular: true },
    { id: "ENTERPRISE", name: "Enterprise", price: 119, desc: "Unlimited everything · API · custom domain" },
  ];

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <div className="border-b bg-background"><div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between"><LogoFull /><span className="text-sm text-muted-foreground">Step {step} of 4</span></div></div>
      <div className="h-1 bg-border"><div className="h-full gradient-gold transition-all duration-500" style={{ width: `${step / 4 * 100}%` }} /></div>

      <div className="flex-1 flex items-start justify-center p-6">
        <div className="w-full max-w-2xl mt-6">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}>
              {step === 1 && (
                <div data-testid="onboarding-step-1">
                  <h1 className="font-heading text-3xl font-bold text-foreground">Tell us about your business</h1>
                  <p className="text-muted-foreground mt-2">This appears on your public booking page.</p>
                  <div className="mt-8 space-y-5 bg-background rounded-2xl border p-6">
                    <div><Label>Business name</Label><Input value={data.name} onChange={(e) => setData({ ...data, name: e.target.value })} placeholder="e.g. Glow Beauty Studio" className="mt-1.5 h-11" data-testid="onboarding-name" /></div>
                    <div><Label>Industry</Label>
                      <Select value={data.industry} onValueChange={(v) => setData({ ...data, industry: v })}>
                        <SelectTrigger className="mt-1.5 h-11" data-testid="onboarding-industry"><SelectValue /></SelectTrigger>
                        <SelectContent>{INDUSTRIES.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div><Label>Phone</Label><Input value={data.phone} onChange={(e) => setData({ ...data, phone: e.target.value })} placeholder="(555) 123-4567" className="mt-1.5 h-11" data-testid="onboarding-phone" /></div>
                  </div>
                </div>
              )}
              {step === 2 && (
                <div data-testid="onboarding-step-2">
                  <h1 className="font-heading text-3xl font-bold text-foreground">Set your hours</h1>
                  <p className="text-muted-foreground mt-2">When are you open for bookings?</p>
                  <div className="mt-8 bg-background rounded-2xl border divide-y">
                    {data.hours.map((h, i) => (
                      <div key={i} className="flex items-center gap-3 p-3.5">
                        <span className="w-24 text-sm font-medium">{DAYS[i]}</span>
                        <Switch checked={!h.is_closed} onCheckedChange={(v) => { const nh = [...data.hours]; nh[i].is_closed = !v; setData({ ...data, hours: nh }); }} />
                        {h.is_closed ? <span className="text-sm text-muted-foreground">Closed</span> : (
                          <div className="flex items-center gap-2 ml-auto">
                            <Input type="time" value={h.open_time} onChange={(e) => { const nh = [...data.hours]; nh[i].open_time = e.target.value; setData({ ...data, hours: nh }); }} className="w-32 h-9" />
                            <span className="text-muted-foreground">to</span>
                            <Input type="time" value={h.close_time} onChange={(e) => { const nh = [...data.hours]; nh[i].close_time = e.target.value; setData({ ...data, hours: nh }); }} className="w-32 h-9" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {step === 3 && (
                <div data-testid="onboarding-step-3">
                  <h1 className="font-heading text-3xl font-bold text-foreground">Add your first service</h1>
                  <p className="text-muted-foreground mt-2">You can add more later.</p>
                  <div className="mt-8 space-y-5 bg-background rounded-2xl border p-6">
                    <div><Label>Service name</Label><Input value={data.service.name} onChange={(e) => setData({ ...data, service: { ...data.service, name: e.target.value } })} placeholder="e.g. Haircut & Style" className="mt-1.5 h-11" data-testid="onboarding-service-name" /></div>
                    <div className="grid grid-cols-2 gap-4">
                      <div><Label>Duration</Label>
                        <Select value={String(data.service.duration)} onValueChange={(v) => setData({ ...data, service: { ...data.service, duration: parseInt(v) } })}>
                          <SelectTrigger className="mt-1.5 h-11"><SelectValue /></SelectTrigger>
                          <SelectContent>{DURATIONS.map((d) => <SelectItem key={d} value={String(d)}>{d} min</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div><Label>Price ($)</Label><Input type="number" value={data.service.price} onChange={(e) => setData({ ...data, service: { ...data.service, price: e.target.value } })} placeholder="50" className="mt-1.5 h-11" data-testid="onboarding-service-price" /></div>
                    </div>
                  </div>
                </div>
              )}
              {step === 4 && (
                <div data-testid="onboarding-step-4">
                  <h1 className="font-heading text-3xl font-bold text-foreground">Choose your plan</h1>
                  <p className="text-muted-foreground mt-2">Start free or unlock more with a 14-day trial.</p>
                  <div className="mt-8 grid sm:grid-cols-2 gap-4">
                    {plans.map((p) => (
                      <button key={p.id} onClick={() => setData({ ...data, plan: p.id })} data-testid={`onboarding-plan-${p.id}`}
                        className={`text-left rounded-2xl border-2 p-5 transition-all relative ${data.plan === p.id ? "border-gold ring-2 ring-gold/30 bg-gold/5" : "border-border bg-background hover:border-navy/40"}`}>
                        {p.popular && <span className="absolute -top-2.5 right-4 text-[10px] font-bold uppercase tracking-wider bg-gold text-navy px-2 py-0.5 rounded-full">Popular</span>}
                        <div className="flex items-center justify-between">
                          <span className="font-heading font-semibold text-lg">{p.name}</span>
                          {data.plan === p.id && <Check className="w-5 h-5 text-gold" />}
                        </div>
                        <div className="mt-1 font-heading text-2xl font-bold text-navy">${p.price}<span className="text-sm text-muted-foreground font-normal">/mo</span></div>
                        <p className="text-xs text-muted-foreground mt-2">{p.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center justify-between mt-8">
            {step > 1 ? <Button variant="ghost" onClick={() => setStep(step - 1)} data-testid="onboarding-back"><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button> : <span />}
            {step < 4 ? (
              <Button onClick={next} className="bg-navy hover:bg-navy/90 text-white h-11 px-6" data-testid="onboarding-next">Continue <ArrowRight className="w-4 h-4 ml-1" /></Button>
            ) : (
              <Button onClick={finish} disabled={loading} className="bg-gold hover:bg-gold/90 text-navy font-semibold h-11 px-6" data-testid="onboarding-finish">
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} {data.plan === "FREE" ? "Launch my dashboard" : "Continue to payment"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
