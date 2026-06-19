import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { InlineLoader, money, fmtDate, StatusBadge } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import { Badge } from "../../components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../../components/ui/dialog";
import { ArrowLeft, Ban, CheckCircle, UserCog, CalendarPlus, Trash2, Eye, Send, Loader2 } from "lucide-react";

export default function AdminBusinessDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { startImpersonation } = useAuth();
  const [d, setD] = useState(null);
  const [notes, setNotes] = useState("");
  const [planDlg, setPlanDlg] = useState(false);
  const [newPlan, setNewPlan] = useState("");
  const [trialDlg, setTrialDlg] = useState(false);
  const [trialDays, setTrialDays] = useState(14);
  const [emailDlg, setEmailDlg] = useState(false);
  const [emailForm, setEmailForm] = useState({ subject: "", body: "" });
  const [delDlg, setDelDlg] = useState(false);
  const [delConfirm, setDelConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api.get(`/superadmin/businesses/${id}`).then((r) => { setD(r.data.data); setNotes(r.data.data.business.admin_notes || ""); setNewPlan(r.data.data.subscription?.plan || "FREE"); });
  useEffect(() => { load(); }, [id]);

  if (!d) return <InlineLoader />;
  const b = d.business;

  const update = async (fields, msg) => { setBusy(true); try { await api.put(`/superadmin/businesses/${id}`, fields); toast.success(msg); load(); } catch (e) { toast.error("Failed"); } finally { setBusy(false); } };

  const changePlan = async () => { await api.put(`/superadmin/businesses/${id}/plan`, { plan: newPlan }); toast.success(`Plan set to ${newPlan}`); setPlanDlg(false); load(); };
  const extendTrial = async () => { await api.put(`/superadmin/businesses/${id}/trial`, { days: parseInt(trialDays) }); toast.success(`Trial extended ${trialDays} days`); setTrialDlg(false); load(); };
  const sendEmail = async () => { await api.post(`/superadmin/businesses/${id}/email`, emailForm); toast.success("Email sent"); setEmailDlg(false); setEmailForm({ subject: "", body: "" }); };
  const impersonate = async () => { const r = await api.post(`/superadmin/businesses/${id}/impersonate`); startImpersonation(r.data.data.token, r.data.data.user, r.data.data.business_name); };
  const doDelete = async () => { if (delConfirm !== b.name) { toast.error("Name doesn't match"); return; } await api.delete(`/superadmin/businesses/${id}`); toast.success("Business deleted"); nav("/superadmin/businesses"); };

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => nav("/superadmin/businesses")} className="text-muted-foreground hover:text-white"><ArrowLeft className="w-4 h-4 mr-1.5" />Businesses</Button>

      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-3"><h1 className="font-heading text-3xl font-bold text-white">{b.name}</h1>{b.is_active ? <Badge className="bg-green-500/20 text-green-400 border-0">Active</Badge> : <Badge className="bg-red-500/20 text-red-400 border-0">Suspended</Badge>}</div>
          <p className="text-muted-foreground mt-1">{d.owner?.name} · {d.owner?.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {b.is_active ? <Button variant="outline" onClick={() => update({ is_active: false }, "Suspended")} className="border-border bg-secondary text-white hover:bg-red-500/20" data-testid="suspend-business"><Ban className="w-4 h-4 mr-1.5" />Suspend</Button>
            : <Button variant="outline" onClick={() => update({ is_active: true }, "Reactivated")} className="border-border bg-secondary text-white" data-testid="reactivate-business"><CheckCircle className="w-4 h-4 mr-1.5" />Reactivate</Button>}
          <Button variant="outline" onClick={() => setPlanDlg(true)} className="border-border bg-secondary text-white" data-testid="change-plan"><UserCog className="w-4 h-4 mr-1.5" />Change Plan</Button>
          <Button variant="outline" onClick={() => setTrialDlg(true)} className="border-border bg-secondary text-white"><CalendarPlus className="w-4 h-4 mr-1.5" />Extend Trial</Button>
          <Button variant="outline" onClick={impersonate} className="border-border bg-secondary text-white" data-testid="impersonate-business"><Eye className="w-4 h-4 mr-1.5" />Impersonate</Button>
          <Button variant="outline" onClick={() => setEmailDlg(true)} className="border-border bg-secondary text-white"><Send className="w-4 h-4 mr-1.5" />Email</Button>
          <Button variant="outline" onClick={() => setDelDlg(true)} className="border-border bg-secondary text-red-400 hover:bg-red-500/20" data-testid="delete-business"><Trash2 className="w-4 h-4 mr-1.5" />Delete</Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 border border-border bg-card"><div className="text-xs text-muted-foreground uppercase">Plan</div><div className="font-heading text-xl font-bold text-gold mt-1">{d.subscription?.plan || "FREE"}</div><div className="text-xs text-muted-foreground mt-1">{d.subscription?.status}</div></Card>
        <Card className="p-5 border border-border bg-card"><div className="text-xs text-muted-foreground uppercase">Bookings</div><div className="font-heading text-xl font-bold text-white mt-1">{d.bookings.length}</div></Card>
        <Card className="p-5 border border-border bg-card"><div className="text-xs text-muted-foreground uppercase">Clients</div><div className="font-heading text-xl font-bold text-white mt-1">{d.client_count}</div></Card>
      </div>

      <Card className="p-5 border border-border bg-card">
        <Label className="text-white">Admin notes (internal only)</Label>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-2 bg-secondary border-border text-white" data-testid="admin-notes" />
        <Button onClick={() => update({ admin_notes: notes }, "Notes saved")} disabled={busy} className="mt-3 bg-gold text-navy hover:bg-gold/90" data-testid="save-notes">Save notes</Button>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5 border border-border bg-card"><h3 className="font-heading font-semibold text-white mb-3">Services ({d.services.length})</h3>{d.services.map((s) => <div key={s.id} className="flex justify-between py-2 border-b border-border text-sm"><span className="text-white/80">{s.name}</span><span className="text-gold">{money(s.price)}</span></div>)}</Card>
        <Card className="p-5 border border-border bg-card"><h3 className="font-heading font-semibold text-white mb-3">Staff ({d.staff.length})</h3>{d.staff.map((s) => <div key={s.id} className="py-2 border-b border-border text-sm text-white/80">{s.name}</div>)}</Card>
      </div>

      <Card className="border border-border bg-card overflow-hidden">
        <h3 className="font-heading font-semibold text-white p-4 pb-2">Recent bookings</h3>
        <Table>
          <TableHeader><TableRow className="border-border hover:bg-transparent"><TableHead className="text-muted-foreground">Client</TableHead><TableHead className="text-muted-foreground">Service</TableHead><TableHead className="text-muted-foreground">Date</TableHead><TableHead className="text-muted-foreground">Status</TableHead></TableRow></TableHeader>
          <TableBody>{d.bookings.slice(0, 15).map((bk) => <TableRow key={bk.id} className="border-border"><TableCell className="text-white/80">{bk.customer_name}</TableCell><TableCell className="text-white/80">{bk.service_name}</TableCell><TableCell className="text-muted-foreground">{fmtDate(bk.start_time)}</TableCell><TableCell><StatusBadge status={bk.status} /></TableCell></TableRow>)}</TableBody>
        </Table>
      </Card>

      {/* Dialogs */}
      <Dialog open={planDlg} onOpenChange={setPlanDlg}><DialogContent className="admin-dark bg-card border-border text-white"><DialogHeader><DialogTitle>Change plan</DialogTitle></DialogHeader><Select value={newPlan} onValueChange={setNewPlan}><SelectTrigger className="bg-secondary border-border"><SelectValue /></SelectTrigger><SelectContent>{["FREE", "STARTER", "PROFESSIONAL", "ENTERPRISE"].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select><DialogFooter><Button onClick={changePlan} className="bg-gold text-navy">Apply</Button></DialogFooter></DialogContent></Dialog>
      <Dialog open={trialDlg} onOpenChange={setTrialDlg}><DialogContent className="admin-dark bg-card border-border text-white"><DialogHeader><DialogTitle>Extend trial</DialogTitle></DialogHeader><Label>Days to add</Label><Input type="number" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} className="bg-secondary border-border" /><DialogFooter><Button onClick={extendTrial} className="bg-gold text-navy">Extend</Button></DialogFooter></DialogContent></Dialog>
      <Dialog open={emailDlg} onOpenChange={setEmailDlg}><DialogContent className="admin-dark bg-card border-border text-white"><DialogHeader><DialogTitle>Email owner</DialogTitle></DialogHeader><div className="space-y-3"><Input placeholder="Subject" value={emailForm.subject} onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })} className="bg-secondary border-border" /><Textarea placeholder="Message" value={emailForm.body} onChange={(e) => setEmailForm({ ...emailForm, body: e.target.value })} className="bg-secondary border-border" /></div><DialogFooter><Button onClick={sendEmail} className="bg-gold text-navy">Send</Button></DialogFooter></DialogContent></Dialog>
      <Dialog open={delDlg} onOpenChange={setDelDlg}><DialogContent className="admin-dark bg-card border-border text-white"><DialogHeader><DialogTitle className="text-red-400">Delete business</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">Type <b className="text-white">{b.name}</b> to confirm. This soft-deletes everything.</p><Input value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} className="bg-secondary border-border" data-testid="delete-confirm-input" /><DialogFooter><Button onClick={doDelete} className="bg-red-500 text-white hover:bg-red-600" data-testid="confirm-delete">Delete forever</Button></DialogFooter></DialogContent></Dialog>
    </div>
  );
}
