import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException, UploadFile
from starlette.datastructures import Headers

from app.file_storage import MAX_UPLOAD_BYTES, save_image
from app.config import settings


class FileStorageTests(unittest.IsolatedAsyncioTestCase):
    async def test_accepts_matching_png_and_uses_generated_name(self):
        with tempfile.TemporaryDirectory() as root, patch.object(settings, "UPLOADS_PATH", Path(root)):
            upload = UploadFile(filename="../../campus image.PNG", file=BytesIO(b"\x89PNG\r\n\x1a\nimage"), headers=Headers({"content-type": "image/png"}))
            relative, mime, size = await save_image(upload, "test")
            self.assertEqual(mime, "image/png")
            self.assertEqual(size, 13)
            self.assertTrue(relative.startswith("test/"))
            self.assertTrue(relative.endswith(".png"))
            self.assertNotIn("campus", relative)
            self.assertTrue((Path(root) / relative).is_file())

    async def test_rejects_mime_and_extension_mismatch(self):
        cases = [
            ("image.jpg", "image/jpeg"),
            ("image.png", "image/jpeg"),
            ("image.jpg", "image/png"),
        ]
        for filename, content_type in cases:
            upload = UploadFile(filename=filename, file=BytesIO(b"\x89PNG\r\n\x1a\nimage"), headers=Headers({"content-type": content_type}))
            with self.subTest(filename=filename, content_type=content_type), self.assertRaises(HTTPException) as raised:
                await save_image(upload, "test")
            self.assertEqual(raised.exception.status_code, 415)

    async def test_size_and_empty_boundaries(self):
        valid_prefix = b"\xff\xd8\xff"
        exact = UploadFile(filename="exact.jpg", file=BytesIO(valid_prefix + b"x" * (MAX_UPLOAD_BYTES - len(valid_prefix))), headers=Headers({"content-type": "image/jpeg"}))
        with tempfile.TemporaryDirectory() as root, patch.object(settings, "UPLOADS_PATH", Path(root)):
            _, _, size = await save_image(exact, "test")
            self.assertEqual(size, MAX_UPLOAD_BYTES)
        too_large = UploadFile(filename="large.jpg", file=BytesIO(valid_prefix + b"x" * (MAX_UPLOAD_BYTES - len(valid_prefix) + 1)), headers=Headers({"content-type": "image/jpeg"}))
        with self.assertRaises(HTTPException) as raised:
            await save_image(too_large, "test")
        self.assertEqual(raised.exception.status_code, 413)
        empty = UploadFile(filename="empty.jpg", file=BytesIO(b""), headers=Headers({"content-type": "image/jpeg"}))
        with self.assertRaises(HTTPException) as raised:
            await save_image(empty, "test")
        self.assertEqual(raised.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
