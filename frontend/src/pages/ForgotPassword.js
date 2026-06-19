import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import api from "../lib/api";
import AuthShell from "../components/AuthShell";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { Mail, Loader2, CheckCircle2 } from "lucide-react";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setSent(true);
    } catch (err) {
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a secure reset link"
      footer={<Link to="/login" className="text-gold font-semibold hover:underline">Back to sign in</Link>}>
      {sent ? (
        <div className="text-center py-8" data-testid="forgot-success">
          <CheckCircle2 className="w-12 h-12 text-success mx-auto mb-4" />
          <p className="text-foreground font-medium">Check your inbox</p>
          <p className="text-muted-foreground text-sm mt-1">If an account exists for {email}, a reset link is on its way.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" data-testid="forgot-form">
          <div>
            <Label htmlFor="email">Email</Label>
            <div className="relative mt-1.5">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.com" className="pl-10 h-11" data-testid="forgot-email-input" />
            </div>
          </div>
          <Button type="submit" disabled={loading} className="w-full h-11 bg-navy hover:bg-navy/90 text-white font-semibold" data-testid="forgot-submit-button">
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
