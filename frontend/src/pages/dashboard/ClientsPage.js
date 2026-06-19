import React, { useEffect, useState, useCallback } from "react";
import api, { API } from "../../lib/api";
import { toast } from "sonner";
import { InlineLoader, EmptyState, money, fmtDate } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../../components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../../components/ui/sheet";
import { Plus, Search, UserCircle, Download, Loader2, Mail, Phone } from "lucide-react";

export default function ClientsPage() {
  const [clients, setClients] = useState(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", notes: "" });

  const load = useCallback(async () => {
    const r = await api.get("/clients", { params: search ? { search } : {} });
    setClients(r.data.data);
  }, [search]);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (!form.name) { toast.error("Name required"); return; }
    setSaving(true);
    try { await api.post("/clients", form); toast.success("Client added"); setOpen(false); setForm({ name: "", email: "", phone: "", notes: "" }); load(); }
    catch (e) { toast.error("Failed"); } finally { setSaving(false); }
  };

  const viewClient = async (id) => {
    const r = await api.get(`/clients/${id}`); setDetail(r.data.data);
  };

  const exportCsv = () => {
    const token = localStorage.getItem("db_token");
    fetch(`${API}/clients/export`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob()).then((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "clients.csv"; a.click(); });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="font-heading text-3xl font-bold text-navy">Clients</h1><p className="text-muted-foreground mt-1">Your customer database.</p></div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv} data-testid="export-clients-button"><Download className="w-4 h-4 mr-1.5" />Export</Button>
          <Button onClick={() => setOpen(true)} className="bg-navy text-white hover:bg-navy/90" data-testid="new-client-button"><Plus className="w-4 h-4 mr-1.5" />Add Client</Button>
        </div>
      </div>

      <Card className="p-4 border">
        <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search clients" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" data-testid="clients-search" /></div>
      </Card>

      <Card className="border overflow-hidden">
        {!clients ? <InlineLoader /> : clients.length === 0 ? (
          <EmptyState icon={UserCircle} title="No clients yet" description="Clients are added automatically when they book, or add them manually." />
        ) : (
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Contact</TableHead><TableHead>Bookings</TableHead><TableHead>Total spent</TableHead><TableHead>Since</TableHead></TableRow></TableHeader>
            <TableBody>
              {clients.map((c) => (
                <TableRow key={c.id} className="cursor-pointer" onClick={() => viewClient(c.id)} data-testid={`client-row-${c.id}`}>
                  <TableCell className="font-medium text-navy">{c.name}</TableCell>
                  <TableCell><div className="text-sm">{c.email}</div><div className="text-xs text-muted-foreground">{c.phone}</div></TableCell>
                  <TableCell>{c.total_bookings}</TableCell>
                  <TableCell>{money(c.total_spent)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{fmtDate(c.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle className="font-heading">Add client</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5" data-testid="client-name-input" /></div>
            <div className="grid grid-cols-2 gap-3"><div><Label>Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1.5" /></div><div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1.5" /></div></div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1.5" /></div>
          </div>
          <DialogFooter><Button onClick={create} disabled={saving} className="bg-navy text-white hover:bg-navy/90" data-testid="client-save-button">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <SheetContent className="overflow-y-auto">
          {detail && (
            <>
              <SheetHeader><SheetTitle className="font-heading">{detail.name}</SheetTitle></SheetHeader>
              <div className="mt-4 space-y-1 text-sm">
                {detail.email && <div className="flex items-center gap-2 text-muted-foreground"><Mail className="w-4 h-4" />{detail.email}</div>}
                {detail.phone && <div className="flex items-center gap-2 text-muted-foreground"><Phone className="w-4 h-4" />{detail.phone}</div>}
              </div>
              <div className="mt-4 p-4 rounded-xl bg-muted/40 flex justify-between"><span className="text-sm text-muted-foreground">Total spent</span><span className="font-heading font-bold text-navy">{money(detail.total_spent)}</span></div>
              {detail.notes && <div className="mt-4"><div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Notes</div><p className="text-sm">{detail.notes}</p></div>}
              <div className="mt-6"><div className="text-sm font-semibold text-navy mb-2">Booking history</div>
                {detail.bookings.length === 0 ? <p className="text-sm text-muted-foreground">No bookings yet.</p> : detail.bookings.map((b) => (
                  <div key={b.id} className="flex justify-between py-2.5 border-b text-sm"><div><div className="font-medium text-navy">{b.service_name}</div><div className="text-xs text-muted-foreground">{fmtDate(b.start_time)}</div></div><div>{money(b.total_price)}</div></div>
                ))}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
