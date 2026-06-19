import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../../lib/api";
import { toast } from "sonner";
import { InlineLoader, money } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Progress } from "../../components/ui/progress";
import { Check, Loader2, Zap, AlertTriangle } from "lucide-react";

const PLANS = [
  { id: "FREE", name: "Free", price: 0, features: ["1 staff", "3 services", "20 bookings/mo"] },
  { id: "STARTER", name: "Starter", price: 29, features: ["3 staff", "10 services", "100 bookings/mo", "No branding"] },
  { id: "PROFESSIONAL", name: "Professional", price: 59, popular: true, features: ["10 staff", "Unlimited services", "Unlimited bookings", "Email reminders"] },
  { id: "ENTERPRISE", name: "Enterprise", price: 119, features: ["Unlimited everything", "Custom domain", "API access", "Dedicated support"] },
];

export default function BillingPage() {
  const [params, setParams] = useSearchParams();
  const [stats, setStats] = useState(null);
  const [sub, setSub] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(null);

  const load = () => Promise.all([api.get("/business/stats"), api.get("/billing/subscription")]).then(([s, b]) => { setStats(s.data.data); setSub(b.data.data); });
  useEffect(() => { load(); }, []);

  useEffect(() => {
    const sid = params.get("session_id");
    if (sid) {
      let attempts = 0;
      const poll = async () => {
        try {
          const r = await api.get(`/billing/checkout-status/${sid}`);
          if (r.data.data.payment_status === "paid") { toast.success(`Upgraded to ${r.data.data.plan}!`); setParams({}); load(); return; }
          if (r.data.data.status === "expired") { toast.error("Payment expired"); setParams({}); return; }
        } catch (e) {}
        if (attempts++ < 5) setTimeout(poll, 2000); else setParams({});
      };
      poll();
    }
  }, []); // eslint-disable-line

  const upgrade = async (planId) => {
    if (planId === "FREE") return;
    setLoadingPlan(planId);
    try {
      const r = await api.post("/billing/create-checkout", { plan: planId, origin_url: window.location.origin });
      window.location.href = r.data.data.url;
    } catch (e) { toast.error("Failed to start checkout"); setLoadingPlan(null); }
  };

  const cancel = async () => {
    if (!window.confirm("Cancel your subscription? You'll be moved to the Free plan.")) return;
    await api.post("/billing/cancel"); toast.success("Subscription cancelled"); load();
  };

  if (!stats) return <InlineLoader />;
  const current = stats.plan;
  const limits = stats.limits;
  const usage = stats.usage;
  const pct = (used, max) => max >= 9999 ? 5 : Math.min(100, (used / max) * 100);

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-navy">Billing & Subscription</h1><p className="text-muted-foreground mt-1">Manage your plan and usage.</p></div>

      <Card className="p-6 border bg-gradient-to-br from-navy to-[#2a3257] text-white">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2"><span className="text-sm text-white/60">Current plan</span>{sub?.status && <Badge className="bg-gold text-navy">{sub.status}</Badge>}</div>
            <div className="font-heading text-3xl font-bold mt-1">{current}</div>
            {sub?.current_period_end && <div className="text-sm text-white/60 mt-1">Renews {new Date(sub.current_period_end).toLocaleDateString()}</div>}
          </div>
          {current !== "FREE" && <Button variant="outline" onClick={cancel} className="bg-transparent border-white/30 text-white hover:bg-white/10" data-testid="cancel-sub-button">Cancel subscription</Button>}
        </div>
      </Card>

      <div className="grid sm:grid-cols-3 gap-4">
        {[["Staff", usage.staff, limits.max_staff], ["Services", usage.services, limits.max_services], ["Bookings (month)", usage.bookings_month, limits.max_bookings]].map(([label, used, max]) => (
          <Card key={label} className="p-5 border">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">{label}</span><span className="font-medium text-navy">{used} / {max >= 9999 ? "∞" : max}</span></div>
            <Progress value={pct(used, max)} className="mt-3 h-2" />
          </Card>
        ))}
      </div>

      <div>
        <h2 className="font-heading font-semibold text-lg text-navy mb-4">Plans</h2>
        <div className="grid lg:grid-cols-4 gap-4">
          {PLANS.map((p) => {
            const isCurrent = p.id === current;
            return (
              <Card key={p.id} className={`p-6 border-2 flex flex-col relative ${p.popular ? "border-gold" : "border-border"} ${isCurrent ? "ring-2 ring-navy/20" : ""}`} data-testid={`billing-plan-${p.id}`}>
                {p.popular && <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-bold uppercase tracking-wider bg-gold text-navy px-3 py-1 rounded-full">Popular</span>}
                <h3 className="font-heading font-bold text-lg text-navy">{p.name}</h3>
                <div className="mt-2"><span className="font-heading text-3xl font-bold text-navy">{money(p.price)}</span><span className="text-muted-foreground text-sm">/mo</span></div>
                <ul className="mt-5 space-y-2 flex-1">{p.features.map((f, i) => <li key={i} className="flex items-start gap-2 text-sm"><Check className="w-4 h-4 text-success mt-0.5 shrink-0" />{f}</li>)}</ul>
                <Button disabled={isCurrent || loadingPlan === p.id} onClick={() => upgrade(p.id)} className={`mt-6 w-full ${p.popular ? "bg-gold text-navy hover:bg-gold/90" : "bg-navy text-white hover:bg-navy/90"}`} data-testid={`upgrade-${p.id}`}>
                  {loadingPlan === p.id && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {isCurrent ? "Current plan" : p.id === "FREE" ? "Free" : <><Zap className="w-4 h-4 mr-1.5" />Upgrade</>}
                </Button>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
