import React, { useEffect, useState } from "react";
import api from "../../lib/api";
import { toast } from "sonner";
import { InlineLoader, EmptyState, money } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import { Switch } from "../../components/ui/switch";
import { Badge } from "../../components/ui/badge";
import { Checkbox } from "../../components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../../components/ui/dialog";
import { Plus, Clock, Scissors, Pencil, Trash2, Loader2, GripVertical } from "lucide-react";

const DURATIONS = [15, 30, 45, 60, 90, 120];
const COLORS = ["#d4a843", "#1a1f36", "#16a34a", "#0ea5e9", "#a855f7", "#ef4444"];

export default function ServicesPage() {
  const [services, setServices] = useState(null);
  const [staff, setStaff] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = () => api.get("/services").then((r) => setServices(r.data.data));
  useEffect(() => { load(); api.get("/staff").then((r) => setStaff(r.data.data.filter((s) => s.is_active))); }, []);

  const openNew = () => { setEditing(null); setOpen(true); };
  const openEdit = (s) => { setEditing(s); setOpen(true); };

  const del = async (id) => { await api.delete(`/services/${id}`); toast.success("Service removed"); load(); };
  const toggle = async (s) => { await api.put(`/services/${s.id}`, { ...s, is_active: !s.is_active }); load(); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="font-heading text-3xl font-bold text-navy">Services</h1><p className="text-muted-foreground mt-1">Define what your clients can book.</p></div>
        <Button onClick={openNew} className="bg-navy text-white hover:bg-navy/90" data-testid="new-service-button"><Plus className="w-4 h-4 mr-1.5" />New Service</Button>
      </div>

      {!services ? <InlineLoader /> : services.length === 0 ? (
        <Card className="border"><EmptyState icon={Scissors} title="No services yet" description="Add your first service so clients can start booking." action={<Button onClick={openNew} className="bg-navy text-white">Add service</Button>} /></Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {services.map((s) => (
            <Card key={s.id} className={`p-5 border ${!s.is_active ? "opacity-60" : ""}`} data-testid={`service-card-${s.id}`}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-3 h-3 rounded-full mt-1" style={{ backgroundColor: s.color }} />
                  <div><div className="font-heading font-semibold text-navy">{s.name}</div><div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><Clock className="w-3 h-3" />{s.duration} min</div></div>
                </div>
                <div className="font-heading font-bold text-navy">{money(s.price)}</div>
              </div>
              {s.description && <p className="text-sm text-muted-foreground mt-3 line-clamp-2">{s.description}</p>}
              <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                {s.staff_ids?.length > 0 ? <Badge variant="secondary" className="text-xs">{s.staff_ids.length} staff</Badge> : <Badge variant="outline" className="text-xs text-amber-600 border-amber-200">No staff assigned</Badge>}
              </div>
              <div className="flex items-center justify-between mt-4 pt-3 border-t">
                <div className="flex items-center gap-2"><Switch checked={s.is_active} onCheckedChange={() => toggle(s)} /><span className="text-xs text-muted-foreground">{s.is_active ? "Active" : "Inactive"}</span></div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(s)} data-testid={`edit-service-${s.id}`}><Pencil className="w-4 h-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => del(s.id)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <ServiceDialog open={open} setOpen={setOpen} editing={editing} staff={staff} onSaved={load} />
    </div>
  );
}

function ServiceDialog({ open, setOpen, editing, staff, onSaved }) {
  const empty = { name: "", description: "", duration: 30, price: "", color: "#d4a843", staff_ids: [], is_active: true,
    pricing_type: "flat", hourly_rate: "", min_hours: 3, quantity_enabled: false, quantity_label: "Rooms",
    quantity_unit_price: "", quantity_min: 1, quantity_max: 20, addons: [] };
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) setForm({ name: editing.name, description: editing.description || "", duration: editing.duration, price: editing.price, color: editing.color, staff_ids: editing.staff_ids || [], is_active: editing.is_active,
      pricing_type: editing.pricing_type || "flat", hourly_rate: editing.hourly_rate ?? "", min_hours: editing.min_hours ?? 3,
      quantity_enabled: !!editing.quantity_enabled, quantity_label: editing.quantity_label || "Rooms", quantity_unit_price: editing.quantity_unit_price ?? "",
      quantity_min: editing.quantity_min ?? 1, quantity_max: editing.quantity_max ?? 20, addons: editing.addons || [] });
    else setForm(empty);
  }, [editing, open]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const addAddon = () => set("addons", [...form.addons, { id: "add_" + Math.random().toString(36).slice(2, 9), name: "", price: "", duration: 0 }]);
  const updAddon = (i, k, v) => { const a = [...form.addons]; a[i] = { ...a[i], [k]: v }; set("addons", a); };
  const rmAddon = (i) => set("addons", form.addons.filter((_, x) => x !== i));

  const submit = async () => {
    if (!form.name) { toast.error("Service name required"); return; }
    setSaving(true);
    try {
      const payload = { ...form,
        price: parseFloat(form.price) || 0, hourly_rate: parseFloat(form.hourly_rate) || 0, min_hours: parseFloat(form.min_hours) || 1,
        quantity_unit_price: parseFloat(form.quantity_unit_price) || 0, quantity_min: parseInt(form.quantity_min) || 1, quantity_max: parseInt(form.quantity_max) || 20,
        addons: form.addons.filter((a) => a.name).map((a) => ({ ...a, price: parseFloat(a.price) || 0, duration: parseInt(a.duration) || 0 })) };
      if (editing) await api.put(`/services/${editing.id}`, payload); else await api.post("/services", payload);
      toast.success(editing ? "Service updated" : "Service created");
      setOpen(false); onSaved();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); } finally { setSaving(false); }
  };

  const toggleStaff = (id) => setForm((f) => ({ ...f, staff_ids: f.staff_ids.includes(id) ? f.staff_ids.filter((x) => x !== id) : [...f.staff_ids, id] }));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle className="font-heading">{editing ? "Edit service" : "New service"}</DialogTitle></DialogHeader>
        <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => set("name", e.target.value)} className="mt-1.5" data-testid="service-name-input" /></div>
          <div><Label>Description</Label><Textarea value={form.description} onChange={(e) => set("description", e.target.value)} className="mt-1.5" /></div>

          <div className="rounded-xl border p-3 bg-muted/30 space-y-3">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Pricing model</Label>
            <div className="flex gap-2">
              {[["flat", "Flat price"], ["hourly", "Hourly"]].map(([v, l]) => (
                <button key={v} type="button" onClick={() => set("pricing_type", v)} data-testid={`pricing-type-${v}`}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${form.pricing_type === v ? "bg-navy text-white border-navy" : "bg-card border-border"}`}>{l}</button>
              ))}
            </div>
            {form.pricing_type === "flat" ? (
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Price ($)</Label><Input type="number" value={form.price} onChange={(e) => set("price", e.target.value)} className="mt-1.5" data-testid="service-price-input" /></div>
                <div><Label>Duration</Label><Select value={String(form.duration)} onValueChange={(v) => set("duration", parseInt(v))}><SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger><SelectContent>{DURATIONS.map((d) => <SelectItem key={d} value={String(d)}>{d} min</SelectItem>)}</SelectContent></Select></div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Hourly rate ($)</Label><Input type="number" value={form.hourly_rate} onChange={(e) => set("hourly_rate", e.target.value)} className="mt-1.5" placeholder="120" data-testid="service-hourly-rate" /></div>
                <div><Label>Minimum hours</Label><Input type="number" step="0.5" value={form.min_hours} onChange={(e) => set("min_hours", e.target.value)} className="mt-1.5" placeholder="3" data-testid="service-min-hours" /></div>
              </div>
            )}
          </div>

          <div className="rounded-xl border p-3 space-y-3">
            <div className="flex items-center justify-between"><Label>Quantity option (e.g. rooms)</Label><Switch checked={form.quantity_enabled} onCheckedChange={(v) => set("quantity_enabled", v)} data-testid="quantity-toggle" /></div>
            {form.quantity_enabled && (
              <div className="grid grid-cols-3 gap-2">
                <div><Label className="text-xs">Label</Label><Input value={form.quantity_label} onChange={(e) => set("quantity_label", e.target.value)} className="mt-1" /></div>
                <div><Label className="text-xs">$ / unit</Label><Input type="number" value={form.quantity_unit_price} onChange={(e) => set("quantity_unit_price", e.target.value)} className="mt-1" data-testid="quantity-unit-price" /></div>
                <div><Label className="text-xs">Max</Label><Input type="number" value={form.quantity_max} onChange={(e) => set("quantity_max", e.target.value)} className="mt-1" /></div>
              </div>
            )}
          </div>

          <div className="rounded-xl border p-3 space-y-2">
            <div className="flex items-center justify-between"><Label>Add-ons</Label><Button type="button" size="sm" variant="outline" onClick={addAddon} data-testid="add-addon-button"><Plus className="w-3.5 h-3.5 mr-1" />Add</Button></div>
            {form.addons.length === 0 && <p className="text-xs text-muted-foreground">Optional extras like "Fridge cleaning +$30".</p>}
            {form.addons.map((a, i) => (
              <div key={a.id} className="flex gap-2 items-center" data-testid={`addon-row-${i}`}>
                <Input value={a.name} onChange={(e) => updAddon(i, "name", e.target.value)} placeholder="Add-on name" className="flex-1 h-9" data-testid={`addon-name-${i}`} />
                <Input type="number" value={a.price} onChange={(e) => updAddon(i, "price", e.target.value)} placeholder="$" className="w-20 h-9" data-testid={`addon-price-${i}`} />
                <Button type="button" variant="ghost" size="icon" className="text-destructive shrink-0" onClick={() => rmAddon(i)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            ))}
          </div>

          <div><Label>Color</Label><div className="flex gap-2 mt-1.5">{COLORS.map((c) => <button key={c} type="button" onClick={() => set("color", c)} className={`w-7 h-7 rounded-full transition-transform ${form.color === c ? "ring-2 ring-offset-2 ring-navy scale-110" : ""}`} style={{ backgroundColor: c }} />)}</div></div>
          <div>
            <Label>Staff who can perform this</Label>
            <div className="mt-2 space-y-2">
              {staff.length === 0 ? <p className="text-xs text-muted-foreground">Add staff first to assign them.</p> : staff.map((st) => (
                <label key={st.id} className="flex items-center gap-2.5 text-sm cursor-pointer"><Checkbox checked={form.staff_ids.includes(st.id)} onCheckedChange={() => toggleStaff(st.id)} />{st.name}</label>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter><Button onClick={submit} disabled={saving} className="bg-navy text-white hover:bg-navy/90" data-testid="service-save-button">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
