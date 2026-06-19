import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { InlineLoader, money, fmtDate } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Search, Building2 } from "lucide-react";

const PLAN_COLOR = { FREE: "bg-slate-500/20 text-slate-300", STARTER: "bg-sky-500/20 text-sky-300", PROFESSIONAL: "bg-gold/20 text-gold", ENTERPRISE: "bg-purple-500/20 text-purple-300" };

export default function AdminBusinesses() {
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [plan, setPlan] = useState("all");
  const [status, setStatus] = useState("all");

  const load = useCallback(async () => {
    const params = {};
    if (search) params.search = search;
    if (plan !== "all") params.plan = plan;
    if (status !== "all") params.status = status;
    const r = await api.get("/superadmin/businesses", { params });
    setData(r.data.data);
  }, [search, plan, status]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-white">Businesses</h1><p className="text-muted-foreground mt-1">Every tenant on the platform.</p></div>

      <Card className="p-4 border border-border bg-card flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search name, owner email, city" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 bg-secondary border-border text-white" data-testid="admin-biz-search" /></div>
        <Select value={plan} onValueChange={setPlan}><SelectTrigger className="w-36 bg-secondary border-border text-white"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All plans</SelectItem>{["FREE", "STARTER", "PROFESSIONAL", "ENTERPRISE"].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select>
        <Select value={status} onValueChange={setStatus}><SelectTrigger className="w-36 bg-secondary border-border text-white"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All status</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="suspended">Suspended</SelectItem><SelectItem value="trial">Trial</SelectItem></SelectContent></Select>
      </Card>

      <Card className="border border-border bg-card overflow-hidden">
        {!data ? <InlineLoader /> : data.items.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground"><Building2 className="w-10 h-10 mx-auto mb-3 opacity-40" />No businesses found.</div>
        ) : (
          <Table>
            <TableHeader><TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-muted-foreground">Business</TableHead><TableHead className="text-muted-foreground">Owner</TableHead>
              <TableHead className="text-muted-foreground">Plan</TableHead><TableHead className="text-muted-foreground">Status</TableHead>
              <TableHead className="text-muted-foreground">Bookings</TableHead><TableHead className="text-muted-foreground">Revenue</TableHead><TableHead className="text-muted-foreground">Created</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {data.items.map((b) => (
                <TableRow key={b.id} className="border-border cursor-pointer hover:bg-secondary" onClick={() => nav(`/superadmin/businesses/${b.id}`)} data-testid={`admin-biz-row-${b.id}`}>
                  <TableCell className="font-medium text-white">{b.name}<div className="text-xs text-muted-foreground">{b.city || "—"}</div></TableCell>
                  <TableCell className="text-white/80">{b.owner_name}<div className="text-xs text-muted-foreground">{b.owner_email}</div></TableCell>
                  <TableCell><Badge className={`${PLAN_COLOR[b.plan]} border-0`}>{b.plan}</Badge></TableCell>
                  <TableCell>{b.is_active ? <Badge className="bg-green-500/20 text-green-400 border-0">Active</Badge> : <Badge className="bg-red-500/20 text-red-400 border-0">Suspended</Badge>}</TableCell>
                  <TableCell className="text-white/80">{b.total_bookings}</TableCell>
                  <TableCell className="text-gold font-medium">{money(b.revenue)}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{fmtDate(b.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
