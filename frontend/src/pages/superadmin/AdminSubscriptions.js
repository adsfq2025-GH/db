import React, { useEffect, useState } from "react";
import api from "../../lib/api";
import { InlineLoader, money } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { DollarSign, TrendingUp, Wallet, Users, Clock, Percent } from "lucide-react";

const tooltipStyle = { backgroundColor: "#161922", border: "1px solid #2a2f3a", borderRadius: 8, color: "#fff" };
const mlabel = (m) => { try { const [y, mo] = m.split("-"); return new Date(y, mo - 1).toLocaleString("en", { month: "short" }); } catch { return m; } };

const Kpi = ({ icon: Icon, label, value, accent }) => (
  <Card className="p-5 border border-border bg-card"><div className="flex items-center justify-between"><span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span><Icon className="w-4 h-4" style={{ color: accent }} /></div><div className="font-heading text-2xl font-bold text-white mt-2">{value}</div></Card>
);

export default function AdminSubscriptions() {
  const [m, setM] = useState(null);
  const [subs, setSubs] = useState(null);
  useEffect(() => {
    api.get("/superadmin/subscriptions/metrics").then((r) => setM(r.data.data));
    api.get("/superadmin/subscriptions").then((r) => setSubs(r.data.data));
  }, []);
  if (!m || !subs) return <InlineLoader />;
  const byPlan = m.by_plan.map((x) => ({ ...x, label: mlabel(x.month) }));

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-white">Subscriptions & Revenue</h1><p className="text-muted-foreground mt-1">Your recurring revenue at a glance.</p></div>
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <Kpi icon={DollarSign} label="MRR" value={money(m.mrr)} accent="#d4a843" />
        <Kpi icon={TrendingUp} label="ARR" value={money(m.arr)} accent="#22c55e" />
        <Kpi icon={Wallet} label="Total Rev" value={money(m.total_revenue)} accent="#d4a843" />
        <Kpi icon={Users} label="Active" value={m.active} accent="#38bdf8" />
        <Kpi icon={Clock} label="Trials" value={m.trial} accent="#a855f7" />
        <Kpi icon={Percent} label="Plans" value={subs.length} accent="#ef4444" />
      </div>

      <Card className="p-5 border border-border bg-card">
        <h3 className="font-heading font-semibold text-white mb-4">Revenue by plan over time</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={byPlan}><CartesianGrid strokeDasharray="3 3" stroke="#1e2231" /><XAxis dataKey="label" stroke="#9ca3af" fontSize={11} /><YAxis stroke="#9ca3af" fontSize={11} /><Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#1e2231" }} /><Legend /><Bar dataKey="STARTER" stackId="a" fill="#38bdf8" /><Bar dataKey="PROFESSIONAL" stackId="a" fill="#d4a843" /><Bar dataKey="ENTERPRISE" stackId="a" fill="#a855f7" radius={[4, 4, 0, 0]} /></BarChart>
        </ResponsiveContainer>
      </Card>

      <Card className="border border-border bg-card overflow-hidden">
        <h3 className="font-heading font-semibold text-white p-4 pb-2">All subscriptions</h3>
        <Table>
          <TableHeader><TableRow className="border-border hover:bg-transparent"><TableHead className="text-muted-foreground">Business</TableHead><TableHead className="text-muted-foreground">Owner</TableHead><TableHead className="text-muted-foreground">Plan</TableHead><TableHead className="text-muted-foreground">Status</TableHead><TableHead className="text-muted-foreground">MRR</TableHead><TableHead className="text-muted-foreground">Next billing</TableHead></TableRow></TableHeader>
          <TableBody>
            {subs.map((s) => (
              <TableRow key={s.id} className={`border-border ${s.status === "PAST_DUE" ? "bg-red-500/5" : ""}`}>
                <TableCell className="text-white font-medium">{s.business_name}</TableCell>
                <TableCell className="text-white/80">{s.owner_name}</TableCell>
                <TableCell className="text-gold">{s.plan}</TableCell>
                <TableCell>{s.status === "PAST_DUE" ? <Badge className="bg-red-500/20 text-red-400 border-0">PAST DUE</Badge> : <Badge className="bg-secondary text-white/80 border-0">{s.status}</Badge>}</TableCell>
                <TableCell className="text-white/80">{money(s.mrr)}</TableCell>
                <TableCell className="text-muted-foreground text-sm">{s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
