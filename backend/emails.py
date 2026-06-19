import os
import asyncio
import logging
import resend
from deps import SENDER_EMAIL

logger = logging.getLogger(__name__)
resend.api_key = os.environ.get('RESEND_API_KEY')

BRAND = "#1a1f36"
GOLD = "#d4a843"


def _wrap(title: str, body_html: str) -> str:
    return f"""
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 0;font-family:Arial,sans-serif;">
      <tr><td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e5;">
          <tr><td style="background:{BRAND};padding:24px 32px;">
            <span style="color:{GOLD};font-size:22px;font-weight:bold;letter-spacing:0.5px;">&#9670; Diamond Booking</span>
          </td></tr>
          <tr><td style="padding:32px;">
            <h1 style="color:{BRAND};font-size:22px;margin:0 0 16px;">{title}</h1>
            <div style="color:#444;font-size:15px;line-height:1.6;">{body_html}</div>
          </td></tr>
          <tr><td style="padding:20px 32px;background:#fafafa;border-top:1px solid #eee;color:#999;font-size:12px;">
            &copy; 2026 Diamond Booking. All rights reserved.
          </td></tr>
        </table>
      </td></tr>
    </table>
    """


async def send_email(to: str, subject: str, html: str):
    if not resend.api_key:
        logger.warning("No RESEND_API_KEY; skipping email to %s", to)
        return {"status": "skipped"}
    params = {"from": SENDER_EMAIL, "to": [to], "subject": subject, "html": html}
    try:
        res = await asyncio.to_thread(resend.Emails.send, params)
        return {"status": "success", "id": res.get("id") if isinstance(res, dict) else None}
    except Exception as e:
        logger.error("Email send failed to %s: %s", to, e)
        return {"status": "error", "error": str(e)}


async def email_welcome(to: str, name: str):
    body = f"<p>Hi {name},</p><p>Welcome to Diamond Booking! Your account is ready. Set up your services, add your team, and share your booking link to start taking appointments 24/7.</p><p>Let's grow your business.</p>"
    return await send_email(to, "Welcome to Diamond Booking", _wrap("Welcome aboard! \U0001F389", body))


async def email_verify(to: str, name: str, link: str):
    body = f"<p>Hi {name},</p><p>Please confirm your email address to activate your account.</p><p><a href='{link}' style='display:inline-block;background:{GOLD};color:{BRAND};padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;'>Verify Email</a></p>"
    return await send_email(to, "Verify your email", _wrap("Verify your email", body))


async def email_reset(to: str, name: str, link: str):
    body = f"<p>Hi {name},</p><p>We received a request to reset your password. Click below to choose a new one. If you didn't request this, ignore this email.</p><p><a href='{link}' style='display:inline-block;background:{GOLD};color:{BRAND};padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;'>Reset Password</a></p>"
    return await send_email(to, "Reset your password", _wrap("Reset your password", body))


async def email_booking_confirmation(to: str, name: str, biz: str, service: str, when: str, staff: str):
    body = f"<p>Hi {name},</p><p>Your appointment at <b>{biz}</b> is confirmed.</p><table style='margin:16px 0;font-size:14px;'><tr><td style='padding:4px 12px 4px 0;color:#888;'>Service</td><td><b>{service}</b></td></tr><tr><td style='padding:4px 12px 4px 0;color:#888;'>With</td><td>{staff}</td></tr><tr><td style='padding:4px 12px 4px 0;color:#888;'>When</td><td>{when}</td></tr></table><p>We look forward to seeing you!</p>"
    return await send_email(to, f"Booking confirmed at {biz}", _wrap("Booking confirmed \u2713", body))


async def email_owner_new_booking(to: str, biz: str, customer: str, service: str, when: str):
    body = f"<p>You have a new booking at <b>{biz}</b>.</p><table style='margin:16px 0;font-size:14px;'><tr><td style='padding:4px 12px 4px 0;color:#888;'>Client</td><td><b>{customer}</b></td></tr><tr><td style='padding:4px 12px 4px 0;color:#888;'>Service</td><td>{service}</td></tr><tr><td style='padding:4px 12px 4px 0;color:#888;'>When</td><td>{when}</td></tr></table>"
    return await send_email(to, f"New booking: {service}", _wrap("New booking received", body))


async def email_cancellation(to: str, name: str, biz: str, when: str):
    body = f"<p>Hi {name},</p><p>Your appointment at <b>{biz}</b> on {when} has been cancelled.</p>"
    return await send_email(to, f"Booking cancelled - {biz}", _wrap("Booking cancelled", body))
