from email.message import EmailMessage
import html
import logging
import smtplib
import ssl

from fastapi import HTTPException, status

from app.core.config import settings

logger = logging.getLogger("aharaloop.email")


def build_activation_message(
    to_email: str,
    full_name: str,
    verification_code: str,
    activation_link: str,
) -> EmailMessage:
    """Create a multipart plain/HTML activation email with link and 6-digit code."""
    msg = EmailMessage()
    msg["Subject"] = f"{verification_code} is your {settings.APP_NAME} activation code"
    msg["From"] = f"{settings.APP_NAME} <{settings.SMTP_EMAIL}>"
    msg["To"] = to_email

    expires = settings.EMAIL_ACTIVATION_EXPIRE_MINUTES
    plain = (
        f"Hi {full_name},\n\n"
        f"Welcome to {settings.APP_NAME}! Please activate your account before signing in.\n\n"
        f"Your 6-digit activation code: {verification_code}\n\n"
        f"Or click this activation link:\n{activation_link}\n\n"
        f"This link and code expire in {expires} minutes.\n"
    )

    safe_name = html.escape(full_name)
    safe_code = html.escape(verification_code)
    safe_link = html.escape(activation_link, quote=True)

    html_body = f"""\
<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#FAF8F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1C241E;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E2D8;border-radius:16px;padding:28px;">
      <h2 style="margin:0 0 12px;color:#0E4728;">Activate your {html.escape(settings.APP_NAME)} account</h2>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.5;color:#47544A;">
        Hi {safe_name}, verify your email address to activate your account and start sharing or rescuing surplus food.
      </p>
      <div style="margin:18px 0;padding:16px;background:#E8F5EC;border-radius:12px;text-align:center;">
        <div style="font-size:12px;color:#0E4728;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">
          Activation Code
        </div>
        <div style="font-size:30px;font-weight:800;letter-spacing:6px;color:#16834A;">
          {safe_code}
        </div>
      </div>
      <div style="text-align:center;margin:24px 0;">
        <a href="{safe_link}"
           style="display:inline-block;background:#16834A;color:#FFFFFF;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:10px;font-size:15px;">
          Activate Account via Link
        </a>
      </div>
      <p style="margin:0;font-size:12px;color:#69746B;line-height:1.5;">
        Expires in {expires} minutes. If the button does not work, copy this link:<br/>
        <span style="word-break:break-all;color:#16834A;">{safe_link}</span>
      </p>
    </div>
  </body>
</html>
"""
    msg.set_content(plain)
    msg.add_alternative(html_body, subtype="html")
    return msg


def send_activation_email(
    to_email: str,
    full_name: str,
    verification_code: str,
    activation_link: str,
) -> bool:
    """Send account activation email via configured SMTP server (e.g. Gmail App Password)."""
    if not settings.smtp_configured:
        if settings.APP_ENV.lower() == "production":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Email activation service is not configured yet.",
            )
        logger.info(
            "SMTP not configured (dev mode). Activation for %s: code=%s link=%s",
            to_email,
            verification_code,
            activation_link,
        )
        return False

    message = build_activation_message(
        to_email=to_email,
        full_name=full_name,
        verification_code=verification_code,
        activation_link=activation_link,
    )
    context = ssl.create_default_context()

    try:
        if settings.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(
                settings.SMTP_HOST,
                settings.SMTP_PORT,
                timeout=15,
                context=context,
            ) as server:
                server.login(settings.SMTP_EMAIL or "", settings.SMTP_APP_PASSWORD or "")
                server.send_message(message)
        else:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
                server.ehlo()
                server.starttls(context=context)
                server.ehlo()
                server.login(settings.SMTP_EMAIL or "", settings.SMTP_APP_PASSWORD or "")
                server.send_message(message)
        return True
    except Exception as exc:
        logger.exception("Failed to send activation email to %s: %s", to_email, exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to send activation email. Check email address or SMTP settings.",
        ) from exc

