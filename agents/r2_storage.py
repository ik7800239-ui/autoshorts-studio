"""Optional Cloudflare R2 upload helper (fast inline video streaming for chat box, 10GB free)."""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any


def is_configured() -> bool:
    return bool(
        os.environ.get("R2_ACCOUNT_ID")
        and os.environ.get("R2_ACCESS_KEY_ID")
        and os.environ.get("R2_SECRET_ACCESS_KEY")
        and os.environ.get("R2_BUCKET")
        and os.environ.get("R2_PUBLIC_BASE_URL")
    )


def upload_to_r2(local_path: Path, key: str, content_type: str = "video/mp4") -> dict[str, Any]:
    if not is_configured():
        return {"ok": False, "skipped": True, "reason": "R2 env vars not configured."}
    try:
        import boto3
    except ImportError:
        return {"ok": False, "skipped": True, "reason": "boto3 not installed."}

    account = os.environ["R2_ACCOUNT_ID"].strip()
    bucket = os.environ["R2_BUCKET"].strip()
    pub_base = os.environ["R2_PUBLIC_BASE_URL"].strip().rstrip("/")
    s3 = boto3.client(
        "s3",
        endpoint_url=f"https://{account}.r2.cloudflarestorage.com",
        aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"].strip(),
        aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"].strip(),
        region_name="auto",
    )
    s3.upload_file(str(local_path), bucket, key, ExtraArgs={"ContentType": content_type})
    return {"ok": True, "key": key, "url": f"{pub_base}/{key}"}
