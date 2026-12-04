import os
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

UPLOAD_ROOT = Path("/tmp/uploads") if os.environ.get("VERCEL") else Path("uploads")
FOOD_IMAGES_DIR = UPLOAD_ROOT / "food_images"

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


def ensure_upload_dirs() -> None:
    FOOD_IMAGES_DIR.mkdir(parents=True, exist_ok=True)


async def save_food_image(file: UploadFile) -> tuple[str, str]:
    """Validate and save an uploaded food image. Returns (public_url, storage_key)."""
    ensure_upload_dirs()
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
    storage_key = f"food_images/{filename}"
    target_path = UPLOAD_ROOT / storage_key
    target_path.write_bytes(data)

    return f"/uploads/{storage_key}", storage_key


def delete_stored_file(storage_key: str | None) -> None:
    if not storage_key:
        return
    # Prevent path traversal by resolving within UPLOAD_ROOT
    candidate = (UPLOAD_ROOT / storage_key).resolve()
    root_resolved = UPLOAD_ROOT.resolve()
    if root_resolved in candidate.parents and candidate.is_file():
        candidate.unlink(missing_ok=True)

