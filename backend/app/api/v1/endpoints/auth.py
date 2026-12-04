import html

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from app.api.v1.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    MessageResponse,
    ResendVerificationRequest,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
    VerifyEmailCodeRequest,
)
from app.services.auth_service import (
    login_user,
    register_user,
    resend_verification_email,
    verify_email_code,
    verify_email_token,
)

router = APIRouter()


@router.post("/register", response_model=UserResponse, status_code=201)
def register(payload: UserRegister, request: Request, db: Session = Depends(get_db)):
    return register_user(db, payload, request_base_url=str(request.base_url))


@router.get("/verify-email", response_class=HTMLResponse)
def verify_email(token: str = Query(...), db: Session = Depends(get_db)):
    try:
        user = verify_email_token(db, token)
        safe_name = html.escape(user.full_name)
        return HTMLResponse(
            status_code=200,
            content=f"""<!doctype html>
<html>
  <head><meta name="viewport" content="width=device-width,initial-scale=1"/><title>AharaLoop Activation</title></head>
  <body style="margin:0;padding:32px;background:#FAF8F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1C241E;">
    <div style="max-width:460px;margin:40px auto;background:#FFFFFF;border:1px solid #E6E2D8;border-radius:18px;padding:28px;text-align:center;">
      <div style="width:56px;height:56px;line-height:56px;margin:0 auto 14px;border-radius:999px;background:#E8F5EC;color:#16834A;font-size:28px;font-weight:800;">&#10003;</div>
      <h2 style="margin:0 0 10px;color:#0E4728;">Account Activated</h2>
      <p style="margin:0;font-size:15px;line-height:1.5;color:#47544A;">
        Welcome, <strong>{safe_name}</strong>! Your email is verified and your AharaLoop account is now active. Return to the AharaLoop app and sign in.
      </p>
    </div>
  </body>
</html>""",
        )
    except HTTPException as exc:
        safe_detail = html.escape(str(exc.detail))
        return HTMLResponse(
            status_code=exc.status_code,
            content=f"""<!doctype html>
<html>
  <head><meta name="viewport" content="width=device-width,initial-scale=1"/><title>AharaLoop Activation</title></head>
  <body style="margin:0;padding:32px;background:#FAF8F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1C241E;">
    <div style="max-width:460px;margin:40px auto;background:#FFFFFF;border:1px solid #E6E2D8;border-radius:18px;padding:28px;text-align:center;">
      <h2 style="margin:0 0 10px;color:#D64545;">Activation Failed</h2>
      <p style="margin:0;font-size:15px;line-height:1.5;color:#47544A;">{safe_detail}</p>
    </div>
  </body>
</html>""",
        )


@router.post("/verify-code", response_model=TokenResponse)
def verify_code(payload: VerifyEmailCodeRequest, db: Session = Depends(get_db)):
    return verify_email_code(db, email=str(payload.email), code=payload.code)


@router.post("/resend-verification", response_model=MessageResponse)
def resend_verification(
    payload: ResendVerificationRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    return resend_verification_email(
        db,
        email=str(payload.email),
        request_base_url=str(request.base_url),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    return login_user(db, payload)


@router.get("/me", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    return current_user
