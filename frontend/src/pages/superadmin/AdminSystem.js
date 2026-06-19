import React, { useEffect, useState } from "react";
import api from "../../lib/api";
import { InlineLoader } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Database, CreditCard, Mail, Server, CheckCircle2, XCircle, Users, Building2, CalendarDays, UserCircle } from "lucide-react";

export default function AdminSystem() {
  const [health, setHealth] = useState(null);
  const [stats, setStats] = useState(null);
  useEffect(() => { api.get("/superadmin/system/health").then((r) => setHealth(r.data.data)); api.get("/superadmin/system/stats").then((r) => setStats(r.data.data)); }, []);
  if (!health || !stats) return <InlineLoader />;

  const Service = ({ icon: Icon, name, ok }) => (
    <Card className="p-5 border border-border bg-card flex items-center gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${ok ? "bg-green-500/15" : "bg-red-500/15"}`}><Icon className={`w-5 h-5 ${ok ? "text-green-400" : "text-red-400"}`} /></div>
      <div className="flex-1"><div className="font-medium text-white">{name}</div><div className="text-xs text-muted-foreground">{ok ? "Operational" : "Down"}</div></div>
      {ok ? <CheckCircle2 className="w-5 h-5 text-green-400" /> : <XCircle className="w-5 h-5 text-red-400" />}
    </Card>
  );

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-white">System Health</h1><p className="text-muted-foreground mt-1">Live status of platform services.</p></div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Service icon={Database} name="Database" ok={health.database} />
        <Service icon={CreditCard} name="Stripe" ok={health.stripe} />
        <Service icon={Mail} name="Email (Resend)" ok={health.email} />
        <Service icon={Server} name="API Server" ok={true} />
      </div>

      <Card className="p-6 border border-border bg-card">
        <h3 className="font-heading font-semibold text-white mb-4">Database records</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[[Users, "Users", stats.users], [Building2, "Businesses", stats.businesses], [CalendarDays, "Bookings", stats.bookings], [UserCircle, "Customers", stats.customers], [Server, "Services", stats.services], [Users, "Staff", stats.staff], [Database, "Audit Logs", stats.audit_logs]].map(([Icon, label, val], i) => (
            <div key={i} className="p-4 rounded-xl bg-secondary"><div className="flex items-center gap-2 text-muted-foreground text-xs uppercase"><Icon className="w-3.5 h-3.5" />{label}</div><div className="font-heading text-2xl font-bold text-white mt-1">{val}</div></div>
          ))}
        </div>
      </Card>

      <Card className="p-6 border border-border bg-card">
        <h3 className="font-heading font-semibold text-white mb-4">Deployment</h3>
        <div className="grid sm:grid-cols-3 gap-4 text-sm">
          <div><div className="text-muted-foreground">Version</div><div className="text-white font-medium mt-0.5">{health.version}</div></div>
          <div><div className="text-muted-foreground">Last checked</div><div className="text-white font-medium mt-0.5">{new Date(health.deployed_at).toLocaleString()}</div></div>
          <div><div className="text-muted-foreground">Environment</div><div className="text-white font-medium mt-0.5">Production</div></div>
        </div>
      </Card>
    </div>
  );
}
