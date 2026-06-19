import React, { useEffect, useMemo, useState } from "react";
import api from "../../lib/api";
import { InlineLoader, StatusBadge, fmtTime } from "../../components/common";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, addMonths, addWeeks, addDays,
  format, isSameMonth, isSameDay, parseISO,
} from "date-fns";

export default function CalendarPage() {
  const [bookings, setBookings] = useState(null);
  const [staff, setStaff] = useState([]);
  const [staffFilter, setStaffFilter] = useState("all");
  const [view, setView] = useState("month");
  const [cursor, setCursor] = useState(new Date());
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api.get("/bookings").then((r) => setBookings(r.data.data));
    api.get("/staff").then((r) => setStaff(r.data.data.filter((s) => s.is_active)));
  }, []);

  const filtered = useMemo(() => {
    if (!bookings) return [];
    return bookings.filter((b) => b.status !== "CANCELLED" && (staffFilter === "all" || b.staff_id === staffFilter));
  }, [bookings, staffFilter]);

  const byDay = useMemo(() => {
    const map = {};
    filtered.forEach((b) => { const d = b.date; (map[d] = map[d] || []).push(b); });
    Object.values(map).forEach((arr) => arr.sort((a, b) => a.start_time.localeCompare(b.start_time)));
    return map;
  }, [filtered]);

  if (!bookings) return <InlineLoader />;

  const move = (dir) => {
    if (view === "month") setCursor(addMonths(cursor, dir));
    else if (view === "week") setCursor(addWeeks(cursor, dir));
    else setCursor(addDays(cursor, dir));
  };

  const days = view === "month"
    ? eachDayOfInterval({ start: startOfWeek(startOfMonth(cursor)), end: endOfWeek(endOfMonth(cursor)) })
    : view === "week"
      ? eachDayOfInterval({ start: startOfWeek(cursor), end: endOfWeek(cursor) })
      : [cursor];

  const title = view === "month" ? format(cursor, "MMMM yyyy") : view === "week" ? `Week of ${format(startOfWeek(cursor), "MMM d")}` : format(cursor, "EEEE, MMM d");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="font-heading text-3xl font-bold text-navy">Calendar</h1><p className="text-muted-foreground mt-1">Visualize your schedule.</p></div>
        <div className="flex items-center gap-2">
          <Select value={staffFilter} onValueChange={setStaffFilter}>
            <SelectTrigger className="w-40" data-testid="calendar-staff-filter"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All staff</SelectItem>{staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
          </Select>
          <div className="flex rounded-lg border overflow-hidden">
            {["day", "week", "month"].map((v) => <button key={v} onClick={() => setView(v)} className={`px-3 py-1.5 text-sm capitalize ${view === v ? "bg-navy text-white" : "bg-card text-muted-foreground hover:bg-muted"}`} data-testid={`view-${v}`}>{v}</button>)}
          </div>
        </div>
      </div>

      <Card className="border overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="font-heading font-semibold text-navy">{title}</h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => move(-1)} data-testid="cal-prev"><ChevronLeft className="w-4 h-4" /></Button>
            <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>Today</Button>
            <Button variant="ghost" size="icon" onClick={() => move(1)} data-testid="cal-next"><ChevronRight className="w-4 h-4" /></Button>
          </div>
        </div>

        {view === "day" ? (
          <div className="p-4 space-y-2 min-h-[300px]">
            {(byDay[format(cursor, "yyyy-MM-dd")] || []).length === 0 ? <p className="text-center text-muted-foreground py-12">No appointments.</p> :
              byDay[format(cursor, "yyyy-MM-dd")].map((b) => (
                <button key={b.id} onClick={() => setSelected(b)} className="w-full text-left flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors border-l-4" style={{ borderColor: b.service_color }}>
                  <div className="text-sm font-medium text-navy w-20">{fmtTime(b.start_time)}</div>
                  <div className="flex-1"><div className="font-medium text-navy">{b.customer_name}</div><div className="text-xs text-muted-foreground">{b.service_name} · {b.staff_name}</div></div>
                  <StatusBadge status={b.status} />
                </button>
              ))}
          </div>
        ) : (
          <div>
            <div className="grid grid-cols-7 border-b bg-muted/30">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="p-2 text-center text-xs font-medium text-muted-foreground">{d}</div>)}</div>
            <div className="grid grid-cols-7">
              {days.map((day, i) => {
                const key = format(day, "yyyy-MM-dd");
                const items = byDay[key] || [];
                const dim = view === "month" && !isSameMonth(day, cursor);
                return (
                  <div key={i} className={`min-h-[96px] border-b border-r p-1.5 ${dim ? "bg-muted/20" : ""} ${isSameDay(day, new Date()) ? "bg-gold/5" : ""}`}>
                    <div className={`text-xs font-medium mb-1 ${dim ? "text-muted-foreground/50" : "text-navy"} ${isSameDay(day, new Date()) ? "text-gold" : ""}`}>{format(day, "d")}</div>
                    <div className="space-y-1">
                      {items.slice(0, 3).map((b) => (
                        <button key={b.id} onClick={() => setSelected(b)} className="w-full text-left text-[10px] px-1.5 py-1 rounded text-white truncate" style={{ backgroundColor: b.service_color }} title={`${b.customer_name} - ${b.service_name}`}>{fmtTime(b.start_time)} {b.customer_name}</button>
                      ))}
                      {items.length > 3 && <div className="text-[10px] text-muted-foreground px-1">+{items.length - 3} more</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          {selected && (
            <>
              <DialogHeader><DialogTitle className="font-heading">{selected.customer_name}</DialogTitle></DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Service</span><span className="font-medium text-navy">{selected.service_name}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Staff</span><span className="font-medium text-navy">{selected.staff_name}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">When</span><span className="font-medium text-navy">{format(parseISO(selected.start_time), "MMM d, p")} UTC</span></div>
                <div className="flex justify-between items-center"><span className="text-muted-foreground">Status</span><StatusBadge status={selected.status} /></div>
                {selected.customer_email && <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span className="text-navy">{selected.customer_email}</span></div>}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
