import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/api";
import { InlineLoader, money } from "../../components/common";
import { Card } from "../../components/ui/card";
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { Building2, CreditCard, DollarSign, TrendingUp, CalendarDays, Users, Percent, Activity, AlertTriangle } from "lucide-react";

const GOLD = "#d4a843", GREEN = "#22c55e", BLUE = "#38bdf8", PURPLE = "#a855f7", RED = "#ef4444";
const PIE_COLORS = { FREE: "#64748b", STARTER: BLUE, PROFESSIONAL: GOLD, ENTERPRISE: PURPLE };

const Kpi = ({ icon: Icon, label, value, sub, accent }) => (
  <Card className="p-5 border border-border bg-card">
    <div className="flex items-center justify-between">
      <span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
      <Icon className="w-4 h-4" style={{ color: accent || GOLD }} />
    </div>
    <div className="font-heading text-2xl font-bold text-white mt-2">{value}</div>
    {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
  </Card>
);

const tooltipStyle = { backgroundColor: "#161922", border: "1px solid #2a2f3a", borderRadius: 8, color: "#fff" };

const mlabel = (m) => { try { const [y, mo] = m.split("-"); return new Date(y, mo - 1).toLocaleString("en", { month: "short" }); } catch { return m; } };

export default function AdminOverview() {
  const [d, setD] = useState(null);
  useEffect(() => { api.get("/superadmin/stats").then((r) => setD(r.data.data)); }, []);
  if (!d) return <InlineLoader label="Loading platform metrics…" />;

  const rev = d.revenue_series.map((x) => ({ ...x, label: mlabel(x.month) }));
  const signup = d.signup_series.map((x) => ({ ...x, label: mlabel(x.month) }));
  const bk = d.booking_series.map((x) => ({ ...x, label: mlabel(x.month) }));
  const churn = d.churn_series.map((x) => ({ ...x, label: mlabel(x.month) }));

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-white">Platform Overview</h1><p className="text-muted-foreground mt-1">God-mode command center.</p></div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Building2} label="Total Businesses" value={d.total_businesses} sub={`+${d.new_businesses_month} this month`} />
        <Kpi icon={CreditCard} label="Active Subs" value={d.active_subscriptions} accent={GREEN} />
        <Kpi icon={DollarSign} label="MRR" value={money(d.mrr)} accent={GOLD} sub="Monthly recurring" />
        <Kpi icon={TrendingUp} label="ARR" value={money(d.arr)} accent={GREEN} />
        <Kpi icon={CalendarDays} label="Total Bookings" value={d.total_bookings} sub={`+${d.bookings_month} this month`} accent={BLUE} />
        <Kpi icon={Users} label="End-Clients" value={d.total_clients} accent={PURPLE} />
        <Kpi icon={Percent} label="Churn Rate" value={`${d.churn_rate}%`} accent={RED} />
        <Kpi icon={Activity} label="ARPU" value={money(d.arpu)} accent={GOLD} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5 border border-border bg-card">
          <h3 className="font-heading font-semibold text-white mb-4">Revenue (MRR) over time</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={rev}><CartesianGrid strokeDasharray="3 3" stroke="#1e2231" /><XAxis dataKey="label" stroke="#9ca3af" fontSize={11} /><YAxis stroke="#9ca3af" fontSize={11} /><Tooltip contentStyle={tooltipStyle} /><Line type="monotone" dataKey="mrr" stroke={GOLD} strokeWidth={2.5} dot={false} /></LineChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-5 border border-border bg-card">
          <h3 className="font-heading font-semibold text-white mb-4">New sign-ups</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={signup}><CartesianGrid strokeDasharray="3 3" stroke="#1e2231" /><XAxis dataKey="label" stroke="#9ca3af" fontSize={11} /><YAxis stroke="#9ca3af" fontSize={11} /><Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#1e2231" }} /><Bar dataKey="count" fill={GREEN} radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-5 border border-border bg-card">
          <h3 className="font-heading font-semibold text-white mb-4">Subscription distribution</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart><Pie data={d.distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3}>{d.distribution.map((e, i) => <Cell key={i} fill={PIE_COLORS[e.name] || "#64748b"} />)}</Pie><Tooltip contentStyle={tooltipStyle} /></PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-3 justify-center mt-2">{d.distribution.map((e) => <span key={e.name} className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[e.name] || "#64748b" }} />{e.name} ({e.value})</span>)}</div>
        </Card>
        <Card className="p-5 border border-border bg-card">
          <h3 className="font-heading font-semibold text-white mb-4">Bookings over time</h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={bk}><defs><linearGradient id="bkg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={BLUE} stopOpacity={0.4} /><stop offset="100%" stopColor={BLUE} stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#1e2231" /><XAxis dataKey="label" stroke="#9ca3af" fontSize={11} /><YAxis stroke="#9ca3af" fontSize={11} /><Tooltip contentStyle={tooltipStyle} /><Area type="monotone" dataKey="count" stroke={BLUE} fill="url(#bkg)" strokeWidth={2} /></AreaChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5 border border-border bg-card">
          <h3 className="font-heading font-semibold text-white mb-4">Recent activity</h3>
          <div className="space-y-2 max-h-72 overflow-y-auto no-scrollbar">
            {d.recent_activity.length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> :
              d.recent_activity.map((a) => (
                <div key={a.id} className="flex items-center gap-3 text-sm py-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" />
                  <span className="text-white/90 flex-1">{a.action.replace(/_/g, " ").toLowerCase()}</span>
                  <span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleDateString()}</span>
                </div>
              ))}
          </div>
        </Card>
        <Card className="p-5 border border-border bg-card">
          <h3 className="font-heading font-semibold text-white mb-4 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-destructive" />Needs attention</h3>
          {d.attention.length === 0 ? <p className="text-sm text-muted-foreground">All clear. 🎉</p> :
            <div className="space-y-2">{d.attention.map((a, i) => (
              <Link key={i} to={`/superadmin/businesses/${a.business_id}`} className="flex items-center justify-between p-2.5 rounded-lg bg-destructive/10 hover:bg-destructive/20 transition-colors text-sm">
                <span className="text-white">{a.name}</span><span className="text-destructive text-xs font-medium">{a.reason}</span>
              </Link>
            ))}</div>}
        </Card>
      </div>
    </div>
  );
}
