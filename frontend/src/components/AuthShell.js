import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { LogoFull, LogoVideo } from "./brand";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen flex">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-1/2 gradient-navy relative overflow-hidden flex-col justify-between p-12">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, #d4a843 0%, transparent 40%), radial-gradient(circle at 80% 70%, #d4a843 0%, transparent 40%)" }} />
        <Link to="/" className="relative z-10 flex items-center gap-2.5">
          <div className="font-heading font-bold text-xl text-white tracking-tight">Diamond <span className="text-gold">Booking</span></div>
        </Link>
        <div className="relative z-10">
          <LogoVideo size={180} className="mb-8" />
          <h2 className="font-heading text-3xl font-bold text-white leading-tight max-w-md">
            The booking platform built for growing businesses.
          </h2>
          <p className="text-white/60 mt-4 max-w-md">Let your clients book 24/7. Manage your team, services and calendar from one elegant dashboard.</p>
        </div>
        <div className="relative z-10 text-white/40 text-sm">© 2026 Diamond Booking. All rights reserved.</div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-background">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="w-full max-w-md">
          <div className="lg:hidden mb-8"><LogoFull /></div>
          <h1 className="font-heading text-3xl font-bold text-foreground tracking-tight">{title}</h1>
          {subtitle && <p className="text-muted-foreground mt-2">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
        </motion.div>
      </div>
    </div>
  );
}
