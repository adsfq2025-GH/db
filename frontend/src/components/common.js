import React from "react";
import { LogoVideo } from "./brand";
import { Badge } from "./ui/badge";

export const PageLoader = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
    <LogoVideo size={90} />
    <p className="text-muted-foreground text-sm animate-pulse">Loading…</p>
  </div>
);

export const InlineLoader = ({ label = "Loading…" }) => (
  <div className="flex items-center justify-center py-16 gap-3 text-muted-foreground">
    <div className="w-5 h-5 border-2 border-gold border-t-transparent rounded-full animate-spin" />
    <span className="text-sm">{label}</span>
  </div>
);

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-16 px-4" data-testid="empty-state">
    {Icon && (
      <div className="w-16 h-16 rounded-2xl bg-gold/10 flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-gold" />
      </div>
    )}
    <h3 className="font-heading font-semibold text-lg text-foreground">{title}</h3>
    {description && <p className="text-muted-foreground text-sm mt-1 max-w-sm">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

const STATUS_STYLES = {
  CONFIRMED: "bg-success/10 text-success border-success/20",
  PENDING: "bg-warning/10 text-yellow-700 border-warning/20",
  CANCELLED: "bg-destructive/10 text-destructive border-destructive/20",
  COMPLETED: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  NO_SHOW: "bg-muted text-muted-foreground border-border",
  ACTIVE: "bg-success/10 text-success border-success/20",
  TRIALING: "bg-gold/15 text-yellow-700 border-gold/30",
  PAST_DUE: "bg-destructive/10 text-destructive border-destructive/20",
};

export const StatusBadge = ({ status }) => (
  <Badge variant="outline" className={`font-medium ${STATUS_STYLES[status] || "bg-muted text-muted-foreground"}`}>
    {(status || "").replace("_", " ")}
  </Badge>
);

const PLAN_STYLES = {
  FREE: "bg-gray-100 text-gray-700 border-gray-200",
  STARTER: "bg-blue-50 text-blue-700 border-blue-200",
  PROFESSIONAL: "bg-gold/15 text-yellow-700 border-gold/30",
  ENTERPRISE: "bg-navy text-white border-navy",
};

export const PlanBadge = ({ plan }) => (
  <Badge variant="outline" className={`font-medium ${PLAN_STYLES[plan] || "bg-muted"}`}>{plan}</Badge>
);

export const money = (n, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n || 0);

export const fmtDate = (iso) => {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  catch { return iso; }
};

export const fmtTime = (iso) => {
  if (!iso) return "";
  try { return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }); }
  catch { return ""; }
};

export const fmtDateTime = (iso) => `${fmtDate(iso)} · ${fmtTime(iso)}`;
