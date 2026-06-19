import React, { useEffect, useState, useCallback } from "react";
import api, { API } from "../../lib/api";
import { InlineLoader, fmtDateTime } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../../components/ui/collapsible";
import { Search, Download, ChevronDown, ScrollText } from "lucide-react";

const ACTIONS = ["USER_REGISTERED", "USER_LOGIN", "USER_DELETED", "BUSINESS_CREATED", "BUSINESS_SUSPENDED", "BUSINESS_REACTIVATED", "BUSINESS_DELETED", "PLAN_CHANGED", "SUBSCRIPTION_ACTIVATED", "SUBSCRIPTION_CANCELLED", "IMPERSONATE_USER", "BROADCAST_EMAIL_SENT", "SETTINGS_CHANGED"];

export default function AdminAuditLog() {
  const [logs, setLogs] = useState(null);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("all");

  const load = useCallback(async () => {
    const params = {};
    if (search) params.search = search;
    if (action !== "all") params.action = action;
    const r = await api.get("/superadmin/audit-log", { params });
    setLogs(r.data.data);
  }, [search, action]);
  useEffect(() => { load(); }, [load]);

  const exportCsv = () => {
    const token = localStorage.getItem("db_token");
    fetch(`${API}/superadmin/audit-log/export`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob()).then((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "audit-log.csv"; a.click(); });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="font-heading text-3xl font-bold text-white">Audit Log</h1><p className="text-muted-foreground mt-1">Immutable record of platform actions.</p></div>
        <Button variant="outline" onClick={exportCsv} className="border-border bg-secondary text-white" data-testid="export-audit"><Download className="w-4 h-4 mr-1.5" />Export CSV</Button>
      </div>

      <Card className="p-4 border border-border bg-card flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder="Search user or target" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 bg-secondary border-border text-white" data-testid="audit-search" /></div>
        <Select value={action} onValueChange={setAction}><SelectTrigger className="w-56 bg-secondary border-border text-white"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All actions</SelectItem>{ACTIONS.map((a) => <SelectItem key={a} value={a}>{a.replace(/_/g, " ")}</SelectItem>)}</SelectContent></Select>
      </Card>

      <Card className="border border-border bg-card overflow-hidden">
        {!logs ? <InlineLoader /> : logs.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground"><ScrollText className="w-10 h-10 mx-auto mb-3 opacity-40" />No log entries.</div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map((l) => (
              <Collapsible key={l.id}>
                <CollapsibleTrigger className="w-full flex items-center gap-3 p-4 hover:bg-secondary transition-colors text-left" data-testid={`audit-row-${l.id}`}>
                  <Badge className="bg-gold/15 text-gold border-0 shrink-0">{l.action.replace(/_/g, " ")}</Badge>
                  <div className="flex-1 min-w-0"><span className="text-white/90 text-sm">{l.user_email}</span><span className="text-muted-foreground text-sm"> → {l.target_type} {l.target_id?.slice(0, 12)}</span></div>
                  <span className="text-xs text-muted-foreground shrink-0">{fmtDateTime(l.created_at)}</span>
                  <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                </CollapsibleTrigger>
                <CollapsibleContent><pre className="px-4 pb-4 text-xs text-muted-foreground overflow-x-auto">{JSON.stringify(l.metadata, null, 2)}</pre></CollapsibleContent>
              </Collapsible>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
