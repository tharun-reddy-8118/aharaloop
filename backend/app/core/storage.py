import hashlib
import logging
import os
import time
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
import httpx

from app.core.config import settings

logger = logging.getLogger("aharaloop.storage")

UPLOAD_ROOT = Path("/tmp/uploads") if os.environ.get("VERCEL") else Path("uploads")
FOOD_IMAGES_DIR = UPLOAD_ROOT / "food_images"

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
CLOUDINARY_FOLDER = "aharaloop/food_images"
CLOUDINARY_KEY_PREFIX = "cloudinary:"


def ensure_upload_dirs() -> None:
    FOOD_IMAGES_DIR.mkdir(parents=True, exist_ok=True)


def _cloudinary_signature(params: dict[str, str], api_secret: str) -> str:
    serialized = "&".join(f"{k}={params[k]}" for k in sorted(params.keys()))
    return hashlib.sha1(f"{serialized}{api_secret}".encode("utf-8")).hexdigest()


async def _upload_to_cloudinary(
    data: bytes,
    filename: str,
    content_type: str,
) -> tuple[str, str]:
    cloud_name = settings.CLOUDINARY_CLOUD_NAME
    endpoint = f"https://api.cloudinary.com/v1_1/{cloud_name}/image/upload"
    form_data: dict[str, str] = {"folder": CLOUDINARY_FOLDER}

    if settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET:
        timestamp = str(int(time.time()))
        sign_params = {
            "folder": CLOUDINARY_FOLDER,
            "timestamp": timestamp,
        }
        form_data["timestamp"] = timestamp
        form_data["api_key"] = settings.CLOUDINARY_API_KEY
        form_data["signature"] = _cloudinary_signature(
            sign_params,
            settings.CLOUDINARY_API_SECRET,
        )
    elif settings.CLOUDINARY_UPLOAD_PRESET:
        form_data["upload_preset"] = settings.CLOUDINARY_UPLOAD_PRESET
    else:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary credentials are incomplete.",
        )

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                endpoint,
                data=form_data,
                files={"file": (filename, data, content_type)},
            )
    except httpx.HTTPError as exc:
        logger.exception("Cloudinary upload network failure: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Image upload service temporarily unavailable.",
        ) from exc

    if resp.status_code >= 400:
        logger.error("Cloudinary upload rejected (%s): %s", resp.status_code, resp.text)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to store uploaded food image.",
        )

    payload = resp.json()
    secure_url = payload.get("secure_url")
    public_id = payload.get("public_id")
    if not secure_url or not public_id:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unexpected response from image storage.",
        )
    return str(secure_url), f"{CLOUDINARY_KEY_PREFIX}{public_id}"


async def save_food_image(file: UploadFile) -> tuple[str, str]:
    """Validate and save an uploaded food image. Returns (public_url, storage_key)."""
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported image format. Allowed: JPEG, PNG, WebP.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(data) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image exceeds maximum allowed size of 5 MB.",
        )

    ext = ALLOWED_IMAGE_TYPES[content_type]
    filename = f"{uuid.uuid4().hex}{ext}"

    if settings.cloudinary_configured:
        return await _upload_to_cloudinary(data, filename, content_type)

    ensure_upload_dirs()
    storage_key = f"food_images/{filename}"
    target_path = UPLOAD_ROOT / storage_key
    target_path.write_bytes(data)
    return f"/uploads/{storage_key}", storage_key


def delete_stored_file(storage_key: str | None) -> None:
    if not storage_key:
        return

    if storage_key.startswith(CLOUDINARY_KEY_PREFIX):
        if (
            settings.CLOUDINARY_CLOUD_NAME
            and settings.CLOUDINARY_API_KEY
            and settings.CLOUDINARY_API_SECRET
        ):
            public_id = storage_key[len(CLOUDINARY_KEY_PREFIX) :]
            timestamp = str(int(time.time()))
            signature = _cloudinary_signature(
                {"public_id": public_id, "timestamp": timestamp},
                settings.CLOUDINARY_API_SECRET,
            )
            endpoint = f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/image/destroy"
            try:
                httpx.post(
                    endpoint,
                    data={
                        "public_id": public_id,
                        "timestamp": timestamp,
                        "api_key": settings.CLOUDINARY_API_KEY,
                        "signature": signature,
                    },
                    timeout=10.0,
                )
            except httpx.HTTPError as exc:
                logger.warning("Failed to delete Cloudinary image %s: %s", public_id, exc)
        return

    # Prevent path traversal by resolving within UPLOAD_ROOT
    candidate = (UPLOAD_ROOT / storage_key).resolve()
    root_resolved = UPLOAD_ROOT.resolve()
    if root_resolved in candidate.parents and candidate.is_file():
        candidate.unlink(missing_ok=True)
