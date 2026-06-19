import React, { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import api from "../../lib/api";
import { InlineLoader, StatusBadge, money, fmtTime, fmtDate } from "../../components/common";
import ShareDialog from "../../components/ShareDialog";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { CalendarDays, TrendingUp, Users, DollarSign, Clock, ArrowUpRight, Share2 } from "lucide-react";

const StatCard = ({ icon: Icon, label, value, accent }) => (
  <Card className="p-5 border">
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${accent || "bg-navy/5"}`}><Icon className="w-[18px] h-[18px] text-navy" /></div>
    </div>
    <div className="font-heading text-3xl font-bold text-navy mt-3">{value}</div>
  </Card>
);

export default function Overview() {
  const [stats, setStats] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const { biz } = useOutletContext() || {};

  useEffect(() => { api.get("/business/stats").then((r) => setStats(r.data.data)).catch(() => {}); }, []);

  if (!stats) return <InlineLoader />;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-navy">Overview</h1>
          <p className="text-muted-foreground mt-1">Here's what's happening with your business.</p>
        </div>
        <Button onClick={() => setShareOpen(true)} className="bg-gold text-navy hover:bg-gold/90 font-semibold" data-testid="overview-share-button"><Share2 className="w-4 h-4 mr-1.5" />Share booking link</Button>
      </div>
      <ShareDialog open={shareOpen} setOpen={setShareOpen} business={biz} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={CalendarDays} label="Bookings today" value={stats.today} accent="bg-gold/15" />
        <StatCard icon={TrendingUp} label="This week" value={stats.week} />
        <StatCard icon={Clock} label="This month" value={stats.month} />
        <StatCard icon={DollarSign} label="Revenue (month)" value={money(stats.revenue_month)} accent="bg-success/10" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6 border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading font-semibold text-lg text-navy">Today's appointments</h2>
            <Link to="/dashboard/calendar" className="text-sm text-gold hover:underline flex items-center gap-1">Calendar <ArrowUpRight className="w-3.5 h-3.5" /></Link>
          </div>
          {stats.todays_appointments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No appointments today. Enjoy the calm! ☕</p>
          ) : (
            <div className="space-y-2">
              {stats.todays_appointments.map((b) => (
                <div key={b.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40">
                  <div className="w-1 h-10 rounded-full" style={{ backgroundColor: b.service_color }} />
                  <div className="flex-1 min-w-0"><div className="font-medium text-navy truncate">{b.customer_name}</div><div className="text-xs text-muted-foreground truncate">{b.service_name} · {b.staff_name}</div></div>
                  <div className="text-right"><div className="text-sm font-medium text-navy">{fmtTime(b.start_time)}</div><StatusBadge status={b.status} /></div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 border">
          <h2 className="font-heading font-semibold text-lg text-navy mb-4">Upcoming</h2>
          {stats.upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No upcoming appointments yet.</p>
          ) : (
            <div className="space-y-2">
              {stats.upcoming.map((b) => (
                <div key={b.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/40 transition-colors">
                  <Users className="w-4 h-4 text-muted-foreground" />
                  <div className="flex-1 min-w-0"><div className="font-medium text-navy text-sm truncate">{b.customer_name} · {b.service_name}</div><div className="text-xs text-muted-foreground">{fmtDate(b.start_time)} · {fmtTime(b.start_time)}</div></div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-6 border bg-gradient-to-br from-navy to-[#2a3257] text-white">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="text-sm text-white/60">Current plan</div>
            <div className="font-heading text-2xl font-bold mt-1">{stats.plan}</div>
            <div className="text-sm text-white/70 mt-2">
              {stats.usage.staff} staff · {stats.usage.services} services · {stats.usage.bookings_month} bookings this month
            </div>
          </div>
          <Link to="/dashboard/billing"><button className="bg-gold text-navy font-semibold px-5 py-2.5 rounded-xl hover:bg-gold/90 transition-colors">Manage plan</button></Link>
        </div>
      </Card>
    </div>
  );
}
