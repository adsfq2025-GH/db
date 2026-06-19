import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../lib/api";
import { LogoFull, LogoVideo } from "../components/brand";
import { Button } from "../components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../components/ui/accordion";
import { Switch } from "../components/ui/switch";
import { CalendarCheck, Clock, Users, Database, Mail, BarChart3, Check, Star, ArrowRight, Sparkles } from "lucide-react";

const FEATURES = [
  { icon: CalendarCheck, title: "Online Booking Page", desc: "Your own branded link clients can use to book 24/7." },
  { icon: Clock, title: "Smart Scheduling", desc: "Automatic availability based on hours, staff and existing bookings." },
  { icon: Users, title: "Team Management", desc: "Add staff and assign which services each can perform." },
  { icon: Database, title: "Client Database", desc: "Track every client, their history and total spend." },
  { icon: Mail, title: "Email Notifications", desc: "Automated confirmations and reminders, sent for you." },
  { icon: BarChart3, title: "Business Analytics", desc: "Track bookings, revenue and growth at a glance." },
];

const SALON = "https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200";

export default function Landing() {
  const [annual, setAnnual] = useState(false);
  const [plans, setPlans] = useState([]);

  useEffect(() => { api.get("/plans").then((r) => setPlans(r.data.data)).catch(() => {}); }, []);

  const fmtPrice = (p) => annual ? Math.round(p * 10) : p;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-background/80 border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <LogoFull />
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-navy transition-colors">Features</a>
            <a href="#pricing" className="hover:text-navy transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-navy transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login"><Button variant="ghost" data-testid="nav-login">Login</Button></Link>
            <Link to="/register"><Button className="bg-navy hover:bg-navy/90 text-white" data-testid="nav-get-started">Get Started</Button></Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative gradient-navy overflow-hidden">
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(circle at 15% 20%, #d4a843 0%, transparent 35%), radial-gradient(circle at 85% 60%, #d4a843 0%, transparent 35%)" }} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-2 gap-12 items-center relative z-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-gold text-xs font-medium mb-6">
              <Sparkles className="w-3.5 h-3.5" /> Built for growing businesses
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight leading-[1.05]">
              The Booking Platform Built for <span className="text-gold">Growing Businesses</span>
            </h1>
            <p className="text-lg text-white/70 mt-6 max-w-lg">
              Let your clients book appointments 24/7. Set up in minutes. Start for free.
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-8">
              <Link to="/register"><Button size="lg" className="bg-gold hover:bg-gold/90 text-navy font-semibold h-12 px-7 text-base" data-testid="hero-cta">Start Free Trial <ArrowRight className="w-4 h-4 ml-1.5" /></Button></Link>
              <a href="#features"><Button size="lg" variant="outline" className="h-12 px-7 text-base bg-transparent border-white/30 text-white hover:bg-white/10">See features</Button></a>
            </div>
            <p className="text-white/40 text-sm mt-4">14-day free trial · No credit card required</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.2 }} className="relative">
            <div className="rounded-3xl overflow-hidden border-2 border-white/10 shadow-2xl">
              <img src={SALON} alt="Premium salon" className="w-full h-[420px] object-cover" />
            </div>
            <div className="absolute -bottom-6 -left-6 bg-background rounded-2xl shadow-xl p-4 flex items-center gap-3 border">
              <LogoVideo size={48} />
              <div><div className="font-heading font-bold text-navy text-sm">New booking!</div><div className="text-xs text-muted-foreground">Haircut · 2:30 PM</div></div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-navy tracking-tight">Everything you need to run bookings</h2>
          <p className="text-muted-foreground mt-4 text-lg">One elegant platform that replaces the phone tag, sticky notes and double-bookings.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-14">
          {FEATURES.map((f, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.4, delay: i * 0.05 }}
              className="rounded-2xl border bg-card p-8 hover:shadow-lg hover:border-gold/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-navy flex items-center justify-center mb-5"><f.icon className="w-6 h-6 text-gold" /></div>
              <h3 className="font-heading font-semibold text-lg text-navy">{f.title}</h3>
              <p className="text-muted-foreground mt-2">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-muted/40 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center"><h2 className="font-heading text-3xl sm:text-4xl font-bold text-navy">How it works</h2></div>
          <div className="grid md:grid-cols-3 gap-8 mt-14">
            {[["Sign Up", "Create your free account in seconds."], ["Set Up Your Services", "Add services, staff and your hours."], ["Share Your Booking Link", "Send clients your link and start taking bookings."]].map(([t, d], i) => (
              <div key={i} className="text-center">
                <div className="w-14 h-14 rounded-full gradient-gold flex items-center justify-center mx-auto font-heading font-bold text-navy text-xl">{i + 1}</div>
                <h3 className="font-heading font-semibold text-lg text-navy mt-5">{t}</h3>
                <p className="text-muted-foreground mt-2">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-navy">Simple, transparent pricing</h2>
          <p className="text-muted-foreground mt-4 text-lg">Start free. Upgrade as you grow.</p>
          <div className="flex items-center justify-center gap-3 mt-6">
            <span className={!annual ? "font-semibold text-navy" : "text-muted-foreground"}>Monthly</span>
            <Switch checked={annual} onCheckedChange={setAnnual} data-testid="pricing-toggle" />
            <span className={annual ? "font-semibold text-navy" : "text-muted-foreground"}>Annual <span className="text-gold text-sm">(2 months free)</span></span>
          </div>
        </div>
        <div className="grid lg:grid-cols-4 gap-6 mt-14">
          {plans.map((p) => {
            const popular = p.slug === "PROFESSIONAL";
            return (
              <div key={p.slug} className={`rounded-2xl border-2 p-7 flex flex-col relative ${popular ? "border-gold shadow-xl scale-[1.02] bg-card" : "border-border bg-card"}`} data-testid={`pricing-${p.slug}`}>
                {popular && <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[11px] font-bold uppercase tracking-wider bg-gold text-navy px-3 py-1 rounded-full">Most Popular</span>}
                <h3 className="font-heading font-bold text-xl text-navy">{p.name}</h3>
                <div className="mt-3"><span className="font-heading text-4xl font-bold text-navy">${fmtPrice(p.price)}</span><span className="text-muted-foreground">/{annual ? "yr" : "mo"}</span></div>
                <ul className="mt-6 space-y-3 flex-1">
                  {(p.features || []).map((f, i) => <li key={i} className="flex items-start gap-2.5 text-sm"><Check className="w-4 h-4 text-success mt-0.5 shrink-0" /><span className="text-foreground/80">{f}</span></li>)}
                </ul>
                <Link to="/register" className="mt-7"><Button className={`w-full h-11 font-semibold ${popular ? "bg-gold hover:bg-gold/90 text-navy" : "bg-navy hover:bg-navy/90 text-white"}`}>{p.price === 0 ? "Start free" : "Start trial"}</Button></Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-navy py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center"><h2 className="font-heading text-3xl sm:text-4xl font-bold text-white">Loved by business owners</h2></div>
          <div className="grid md:grid-cols-3 gap-6 mt-14">
            {[["Diamond Booking doubled our online bookings in a month.", "Maya R.", "Glow Beauty Studio"],
              ["Set up took 10 minutes. My clients love the booking page.", "James T.", "Fade District Barbers"],
              ["The dashboard makes managing my team effortless.", "Priya S.", "Zen Wellness Clinic"]].map(([q, n, b], i) => (
              <div key={i} className="rounded-2xl bg-white/5 border border-white/10 p-7">
                <div className="flex gap-1 text-gold mb-4">{[...Array(5)].map((_, j) => <Star key={j} className="w-4 h-4 fill-gold" />)}</div>
                <p className="text-white/90">"{q}"</p>
                <div className="mt-5"><div className="font-semibold text-white">{n}</div><div className="text-white/50 text-sm">{b}</div></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="text-center mb-12"><h2 className="font-heading text-3xl sm:text-4xl font-bold text-navy">Frequently asked questions</h2></div>
        <Accordion type="single" collapsible className="w-full">
          {[["How does the free trial work?", "You get full access to your chosen plan for 14 days, no credit card required. Cancel anytime."],
            ["Can I cancel anytime?", "Yes. Cancel from your billing settings and you keep access until the end of your period."],
            ["Do my clients need to create an account?", "No. Clients book in seconds on your public page — no login required."],
            ["Can I customize my booking page?", "Absolutely. Add your logo, brand color and a welcome message."],
            ["What payment methods do you accept?", "All major credit and debit cards via our secure Stripe checkout."]].map(([q, a], i) => (
            <AccordionItem key={i} value={`item-${i}`}>
              <AccordionTrigger className="font-heading font-semibold text-left">{q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* Footer */}
      <footer className="bg-navy border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row justify-between gap-8">
          <div>
            <div className="font-heading font-bold text-xl text-white">Diamond <span className="text-gold">Booking</span></div>
            <p className="text-white/50 text-sm mt-3 max-w-xs">The booking platform built for growing businesses.</p>
          </div>
          <div className="flex flex-wrap gap-x-12 gap-y-6 text-sm">
            <div className="flex flex-col gap-2"><span className="text-white/40 uppercase text-xs tracking-widest mb-1">Product</span><a href="#features" className="text-white/70 hover:text-gold">Features</a><a href="#pricing" className="text-white/70 hover:text-gold">Pricing</a><a href="#faq" className="text-white/70 hover:text-gold">FAQ</a></div>
            <div className="flex flex-col gap-2"><span className="text-white/40 uppercase text-xs tracking-widest mb-1">Account</span><Link to="/login" className="text-white/70 hover:text-gold">Login</Link><Link to="/register" className="text-white/70 hover:text-gold">Sign Up</Link></div>
            <div className="flex flex-col gap-2"><span className="text-white/40 uppercase text-xs tracking-widest mb-1">Legal</span><a href="#" className="text-white/70 hover:text-gold">Terms</a><a href="#" className="text-white/70 hover:text-gold">Privacy</a><a href="#" className="text-white/70 hover:text-gold">Contact</a></div>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-white/40 text-sm">© 2026 Diamond Booking. All rights reserved.</div>
      </footer>
    </div>
  );
}
