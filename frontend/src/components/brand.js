import React from "react";
import { LOGO_HEAD, LOGO_HEADER_WHITE, LOGO_VIDEO } from "../lib/api";

export const BrandMark = ({ size = 36, className = "" }) => (
  <img src={LOGO_HEAD} alt="Diamond Booking" width={size} height={size}
    className={`object-contain ${className}`} style={{ width: size, height: size }} />
);

export const LogoFull = ({ className = "", dark = false }) => (
  <div className={`flex items-center gap-2.5 ${className}`}>
    <BrandMark size={34} />
    <div className="leading-none">
      <div className={`font-heading font-bold text-lg tracking-tight ${dark ? "text-white" : "text-navy"}`}>Diamond</div>
      <div className="text-[10px] font-medium tracking-[0.25em] text-gold uppercase">Booking</div>
    </div>
  </div>
);

export const LogoVideo = ({ size = 120, className = "" }) => (
  <img src={LOGO_HEAD} alt="Diamond Booking" className={`object-contain ${className}`}
    style={{ width: size, height: size, animation: "floaty 4s ease-in-out infinite" }} />
);

export const HeaderLogoWhite = ({ className = "" }) => (
  <img src={LOGO_HEADER_WHITE} alt="Diamond Booking" className={`object-contain ${className}`} />
);
