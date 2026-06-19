import React, { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { BrandMark } from "./brand";
import { Copy, Check, Download, Share2, MessageCircle, Mail, Twitter, Facebook, MapPin } from "lucide-react";

export default function ShareDialog({ open, setOpen, business }) {
  const [copied, setCopied] = useState(false);
  const qrRef = useRef(null);
  if (!business) return null;

  const url = `${window.location.origin}/book/${business.slug}`;
  const title = `Book an appointment with ${business.name}`;
  const text = `${business.welcome_message || `Book your appointment with ${business.name} online`} — ${url}`;

  const copy = () => { navigator.clipboard.writeText(url); setCopied(true); toast.success("Link copied"); setTimeout(() => setCopied(false), 1500); };

  const downloadQr = () => {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${business.slug}-booking-qr.png`;
    a.click();
    toast.success("QR code downloaded");
  };

  const nativeShare = async () => {
    if (navigator.share) { try { await navigator.share({ title, text, url }); } catch (e) {} }
    else copy();
  };

  const shareLinks = [
    { icon: MessageCircle, label: "WhatsApp", color: "#25D366", href: `https://wa.me/?text=${encodeURIComponent(text)}` },
    { icon: Twitter, label: "X", color: "#000000", href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}` },
    { icon: Facebook, label: "Facebook", color: "#1877F2", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
    { icon: Mail, label: "Email", color: "#6B7280", href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}` },
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="font-heading flex items-center gap-2"><Share2 className="w-5 h-5 text-gold" />Share your booking link</DialogTitle></DialogHeader>

        {/* Social preview card */}
        <div className="rounded-xl border overflow-hidden shadow-sm" data-testid="share-preview-card">
          <div className="h-24 gradient-navy relative flex items-center justify-center">
            <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 30% 50%, #d4a843 0%, transparent 50%)" }} />
            {business.logo_url ? <img src={business.logo_url} alt="" className="w-14 h-14 rounded-xl object-cover border-2 border-white/20 relative z-10" /> : <BrandMark size={44} className="relative z-10" />}
          </div>
          <div className="p-3 bg-card">
            <div className="font-heading font-semibold text-navy text-sm">{title}</div>
            <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{business.welcome_message || "Book online 24/7 with Diamond Booking"}</div>
            <div className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1"><MapPin className="w-3 h-3" />{url.replace(/^https?:\/\//, "")}</div>
          </div>
        </div>

        {/* QR */}
        <div className="flex flex-col items-center gap-3 py-2">
          <div ref={qrRef} className="p-3 bg-white rounded-xl border" data-testid="share-qr">
            <QRCodeCanvas value={url} size={148} level="M" fgColor="#1a1f36" imageSettings={{ src: "", height: 0, width: 0, excavate: false }} />
          </div>
          <Button variant="outline" size="sm" onClick={downloadQr} data-testid="download-qr-button"><Download className="w-4 h-4 mr-1.5" />Download QR</Button>
        </div>

        {/* Copy link */}
        <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2">
          <span className="flex-1 text-sm truncate text-navy px-1">{url}</span>
          <Button size="sm" onClick={copy} className="bg-navy text-white hover:bg-navy/90 shrink-0" data-testid="share-copy-button">
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </Button>
        </div>

        {/* Share buttons */}
        <div className="grid grid-cols-4 gap-2">
          {shareLinks.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noreferrer" data-testid={`share-${s.label.toLowerCase()}`}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border hover:bg-muted/50 transition-colors">
              <s.icon className="w-5 h-5" style={{ color: s.color }} /><span className="text-[11px] text-muted-foreground">{s.label}</span>
            </a>
          ))}
        </div>
        {navigator.share && <Button variant="ghost" onClick={nativeShare} className="text-gold"><Share2 className="w-4 h-4 mr-1.5" />More options</Button>}
      </DialogContent>
    </Dialog>
  );
}
