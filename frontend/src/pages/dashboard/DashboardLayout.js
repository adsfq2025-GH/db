import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { LogoFull } from "../../components/brand";
import { Button } from "../../components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../../components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "../../components/ui/sheet";
import {
  LayoutDashboard, Calendar, ListChecks, Scissors, Users, UserCircle, Settings,
  CreditCard, LogOut, Menu, ExternalLink, AlertTriangle,
} from "lucide-react";

const NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/dashboard/calendar", label: "Calendar", icon: Calendar },
  { to: "/dashboard/bookings", label: "Bookings", icon: ListChecks },
  { to: "/dashboard/services", label: "Services", icon: Scissors },
  { to: "/dashboard/staff", label: "Staff", icon: Users },
  { to: "/dashboard/clients", label: "Clients", icon: UserCircle },
  { to: "/dashboard/settings", label: "Settings", icon: Settings },
  { to: "/dashboard/billing", label: "Billing", icon: CreditCard },
];

function NavItems({ onClick }) {
  return (
    <nav className="flex-1 px-3 space-y-1">
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={onClick} data-testid={`nav-${n.label.toLowerCase()}`}
          className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive ? "bg-navy text-white" : "text-muted-foreground hover:bg-muted hover:text-navy"}`}>
          <n.icon className="w-[18px] h-[18px]" />{n.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function DashboardLayout() {
  const { user, logout, impersonating, exitImpersonation } = useAuth();
  const navigate = useNavigate();
  const [biz, setBiz] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => { api.get("/business").then((r) => setBiz(r.data.data)).catch(() => {}); }, []);

  const Sidebar = (
    <div className="flex flex-col h-full bg-card">
      <div className="p-5 border-b"><LogoFull /></div>
      <div className="flex-1 overflow-y-auto py-4"><NavItems onClick={() => setOpen(false)} /></div>
      {biz && (
        <a href={`/book/${biz.slug}`} target="_blank" rel="noreferrer" className="mx-3 mb-3 flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-gold/10 text-navy text-sm font-medium hover:bg-gold/20 transition-colors" data-testid="view-booking-page">
          <span className="truncate">View booking page</span><ExternalLink className="w-4 h-4 shrink-0" />
        </a>
      )}
      <div className="border-t p-3 flex items-center gap-3">
        <Avatar className="w-9 h-9"><AvatarImage src={user?.image} /><AvatarFallback className="bg-navy text-white text-sm">{user?.name?.[0]}</AvatarFallback></Avatar>
        <div className="flex-1 min-w-0"><div className="text-sm font-medium text-navy truncate">{user?.name}</div><div className="text-xs text-muted-foreground truncate">{user?.email}</div></div>
        <Button variant="ghost" size="icon" onClick={logout} data-testid="logout-button"><LogOut className="w-4 h-4" /></Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/30 flex">
      {impersonating && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-gold text-navy px-4 py-2 flex items-center justify-center gap-3 text-sm font-medium" data-testid="impersonation-banner">
          <AlertTriangle className="w-4 h-4" /> Viewing as {impersonating.businessName}
          <Button size="sm" variant="ghost" className="h-7 hover:bg-navy/10" onClick={exitImpersonation} data-testid="exit-impersonation">Exit Impersonation</Button>
        </div>
      )}
      <aside className={`hidden lg:flex w-64 border-r flex-col fixed inset-y-0 ${impersonating ? "top-10" : ""}`}>{Sidebar}</aside>
      <div className={`flex-1 lg:ml-64 ${impersonating ? "mt-10" : ""}`}>
        <header className="lg:hidden sticky top-0 z-30 bg-card border-b px-4 h-14 flex items-center justify-between">
          <LogoFull />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild><Button variant="ghost" size="icon"><Menu className="w-5 h-5" /></Button></SheetTrigger>
            <SheetContent side="left" className="p-0 w-64">{Sidebar}</SheetContent>
          </Sheet>
        </header>
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto"><Outlet context={{ biz }} /></main>
      </div>
    </div>
  );
}
