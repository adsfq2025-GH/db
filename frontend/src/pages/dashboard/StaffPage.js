import React, { useEffect, useState } from "react";
import api from "../../lib/api";
import { toast } from "sonner";
import { InlineLoader, EmptyState } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Switch } from "../../components/ui/switch";
import { Badge } from "../../components/ui/badge";
import { Checkbox } from "../../components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "../../components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../../components/ui/dialog";
import { Plus, Users, Pencil, Trash2, Loader2, Mail, Phone } from "lucide-react";

export default function StaffPage() {
  const [staff, setStaff] = useState(null);
  const [services, setServices] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = () => api.get("/staff").then((r) => setStaff(r.data.data));
  useEffect(() => { load(); api.get("/services").then((r) => setServices(r.data.data.filter((s) => s.is_active))); }, []);

  const del = async (id) => { await api.delete(`/staff/${id}`); toast.success("Staff removed"); load(); };
  const toggle = async (s) => { await api.put(`/staff/${s.id}`, { ...s, is_active: !s.is_active }); load(); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="font-heading text-3xl font-bold text-navy">Staff</h1><p className="text-muted-foreground mt-1">Manage your team and what they offer.</p></div>
        <Button onClick={() => { setEditing(null); setOpen(true); }} className="bg-navy text-white hover:bg-navy/90" data-testid="new-staff-button"><Plus className="w-4 h-4 mr-1.5" />Add Staff</Button>
      </div>

      {!staff ? <InlineLoader /> : staff.length === 0 ? (
        <Card className="border"><EmptyState icon={Users} title="No staff yet" description="Add team members and assign them to services." action={<Button onClick={() => setOpen(true)} className="bg-navy text-white">Add staff</Button>} /></Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {staff.map((s) => (
            <Card key={s.id} className={`p-5 border ${!s.is_active ? "opacity-60" : ""}`} data-testid={`staff-card-${s.id}`}>
              <div className="flex items-center gap-3">
                <Avatar className="w-12 h-12"><AvatarImage src={s.avatar_url} /><AvatarFallback className="bg-navy text-white">{s.name[0]}</AvatarFallback></Avatar>
                <div className="flex-1 min-w-0"><div className="font-heading font-semibold text-navy truncate">{s.name}</div>{s.email && <div className="text-xs text-muted-foreground truncate flex items-center gap-1"><Mail className="w-3 h-3" />{s.email}</div>}</div>
              </div>
              <div className="mt-3"><Badge variant="secondary" className="text-xs">{s.service_ids?.length || 0} services</Badge></div>
              <div className="flex items-center justify-between mt-4 pt-3 border-t">
                <div className="flex items-center gap-2"><Switch checked={s.is_active} onCheckedChange={() => toggle(s)} /><span className="text-xs text-muted-foreground">{s.is_active ? "Active" : "Inactive"}</span></div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => { setEditing(s); setOpen(true); }} data-testid={`edit-staff-${s.id}`}><Pencil className="w-4 h-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => del(s.id)} className="text-destructive"><Trash2 className="w-4 h-4" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <StaffDialog open={open} setOpen={setOpen} editing={editing} services={services} onSaved={load} />
    </div>
  );
}

function StaffDialog({ open, setOpen, editing, services, onSaved }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", avatar_url: "", service_ids: [], is_active: true });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) setForm({ name: editing.name, email: editing.email || "", phone: editing.phone || "", avatar_url: editing.avatar_url || "", service_ids: editing.service_ids || [], is_active: editing.is_active });
    else setForm({ name: "", email: "", phone: "", avatar_url: "", service_ids: [], is_active: true });
  }, [editing, open]);

  const submit = async () => {
    if (!form.name) { toast.error("Name required"); return; }
    setSaving(true);
    try {
      if (editing) await api.put(`/staff/${editing.id}`, form); else await api.post("/staff", form);
      toast.success(editing ? "Staff updated" : "Staff added"); setOpen(false); onSaved();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); } finally { setSaving(false); }
  };

  const toggleSvc = (id) => setForm((f) => ({ ...f, service_ids: f.service_ids.includes(id) ? f.service_ids.filter((x) => x !== id) : [...f.service_ids, id] }));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader><DialogTitle className="font-heading">{editing ? "Edit staff" : "Add staff"}</DialogTitle></DialogHeader>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" data-testid="staff-name-input" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1.5" /></div>
            <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1.5" /></div>
          </div>
          <div><Label>Avatar URL (optional)</Label><Input value={form.avatar_url} onChange={(e) => setForm({ ...form, avatar_url: e.target.value })} className="mt-1.5" placeholder="https://…" /></div>
          <div>
            <Label>Services they can perform</Label>
            <div className="mt-2 space-y-2">
              {services.length === 0 ? <p className="text-xs text-muted-foreground">Create services first.</p> : services.map((sv) => (
                <label key={sv.id} className="flex items-center gap-2.5 text-sm cursor-pointer"><Checkbox checked={form.service_ids.includes(sv.id)} onCheckedChange={() => toggleSvc(sv.id)} />{sv.name}</label>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter><Button onClick={submit} disabled={saving} className="bg-navy text-white hover:bg-navy/90" data-testid="staff-save-button">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
