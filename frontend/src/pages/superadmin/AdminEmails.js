import React, { useEffect, useState } from "react";
import api from "../../lib/api";
import { toast } from "sonner";
import { InlineLoader, fmtDateTime } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import { Badge } from "../../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Send, Loader2, Eye } from "lucide-react";

export default function AdminEmails() {
  const [audience, setAudience] = useState("all");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState(null);
  const [templates, setTemplates] = useState([]);

  const load = () => { api.get("/superadmin/emails/history").then((r) => setHistory(r.data.data)); api.get("/superadmin/emails/templates").then((r) => setTemplates(r.data.data)); };
  useEffect(() => { load(); }, []);

  const send = async () => {
    if (!subject || !body) { toast.error("Subject and body required"); return; }
    setSending(true);
    try { const r = await api.post("/superadmin/emails/broadcast", { audience, subject, body }); toast.success(`Sent to ${r.data.data.recipients} recipients`); setSubject(""); setBody(""); setPreview(false); load(); }
    catch (e) { toast.error("Failed"); } finally { setSending(false); }
  };

  return (
    <div className="space-y-6">
      <div><h1 className="font-heading text-3xl font-bold text-white">Email & Notifications</h1><p className="text-muted-foreground mt-1">Broadcast and manage transactional templates.</p></div>
      <Tabs defaultValue="broadcast">
        <TabsList className="bg-card border border-border"><TabsTrigger value="broadcast" data-testid="tab-broadcast">Broadcast</TabsTrigger><TabsTrigger value="history">History</TabsTrigger><TabsTrigger value="templates">Templates</TabsTrigger></TabsList>

        <TabsContent value="broadcast">
          <Card className="p-6 border border-border bg-card space-y-4 max-w-2xl">
            <div><Label className="text-white">Audience</Label>
              <Select value={audience} onValueChange={setAudience}><SelectTrigger className="mt-1.5 bg-secondary border-border text-white" data-testid="broadcast-audience"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All users</SelectItem>{["FREE", "STARTER", "PROFESSIONAL", "ENTERPRISE"].map((p) => <SelectItem key={p} value={`plan:${p}`}>{p} plan</SelectItem>)}</SelectContent></Select>
            </div>
            <div><Label className="text-white">Subject</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1.5 bg-secondary border-border text-white" data-testid="broadcast-subject" /></div>
            <div><Label className="text-white">Body (HTML supported)</Label><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} className="mt-1.5 bg-secondary border-border text-white" data-testid="broadcast-body" /></div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setPreview(!preview)} className="border-border bg-secondary text-white"><Eye className="w-4 h-4 mr-1.5" />{preview ? "Hide" : "Preview"}</Button>
              <Button onClick={send} disabled={sending} className="bg-gold text-navy hover:bg-gold/90" data-testid="broadcast-send">{sending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}<Send className="w-4 h-4 mr-1.5" />Send broadcast</Button>
            </div>
            {preview && <div className="rounded-lg border border-border p-4 bg-white text-black"><div className="font-bold mb-2">{subject || "(subject)"}</div><div dangerouslySetInnerHTML={{ __html: body || "(body)" }} /></div>}
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card className="border border-border bg-card p-5">
            {!history ? <InlineLoader /> : history.length === 0 ? <p className="text-muted-foreground text-sm">No broadcasts sent yet.</p> :
              history.map((h) => (
                <div key={h.id} className="flex items-center justify-between py-3 border-b border-border">
                  <div><div className="text-white font-medium">{h.subject}</div><div className="text-xs text-muted-foreground">{h.audience} · {fmtDateTime(h.sent_at)}</div></div>
                  <Badge className="bg-secondary text-white/80 border-0">{h.recipients_count} recipients</Badge>
                </div>
              ))}
          </Card>
        </TabsContent>

        <TabsContent value="templates">
          <div className="grid sm:grid-cols-2 gap-4">
            {templates.map((t) => (
              <Card key={t.id} className="p-5 border border-border bg-card"><div className="font-heading font-semibold text-white">{t.name}</div><div className="text-sm text-muted-foreground mt-1">Subject: {t.subject}</div><Badge className="mt-3 bg-green-500/20 text-green-400 border-0">Active</Badge></Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
