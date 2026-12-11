from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile

from .config import settings

MAX_UPLOAD_BYTES = 5 * 1024 * 1024


async def save_image(upload: UploadFile, subdirectory: str) -> tuple[str, str, int]:
    data = await upload.read(MAX_UPLOAD_BYTES + 1)
    if not data:
        raise HTTPException(400, "Uploaded image is empty")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Image exceeds 5 MiB")
    if data.startswith(b"\xff\xd8\xff"):
        extension, mime = ".jpg", "image/jpeg"
    elif data.startswith(b"\x89PNG\r\n\x1a\n"):
        extension, mime = ".png", "image/png"
    else:
        raise HTTPException(415, "Only JPEG and PNG images are accepted")
    filename_extension = Path(upload.filename or "").suffix.lower()
    if filename_extension not in ({".jpg", ".jpeg"} if mime == "image/jpeg" else {".png"}):
        raise HTTPException(415, "Image filename extension does not match its content")
    if upload.content_type and upload.content_type.lower() != mime:
        raise HTTPException(415, "Image content type does not match its content")
    name = f"{uuid4()}{extension}"
    root = settings.UPLOADS_PATH.resolve()
    destination = (root / subdirectory / name).resolve()
    if not destination.is_relative_to(root):
        raise HTTPException(400, "Invalid upload path")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(data)
    return str(destination.relative_to(root)).replace("\\", "/"), mime, len(data)


def delete_image(relative_path: str) -> None:
    root = settings.UPLOADS_PATH.resolve()
    path = (root / relative_path).resolve()
    if path.is_relative_to(root):
        path.unlink(missing_ok=True)
