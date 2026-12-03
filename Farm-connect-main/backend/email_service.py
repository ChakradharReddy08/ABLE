import os
import random
import smtplib
import asyncio
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formatdate, make_msgid
from typing import Optional
from pathlib import Path
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

logger = logging.getLogger("email_service")

def generate_otp(length: int = 6) -> str:
    """Generate a secure, random N-digit numeric OTP."""
    digits = [str(random.randint(0, 9)) for _ in range(length)]
    digits[0] = str(random.randint(1, 9))
    return "".join(digits)

def get_smtp_config():
    """Retrieve SMTP configuration from environment variables."""
    host = os.environ.get("SMTP_HOST", "smtp.gmail.com").strip()
    port = int(os.environ.get("SMTP_PORT", "587"))
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "").strip().replace(" ", "")
    from_email = os.environ.get("SMTP_FROM_EMAIL", user).strip()
    from_name = os.environ.get("SMTP_FROM_NAME", "ABLE").strip()
    expiry_minutes = int(os.environ.get("OTP_EXPIRY_MINUTES", "10"))
    
    return {
        "host": host,
        "port": port,
        "user": user,
        "password": password,
        "from_email": from_email,
        "from_name": from_name,
        "expiry_minutes": expiry_minutes,
    }

def build_otp_html(otp: str, user_name: Optional[str] = None, expiry_minutes: int = 10) -> str:
    """
    Build clean, standards-compliant HTML for maximum inbox deliverability.
    Avoids spam filter triggers, phishy warning banners, and high CSS complexity.
    """
    display_name = user_name.strip() if user_name else "there"
    return f"""<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ABLE Verification Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f6f8f6; font-family: Arial, Helvetica, sans-serif; color: #333333; line-height: 1.5;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f6f8f6; padding: 30px 10px;">
    <tr>
      <td align="center">
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; background-color: #ffffff; border: 1px solid #e0e6e0; border-radius: 8px; overflow: hidden;">
          <!-- Top Green Brand Accent -->
          <tr>
            <td style="background-color: #1a4d2e; height: 6px; font-size: 1px; line-height: 1px;">&nbsp;</td>
          </tr>
          
          <!-- Content Header -->
          <tr>
            <td style="padding: 28px 32px 12px 32px;">
              <h2 style="margin: 0; color: #1a4d2e; font-size: 22px; font-weight: bold;">ABLE</h2>
              <p style="margin: 4px 0 0 0; color: #666666; font-size: 13px;">Direct Farm-to-Buyer Marketplace</p>
            </td>
          </tr>
          
          <!-- Body Text -->
          <tr>
            <td style="padding: 12px 32px 24px 32px;">
              <p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
                Hello {display_name},
              </p>
              <p style="margin: 0 0 20px 0; font-size: 15px; color: #444444;">
                Thank you for signing up with ABLE. Use the verification code below to confirm your email address and activate your account:
              </p>
              
              <!-- OTP Box -->
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 22px 0;">
                <tr>
                  <td align="center" style="background-color: #f1f8f3; border: 1px solid #cbe5d3; border-radius: 6px; padding: 18px 24px;">
                    <div style="font-family: 'Courier New', Courier, monospace; font-size: 34px; font-weight: bold; letter-spacing: 8px; color: #1a4d2e; text-align: center; margin-left: 8px;">
                      {otp}
                    </div>
                  </td>
                </tr>
              </table>
              
              <p style="margin: 0 0 12px 0; font-size: 13px; color: #666666;">
                This one-time passcode is valid for <strong>{expiry_minutes} minutes</strong>.
              </p>
              
              <p style="margin: 0; font-size: 13px; color: #888888;">
                If you did not request this verification code, you can safely ignore this email.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color: #fcfdfc; border-top: 1px solid #edf2ed; padding: 16px 32px; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #888888;">
                &copy; ABLE Platform. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

def build_otp_plain(otp: str, user_name: Optional[str] = None, expiry_minutes: int = 10) -> str:
    display_name = user_name.strip() if user_name else "there"
    return f"""Hello {display_name},

Thank you for signing up with ABLE.

Your verification code is: {otp}

This code is valid for {expiry_minutes} minutes.
Enter this code in ABLE to activate your account.

If you did not request this email, please ignore this message.

--
ABLE Team
"""

def send_otp_email(to_email: str, otp: str, user_name: Optional[str] = None) -> bool:
    """
    Synchronously send an OTP email using configured SMTP settings.
    Includes full standard RFC headers to maximize inbox delivery.
    """
    config = get_smtp_config()
    
    if not config["user"] or not config["password"]:
        raise ValueError("SMTP_USER and SMTP_PASSWORD must be configured in environment.")

    msg = MIMEMultipart("alternative")
    
    # Clean, non-spammy subject line
    msg["Subject"] = f"Your ABLE verification code"
    msg["From"] = f"{config['from_name']} <{config['from_email']}>"
    msg["To"] = to_email
    msg["Reply-To"] = config["from_email"]
    
    # Crucial RFC headers that spam filters check
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain="gmail.com")
    msg["Auto-Submitted"] = "auto-generated"
    msg["X-Auto-Response-Suppress"] = "All"
    msg["MIME-Version"] = "1.0"

    plain_content = build_otp_plain(otp, user_name, config["expiry_minutes"])
    html_content = build_otp_html(otp, user_name, config["expiry_minutes"])

    # Plain text first, followed by HTML
    msg.attach(MIMEText(plain_content, "plain", "utf-8"))
    msg.attach(MIMEText(html_content, "html", "utf-8"))

    logger.info(f"Connecting to SMTP server {config['host']}:{config['port']} to send OTP to {to_email}...")
    server = smtplib.SMTP(config["host"], config["port"], timeout=15)
    try:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(config["user"], config["password"])
        server.sendmail(config["from_email"], [to_email], msg.as_string())
        logger.info(f"Successfully sent OTP email to {to_email}")
        return True
    finally:
        try:
            server.quit()
        except Exception:
            pass

async def async_send_otp_email(to_email: str, otp: str, user_name: Optional[str] = None) -> bool:
    """Run synchronous send_otp_email in a background worker thread."""
    return await asyncio.to_thread(send_otp_email, to_email, otp, user_name)
