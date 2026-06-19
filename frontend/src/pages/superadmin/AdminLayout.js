import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { BrandMark } from "../../components/brand";
import { Button } from "../../components/ui/button";
import { Avatar, AvatarFallback } from "../../components/ui/avatar";
import {
  LayoutDashboard, Building2, Users, CreditCard, CalendarDays, Mail,
  ScrollText, Settings, Activity, LogOut, Shield,
} from "lucide-react";

const NAV = [
  { to: "/superadmin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/superadmin/businesses", label: "Businesses", icon: Building2 },
  { to: "/superadmin/users", label: "Users", icon: Users },
  { to: "/superadmin/subscriptions", label: "Subscriptions & Revenue", icon: CreditCard },
  { to: "/superadmin/bookings", label: "All Bookings", icon: CalendarDays },
  { to: "/superadmin/emails", label: "Email & Notifications", icon: Mail },
  { to: "/superadmin/audit-log", label: "Audit Log", icon: ScrollText },
  { to: "/superadmin/settings", label: "Platform Settings", icon: Settings },
  { to: "/superadmin/system", label: "System Health", icon: Activity },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="admin-dark min-h-screen bg-background text-foreground flex">
      <aside className="w-64 border-r border-border bg-card fixed inset-y-0 flex flex-col">
        <div className="p-5 border-b border-border flex items-center gap-2.5">
          <BrandMark size={32} />
          <div><div className="font-heading font-bold text-white leading-none">Diamond <span className="text-gold">Booking</span></div></div>
          <span className="ml-auto text-[9px] font-bold tracking-wider bg-gold text-navy px-1.5 py-0.5 rounded">ADMIN</span>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1 no-scrollbar">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} data-testid={`admin-nav-${n.label.split(" ")[0].toLowerCase()}`}
              className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${isActive ? "bg-gold text-navy" : "text-muted-foreground hover:bg-secondary hover:text-white"}`}>
              <n.icon className="w-[18px] h-[18px]" /><span className="truncate">{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-border p-3 flex items-center gap-3">
          <Avatar className="w-9 h-9"><AvatarFallback className="bg-gold text-navy text-sm"><Shield className="w-4 h-4" /></AvatarFallback></Avatar>
          <div className="flex-1 min-w-0"><div className="text-sm font-medium text-white truncate">{user?.name}</div><div className="text-xs text-gold">Super Admin</div></div>
          <Button variant="ghost" size="icon" onClick={logout} className="text-muted-foreground hover:text-white" data-testid="admin-logout"><LogOut className="w-4 h-4" /></Button>
        </div>
      </aside>
      <main className="flex-1 ml-64 p-6 lg:p-8 max-w-[1400px]"><Outlet /></main>
    </div>
  );
}
