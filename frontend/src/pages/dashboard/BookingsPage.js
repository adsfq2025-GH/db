import React, { useEffect, useState, useCallback } from "react";
import api from "../../lib/api";
import { toast } from "sonner";
import { InlineLoader, EmptyState, StatusBadge, money, fmtDate, fmtTime } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../../components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../../components/ui/dropdown-menu";
import { Plus, Search, MoreHorizontal, CalendarPlus, Loader2, ListChecks } from "lucide-react";

const STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];

export default function BookingsPage() {
  const [bookings, setBookings] = useState(null);
  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const params = {};
    if (statusFilter !== "all") params.status = statusFilter;
    if (search) params.search = search;
    const r = await api.get("/bookings", { params });
    setBookings(r.data.data);
  }, [statusFilter, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api.get("/services").then((r) => setServices(r.data.data.filter((s) => s.is_active)));
    api.get("/staff").then((r) => setStaff(r.data.data.filter((s) => s.is_active)));
  }, []);

  const setStatus = async (id, status) => {
    await api.put(`/bookings/${id}/status`, { status });
    toast.success(`Marked as ${status.toLowerCase().replace("_", " ")}`);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="font-heading text-3xl font-bold text-navy">Bookings</h1><p className="text-muted-foreground mt-1">Manage all your appointments.</p></div>
        <NewBooking services={services} staff={staff} open={open} setOpen={setOpen} onCreated={load} />
      </div>

      <Card className="p-4 border flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search client name or email" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" data-testid="bookings-search" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44" data-testid="bookings-status-filter"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All statuses</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
        </Select>
      </Card>

      <Card className="border overflow-hidden">
        {!bookings ? <InlineLoader /> : bookings.length === 0 ? (
          <EmptyState icon={ListChecks} title="No bookings yet" description="Bookings from your public page and manual entries will appear here." />
        ) : (
          <Table>
            <TableHeader><TableRow>
              <TableHead>Client</TableHead><TableHead>Service</TableHead><TableHead>Staff</TableHead>
              <TableHead>Date & Time</TableHead><TableHead>Price</TableHead><TableHead>Status</TableHead><TableHead></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {bookings.map((b) => (
                <TableRow key={b.id} data-testid={`booking-row-${b.id}`}>
                  <TableCell><div className="font-medium text-navy">{b.customer_name}</div><div className="text-xs text-muted-foreground">{b.customer_email}</div></TableCell>
                  <TableCell>{b.service_name}</TableCell>
                  <TableCell>{b.staff_name}</TableCell>
                  <TableCell><div className="text-sm">{fmtDate(b.start_time)}</div><div className="text-xs text-muted-foreground">{fmtTime(b.start_time)}</div></TableCell>
                  <TableCell>{money(b.total_price)}</TableCell>
                  <TableCell><StatusBadge status={b.status} /></TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" data-testid={`booking-actions-${b.id}`}><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setStatus(b.id, "CONFIRMED")}>Confirm</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setStatus(b.id, "COMPLETED")}>Mark Complete</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setStatus(b.id, "NO_SHOW")}>Mark No-Show</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => setStatus(b.id, "CANCELLED")}>Cancel</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function NewBooking({ services, staff, open, setOpen, onCreated }) {
  const [form, setForm] = useState({ service_id: "", staff_id: "", customer_name: "", customer_email: "", customer_phone: "", date: "", time: "" });
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!form.service_id || !form.staff_id || !form.customer_name || !form.date || !form.time) { toast.error("Fill all required fields"); return; }
    setSaving(true);
    try {
      const start = `${form.date}T${form.time}:00+00:00`;
      await api.post("/bookings", { service_id: form.service_id, staff_id: form.staff_id, customer_name: form.customer_name, customer_email: form.customer_email, customer_phone: form.customer_phone, date: form.date, start_time: start, notes: "" });
      toast.success("Booking created");
      setOpen(false); setForm({ service_id: "", staff_id: "", customer_name: "", customer_email: "", customer_phone: "", date: "", time: "" }); onCreated();
    } catch (e) { toast.error(e.response?.data?.detail || "Failed"); } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="bg-navy text-white hover:bg-navy/90" data-testid="new-booking-button"><Plus className="w-4 h-4 mr-1.5" />New Booking</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle className="font-heading">New booking</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div><Label>Service *</Label><Select value={form.service_id} onValueChange={(v) => setForm({ ...form, service_id: v })}><SelectTrigger className="mt-1.5" data-testid="nb-service"><SelectValue placeholder="Select service" /></SelectTrigger><SelectContent>{services.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
          <div><Label>Staff *</Label><Select value={form.staff_id} onValueChange={(v) => setForm({ ...form, staff_id: v })}><SelectTrigger className="mt-1.5" data-testid="nb-staff"><SelectValue placeholder="Select staff" /></SelectTrigger><SelectContent>{staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
          <div><Label>Client name *</Label><Input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="mt-1.5" data-testid="nb-name" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Email</Label><Input type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} className="mt-1.5" /></div>
            <div><Label>Phone</Label><Input value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} className="mt-1.5" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Date *</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="mt-1.5" data-testid="nb-date" /></div>
            <div><Label>Time *</Label><Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className="mt-1.5" data-testid="nb-time" /></div>
          </div>
        </div>
        <DialogFooter><Button onClick={submit} disabled={saving} className="bg-navy text-white hover:bg-navy/90" data-testid="nb-submit">{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Create</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
