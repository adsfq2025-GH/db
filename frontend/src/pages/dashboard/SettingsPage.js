import React, { useEffect, useState } from "react";
import api from "../../lib/api";
import { toast } from "sonner";
import { InlineLoader } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import { Switch } from "../../components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import ShareDialog from "../../components/ShareDialog";
import { Loader2, Copy, Check, Share2 } from "lucide-react";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function SettingsPage() {
  const [biz, setBiz] = useState(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => { api.get("/business").then((r) => setBiz(r.data.data)); }, []);

  const save = async (fields) => {
    setSaving(true);
    try { const r = await api.put("/business", fields); setBiz(r.data.data); toast.success("Saved"); }
    catch (e) { toast.error(e.response?.data?.detail || "Failed"); } finally { setSaving(false); }
  };

  if (!biz) return <InlineLoader />;
  const bookingUrl = `${window.location.origin}/book/${biz.slug}`;
  const set = (k, v) => setBiz({ ...biz, [k]: v });

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-navy">Settings</h1><p className="text-muted-foreground mt-1">Configure your business and booking page.</p></div>

      <Card className="p-4 border bg-gold/5 flex items-center justify-between flex-wrap gap-3">
        <div><div className="text-xs text-muted-foreground uppercase tracking-wider">Your booking link</div><div className="font-medium text-navy mt-0.5">{bookingUrl}</div></div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { navigator.clipboard.writeText(bookingUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }} data-testid="copy-link-button">
            {copied ? <Check className="w-4 h-4 mr-1.5 text-success" /> : <Copy className="w-4 h-4 mr-1.5" />}{copied ? "Copied" : "Copy"}
          </Button>
          <Button onClick={() => setShareOpen(true)} className="bg-gold text-navy hover:bg-gold/90" data-testid="share-link-button"><Share2 className="w-4 h-4 mr-1.5" />Share</Button>
        </div>
      </Card>
      <ShareDialog open={shareOpen} setOpen={setShareOpen} business={biz} />

      <Tabs defaultValue="profile">
        <TabsList><TabsTrigger value="profile" data-testid="tab-profile">Profile</TabsTrigger><TabsTrigger value="hours" data-testid="tab-hours">Hours</TabsTrigger><TabsTrigger value="booking" data-testid="tab-booking">Booking</TabsTrigger><TabsTrigger value="page" data-testid="tab-page">Booking Page</TabsTrigger></TabsList>

        <TabsContent value="profile">
          <Card className="p-6 border space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label>Business name</Label><Input value={biz.name} onChange={(e) => set("name", e.target.value)} className="mt-1.5" data-testid="settings-name" /></div>
              <div><Label>Booking URL slug</Label><Input value={biz.slug} onChange={(e) => set("slug", e.target.value)} className="mt-1.5" data-testid="settings-slug" /></div>
            </div>
            <div><Label>Description</Label><Textarea value={biz.description || ""} onChange={(e) => set("description", e.target.value)} className="mt-1.5" /></div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label>Phone</Label><Input value={biz.phone || ""} onChange={(e) => set("phone", e.target.value)} className="mt-1.5" /></div>
              <div><Label>Public email</Label><Input value={biz.email || ""} onChange={(e) => set("email", e.target.value)} className="mt-1.5" /></div>
            </div>
            <div><Label>Address</Label><Input value={biz.address || ""} onChange={(e) => set("address", e.target.value)} className="mt-1.5" /></div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div><Label>City</Label><Input value={biz.city || ""} onChange={(e) => set("city", e.target.value)} className="mt-1.5" /></div>
              <div><Label>State</Label><Input value={biz.state || ""} onChange={(e) => set("state", e.target.value)} className="mt-1.5" /></div>
              <div><Label>Zip</Label><Input value={biz.zip_code || ""} onChange={(e) => set("zip_code", e.target.value)} className="mt-1.5" /></div>
            </div>
            <div><Label>Logo URL</Label><Input value={biz.logo_url || ""} onChange={(e) => set("logo_url", e.target.value)} className="mt-1.5" placeholder="https://…" /></div>
            <div><Label>Cover image URL</Label><Input value={biz.cover_image_url || ""} onChange={(e) => set("cover_image_url", e.target.value)} className="mt-1.5" placeholder="https://…" /></div>
            <Button onClick={() => save({ name: biz.name, slug: biz.slug, description: biz.description, phone: biz.phone, email: biz.email, address: biz.address, city: biz.city, state: biz.state, zip_code: biz.zip_code, logo_url: biz.logo_url, cover_image_url: biz.cover_image_url })} disabled={saving} className="bg-navy text-white hover:bg-navy/90" data-testid="save-profile">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save profile</Button>
          </Card>
        </TabsContent>

        <TabsContent value="hours">
          <Card className="p-6 border">
            <div className="divide-y">
              {biz.business_hours.map((h, i) => (
                <div key={i} className="flex items-center gap-3 py-3">
                  <span className="w-24 text-sm font-medium">{DAYS[h.day_of_week]}</span>
                  <Switch checked={!h.is_closed} onCheckedChange={(v) => { const nh = [...biz.business_hours]; nh[i] = { ...nh[i], is_closed: !v }; set("business_hours", nh); }} />
                  {h.is_closed ? <span className="text-sm text-muted-foreground">Closed</span> : (
                    <div className="flex items-center gap-2 ml-auto">
                      <Input type="time" value={h.open_time} onChange={(e) => { const nh = [...biz.business_hours]; nh[i] = { ...nh[i], open_time: e.target.value }; set("business_hours", nh); }} className="w-32 h-9" />
                      <span className="text-muted-foreground">to</span>
                      <Input type="time" value={h.close_time} onChange={(e) => { const nh = [...biz.business_hours]; nh[i] = { ...nh[i], close_time: e.target.value }; set("business_hours", nh); }} className="w-32 h-9" />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <Button onClick={() => save({ business_hours: biz.business_hours })} disabled={saving} className="bg-navy text-white hover:bg-navy/90 mt-4" data-testid="save-hours">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save hours</Button>
          </Card>
        </TabsContent>

        <TabsContent value="booking">
          <Card className="p-6 border space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label>Advance booking window (days)</Label><Input type="number" value={biz.advance_booking_days} onChange={(e) => set("advance_booking_days", parseInt(e.target.value) || 0)} className="mt-1.5" /></div>
              <div><Label>Minimum notice (hours)</Label><Input type="number" value={biz.min_notice_hours} onChange={(e) => set("min_notice_hours", parseInt(e.target.value) || 0)} className="mt-1.5" /></div>
            </div>
            <div><Label>Cancellation policy</Label><Textarea value={biz.cancellation_policy || ""} onChange={(e) => set("cancellation_policy", e.target.value)} className="mt-1.5" /></div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label>Tax rate (%)</Label><Input type="number" step="0.01" value={biz.tax_rate ?? 0} onChange={(e) => set("tax_rate", parseFloat(e.target.value) || 0)} className="mt-1.5" data-testid="settings-tax-rate" /></div>
              <div><Label>Tax label</Label><Input value={biz.tax_label || "Tax"} onChange={(e) => set("tax_label", e.target.value)} className="mt-1.5" placeholder="Tax / VAT / GST" /></div>
            </div>
            <div className="flex items-center gap-3"><Switch checked={biz.auto_confirm} onCheckedChange={(v) => set("auto_confirm", v)} data-testid="auto-confirm-switch" /><div><div className="text-sm font-medium">Auto-confirm bookings</div><div className="text-xs text-muted-foreground">Off = bookings start as Pending for manual review</div></div></div>
            <Button onClick={() => save({ advance_booking_days: biz.advance_booking_days, min_notice_hours: biz.min_notice_hours, cancellation_policy: biz.cancellation_policy, auto_confirm: biz.auto_confirm, tax_rate: biz.tax_rate, tax_label: biz.tax_label })} disabled={saving} className="bg-navy text-white hover:bg-navy/90" data-testid="save-booking">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save preferences</Button>
          </Card>
        </TabsContent>

        <TabsContent value="page">
          <Card className="p-6 border space-y-4">
            <div><Label>Primary color</Label><div className="flex items-center gap-3 mt-1.5"><input type="color" value={biz.primary_color || "#1a1f36"} onChange={(e) => set("primary_color", e.target.value)} className="w-12 h-10 rounded cursor-pointer border" /><Input value={biz.primary_color || ""} onChange={(e) => set("primary_color", e.target.value)} className="w-40" /></div></div>
            <div><Label>Welcome message</Label><Textarea value={biz.welcome_message || ""} onChange={(e) => set("welcome_message", e.target.value)} className="mt-1.5" /></div>
            <Button onClick={() => save({ primary_color: biz.primary_color, welcome_message: biz.welcome_message })} disabled={saving} className="bg-navy text-white hover:bg-navy/90" data-testid="save-page">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save</Button>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
