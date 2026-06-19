import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { InlineLoader, fmtDate } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Search, Check, X } from "lucide-react";

export default function AdminUsers() {
  const nav = useNavigate();
  const [users, setUsers] = useState(null);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");

  const load = useCallback(async () => {
    const params = {};
    if (search) params.search = search;
    if (role !== "all") params.role = role;
    const r = await api.get("/superadmin/users", { params });
    setUsers(r.data.data);
  }, [search, role]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-white">Users</h1><p className="text-muted-foreground mt-1">All platform accounts.</p></div>
      <Card className="p-4 border border-border bg-card flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 bg-secondary border-border text-white" data-testid="admin-users-search" /></div>
        <Select value={role} onValueChange={setRole}><SelectTrigger className="w-40 bg-secondary border-border text-white"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All roles</SelectItem>{["SUPER_ADMIN", "OWNER", "ADMIN", "STAFF"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select>
      </Card>
      <Card className="border border-border bg-card overflow-hidden">
        {!users ? <InlineLoader /> : (
          <Table>
            <TableHeader><TableRow className="border-border hover:bg-transparent"><TableHead className="text-muted-foreground">Name</TableHead><TableHead className="text-muted-foreground">Role</TableHead><TableHead className="text-muted-foreground">Business</TableHead><TableHead className="text-muted-foreground">Plan</TableHead><TableHead className="text-muted-foreground">Verified</TableHead><TableHead className="text-muted-foreground">Status</TableHead><TableHead className="text-muted-foreground">Created</TableHead></TableRow></TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} className="border-border cursor-pointer hover:bg-secondary" onClick={() => nav(`/superadmin/users/${u.id}`)} data-testid={`admin-user-row-${u.id}`}>
                  <TableCell className="text-white font-medium">{u.name}<div className="text-xs text-muted-foreground">{u.email}</div></TableCell>
                  <TableCell><Badge className={`border-0 ${u.role === "SUPER_ADMIN" ? "bg-gold/20 text-gold" : "bg-secondary text-white/80"}`}>{u.role}</Badge></TableCell>
                  <TableCell className="text-white/80">{u.business_name || "—"}</TableCell>
                  <TableCell className="text-white/80">{u.plan}</TableCell>
                  <TableCell>{u.email_verified ? <Check className="w-4 h-4 text-green-400" /> : <X className="w-4 h-4 text-muted-foreground" />}</TableCell>
                  <TableCell>{u.is_active ? <Badge className="bg-green-500/20 text-green-400 border-0">Active</Badge> : <Badge className="bg-red-500/20 text-red-400 border-0">Disabled</Badge>}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{fmtDate(u.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
