import React, { useEffect, useState, useCallback } from "react";
import api from "../../lib/api";
import { InlineLoader, money, fmtDate, fmtTime, StatusBadge } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Search } from "lucide-react";

export default function AdminBookings() {
  const [bookings, setBookings] = useState(null);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const load = useCallback(async () => {
    const params = {};
    if (search) params.search = search;
    if (status !== "all") params.status = status;
    const r = await api.get("/superadmin/bookings", { params });
    setBookings(r.data.data);
  }, [search, status]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get("/superadmin/bookings/stats").then((r) => setStats(r.data.data)); }, []);

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-white">All Bookings</h1><p className="text-muted-foreground mt-1">Platform-wide appointments (read-only).</p></div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {[["Today", stats.today], ["This week", stats.week], ["This month", stats.month], ["Completion", `${stats.completion_rate}%`], ["Cancellation", `${stats.cancellation_rate}%`], ["No-show", `${stats.noshow_rate}%`]].map(([l, v]) => (
            <Card key={l} className="p-4 border border-border bg-card"><div className="text-xs text-muted-foreground uppercase">{l}</div><div className="font-heading text-xl font-bold text-white mt-1">{v}</div></Card>
          ))}
        </div>
      )}

      <Card className="p-4 border border-border bg-card flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search client or business" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 bg-secondary border-border text-white" data-testid="admin-bookings-search" /></div>
        <Select value={status} onValueChange={setStatus}><SelectTrigger className="w-40 bg-secondary border-border text-white"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"].map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent></Select>
      </Card>

      <Card className="border border-border bg-card overflow-hidden">
        {!bookings ? <InlineLoader /> : (
          <Table>
            <TableHeader><TableRow className="border-border hover:bg-transparent"><TableHead className="text-muted-foreground">Business</TableHead><TableHead className="text-muted-foreground">Client</TableHead><TableHead className="text-muted-foreground">Service</TableHead><TableHead className="text-muted-foreground">Staff</TableHead><TableHead className="text-muted-foreground">Date</TableHead><TableHead className="text-muted-foreground">Price</TableHead><TableHead className="text-muted-foreground">Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {bookings.map((b) => (
                <TableRow key={b.id} className="border-border">
                  <TableCell className="text-white font-medium">{b.business_name}</TableCell>
                  <TableCell className="text-white/80">{b.customer_name}</TableCell>
                  <TableCell className="text-white/80">{b.service_name}</TableCell>
                  <TableCell className="text-white/80">{b.staff_name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{fmtDate(b.start_time)} {fmtTime(b.start_time)}</TableCell>
                  <TableCell className="text-gold">{money(b.total_price)}</TableCell>
                  <TableCell><StatusBadge status={b.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
