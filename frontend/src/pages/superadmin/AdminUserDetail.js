import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { InlineLoader, fmtDateTime } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { ArrowLeft, Ban, CheckCircle, KeyRound, MailCheck, Eye, Trash2 } from "lucide-react";

export default function AdminUserDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { startImpersonation } = useAuth();
  const [d, setD] = useState(null);

  const load = () => api.get(`/superadmin/users/${id}`).then((r) => setD(r.data.data));
  useEffect(() => { load(); }, [id]);
  if (!d) return <InlineLoader />;
  const u = d.user;

  const update = async (fields, msg) => { await api.put(`/superadmin/users/${id}`, fields); toast.success(msg); load(); };
  const resetPw = async () => { await api.post(`/superadmin/users/${id}/reset-password`); toast.success("Reset email sent"); };
  const verify = async () => { await api.post(`/superadmin/users/${id}/verify-email`); toast.success("Email verified"); load(); };
  const impersonate = async () => { const r = await api.post(`/superadmin/users/${id}/impersonate`); startImpersonation(r.data.data.token, r.data.data.user, r.data.data.business_name); };
  const del = async () => { if (!window.confirm("Delete this user?")) return; await api.delete(`/superadmin/users/${id}`); toast.success("User deleted"); nav("/superadmin/users"); };

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => nav("/superadmin/users")} className="text-muted-foreground hover:text-white"><ArrowLeft className="w-4 h-4 mr-1.5" />Users</Button>
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-3"><h1 className="font-heading text-3xl font-bold text-white">{u.name}</h1>{u.is_active ? <Badge className="bg-green-500/20 text-green-400 border-0">Active</Badge> : <Badge className="bg-red-500/20 text-red-400 border-0">Disabled</Badge>}</div>
          <p className="text-muted-foreground mt-1">{u.email} · {u.role}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {u.is_active ? <Button variant="outline" onClick={() => update({ is_active: false }, "Disabled")} className="border-border bg-secondary text-white hover:bg-red-500/20" data-testid="disable-user"><Ban className="w-4 h-4 mr-1.5" />Disable</Button>
            : <Button variant="outline" onClick={() => update({ is_active: true }, "Enabled")} className="border-border bg-secondary text-white"><CheckCircle className="w-4 h-4 mr-1.5" />Enable</Button>}
          <Button variant="outline" onClick={resetPw} className="border-border bg-secondary text-white"><KeyRound className="w-4 h-4 mr-1.5" />Reset Password</Button>
          {!u.email_verified && <Button variant="outline" onClick={verify} className="border-border bg-secondary text-white"><MailCheck className="w-4 h-4 mr-1.5" />Verify Email</Button>}
          {u.role !== "SUPER_ADMIN" && <Button variant="outline" onClick={impersonate} className="border-border bg-secondary text-white"><Eye className="w-4 h-4 mr-1.5" />Impersonate</Button>}
          {u.role !== "SUPER_ADMIN" && <Button variant="outline" onClick={del} className="border-border bg-secondary text-red-400 hover:bg-red-500/20"><Trash2 className="w-4 h-4 mr-1.5" />Delete</Button>}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5 border border-border bg-card space-y-3">
          <h3 className="font-heading font-semibold text-white">Profile</h3>
          {[["Email", u.email], ["Role", u.role], ["Business", d.business?.name || "—"], ["Verified", u.email_verified ? "Yes" : "No"], ["Last login", u.last_login_at ? fmtDateTime(u.last_login_at) : "Never"]].map(([k, v]) => <div key={k} className="flex justify-between text-sm border-b border-border pb-2"><span className="text-muted-foreground">{k}</span><span className="text-white/90">{v}</span></div>)}
          {u.role !== "SUPER_ADMIN" && (
            <div className="pt-2"><label className="text-sm text-muted-foreground">Change role</label>
              <Select value={u.role} onValueChange={(v) => update({ role: v }, "Role updated")}><SelectTrigger className="mt-1.5 bg-secondary border-border text-white"><SelectValue /></SelectTrigger><SelectContent>{["OWNER", "ADMIN", "STAFF"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select>
            </div>
          )}
        </Card>
        <Card className="p-5 border border-border bg-card">
          <h3 className="font-heading font-semibold text-white mb-3">Login history</h3>
          {d.logins.length === 0 ? <p className="text-sm text-muted-foreground">No logins recorded.</p> : d.logins.map((l, i) => <div key={i} className="flex justify-between text-sm py-2 border-b border-border"><span className="text-white/80">{fmtDateTime(l.at)}</span><span className="text-muted-foreground">{l.ip || "—"}</span></div>)}
        </Card>
      </div>
    </div>
  );
}
