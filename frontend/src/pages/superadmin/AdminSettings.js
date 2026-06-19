import React, { useEffect, useState } from "react";
import api from "../../lib/api";
import { toast } from "sonner";
import { InlineLoader, money } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Switch } from "../../components/ui/switch";
import { Badge } from "../../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Loader2, AlertTriangle } from "lucide-react";

export default function AdminSettings() {
  const [s, setS] = useState(null);
  const [plans, setPlans] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = () => { api.get("/superadmin/settings").then((r) => setS(r.data.data)); api.get("/superadmin/settings/plans").then((r) => setPlans(r.data.data)); };
  useEffect(() => { load(); }, []);
  if (!s) return <InlineLoader />;
  const set = (k, v) => setS({ ...s, [k]: v });

  const save = async () => { setSaving(true); try { await api.put("/superadmin/settings", { platform_name: s.platform_name, support_email: s.support_email, default_trial_days: parseInt(s.default_trial_days), terms_url: s.terms_url, privacy_url: s.privacy_url, notify_new_signup: s.notify_new_signup, notify_payment_failure: s.notify_payment_failure, notify_subscription_upgrade: s.notify_subscription_upgrade }); toast.success("Settings saved"); } catch (e) { toast.error("Failed"); } finally { setSaving(false); } };
  const toggleMaintenance = async (v) => { await api.post("/superadmin/settings/maintenance", { enabled: v }); set("maintenance_mode", v); toast.success(`Maintenance mode ${v ? "ON" : "OFF"}`); };
  const savePlan = async (p) => { await api.put(`/superadmin/settings/plans/${p.id}`, { name: p.name, price: parseFloat(p.price), max_staff: parseInt(p.max_staff), max_services: parseInt(p.max_services), max_bookings_per_month: parseInt(p.max_bookings_per_month), is_active: p.is_active }); toast.success(`${p.name} updated`); };

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-white">Platform Settings</h1><p className="text-muted-foreground mt-1">Global configuration.</p></div>
      <Tabs defaultValue="general">
        <TabsList className="bg-card border border-border"><TabsTrigger value="general">General</TabsTrigger><TabsTrigger value="plans">Plans</TabsTrigger><TabsTrigger value="maintenance">Maintenance</TabsTrigger><TabsTrigger value="danger">Danger Zone</TabsTrigger></TabsList>

        <TabsContent value="general">
          <Card className="p-6 border border-border bg-card space-y-4 max-w-2xl">
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label className="text-white">Platform name</Label><Input value={s.platform_name || ""} onChange={(e) => set("platform_name", e.target.value)} className="mt-1.5 bg-secondary border-border text-white" data-testid="settings-platform-name" /></div>
              <div><Label className="text-white">Support email</Label><Input value={s.support_email || ""} onChange={(e) => set("support_email", e.target.value)} className="mt-1.5 bg-secondary border-border text-white" /></div>
              <div><Label className="text-white">Default trial (days)</Label><Input type="number" value={s.default_trial_days || 14} onChange={(e) => set("default_trial_days", e.target.value)} className="mt-1.5 bg-secondary border-border text-white" /></div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label className="text-white">Terms URL</Label><Input value={s.terms_url || ""} onChange={(e) => set("terms_url", e.target.value)} className="mt-1.5 bg-secondary border-border text-white" /></div>
              <div><Label className="text-white">Privacy URL</Label><Input value={s.privacy_url || ""} onChange={(e) => set("privacy_url", e.target.value)} className="mt-1.5 bg-secondary border-border text-white" /></div>
            </div>
            <div className="border-t border-border pt-4 space-y-3">
              <div className="text-sm font-semibold text-white">Super Admin notifications</div>
              {[["notify_new_signup", "New sign-up"], ["notify_payment_failure", "Payment failure"], ["notify_subscription_upgrade", "Subscription upgrade"]].map(([k, label]) => (
                <div key={k} className="flex items-center justify-between"><span className="text-sm text-white/80">{label}</span><Switch checked={s[k]} onCheckedChange={(v) => set(k, v)} /></div>
              ))}
            </div>
            <Button onClick={save} disabled={saving} className="bg-gold text-navy hover:bg-gold/90" data-testid="save-settings">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save settings</Button>
          </Card>
        </TabsContent>

        <TabsContent value="plans">
          <div className="space-y-4">
            {plans.map((p, idx) => (
              <Card key={p.id} className="p-5 border border-border bg-card">
                <div className="grid sm:grid-cols-5 gap-3 items-end">
                  <div><Label className="text-white text-xs">Name</Label><Input value={p.name} onChange={(e) => { const np = [...plans]; np[idx].name = e.target.value; setPlans(np); }} className="mt-1 bg-secondary border-border text-white" /></div>
                  <div><Label className="text-white text-xs">Price</Label><Input type="number" value={p.price} onChange={(e) => { const np = [...plans]; np[idx].price = e.target.value; setPlans(np); }} className="mt-1 bg-secondary border-border text-white" /></div>
                  <div><Label className="text-white text-xs">Max staff</Label><Input type="number" value={p.max_staff} onChange={(e) => { const np = [...plans]; np[idx].max_staff = e.target.value; setPlans(np); }} className="mt-1 bg-secondary border-border text-white" /></div>
                  <div><Label className="text-white text-xs">Max services</Label><Input type="number" value={p.max_services} onChange={(e) => { const np = [...plans]; np[idx].max_services = e.target.value; setPlans(np); }} className="mt-1 bg-secondary border-border text-white" /></div>
                  <Button onClick={() => savePlan(p)} className="bg-gold text-navy hover:bg-gold/90">Save</Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card className="p-6 border border-border bg-card max-w-xl">
            <div className="flex items-center justify-between">
              <div><div className="font-heading font-semibold text-white">Maintenance mode</div><div className="text-sm text-muted-foreground mt-1">Tenant dashboards & booking pages show a maintenance message. Super Admin stays accessible.</div></div>
              <Switch checked={s.maintenance_mode} onCheckedChange={toggleMaintenance} data-testid="maintenance-toggle" />
            </div>
            {s.maintenance_mode && <Badge className="mt-4 bg-red-500/20 text-red-400 border-0">Maintenance mode is ON</Badge>}
          </Card>
        </TabsContent>

        <TabsContent value="danger">
          <Card className="p-6 border border-red-500/30 bg-red-500/5 max-w-xl space-y-4">
            <div className="flex items-center gap-2 text-red-400"><AlertTriangle className="w-5 h-5" /><span className="font-heading font-semibold">Danger Zone</span></div>
            <p className="text-sm text-muted-foreground">These actions are destructive. Purge cancelled accounts older than 90 days, or reset demo data. (Disabled in this build for safety.)</p>
            <div className="flex gap-2"><Button disabled variant="outline" className="border-red-500/30 text-red-400">Purge Cancelled Accounts</Button><Button disabled variant="outline" className="border-red-500/30 text-red-400">Reset Demo Data</Button></div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
