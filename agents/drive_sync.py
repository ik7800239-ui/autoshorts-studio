"""Optional Google Drive REST API v3 sync helper (jobs/, ready/, uploaded/)."""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any


def is_configured() -> bool:
    return bool(
        os.environ.get("GDRIVE_FOLDER_ID")
        and os.environ.get("GOOGLE_CLIENT_ID")
        and os.environ.get("GOOGLE_CLIENT_SECRET")
        and os.environ.get("GOOGLE_REFRESH_TOKEN")
    )


def _get_service():
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    creds = Credentials(
        token=None,
        refresh_token=os.environ["GOOGLE_REFRESH_TOKEN"],
        token_uri="https://oauth2.googleapis.com/token",
        client_id=os.environ["GOOGLE_CLIENT_ID"],
        client_secret=os.environ["GOOGLE_CLIENT_SECRET"],
        scopes=["https://www.googleapis.com/auth/drive.file"],
    )
    creds.refresh(Request())
    return build("drive", "v3", credentials=creds, cache_discovery=False)


def _ensure_subfolder(service, parent_id: str, name: str) -> str:
    q = (
        f"name = '{name}' and '{parent_id}' in parents "
        "and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
    )
    res = service.files().list(q=q, fields="files(id,name)", pageSize=1).execute()
    files = res.get("files", [])
    if files:
        return files[0]["id"]
    meta = {"name": name, "mimeType": "application/vnd.google-apps.folder", "parents": [parent_id]}
    return service.files().create(body=meta, fields="id").execute()["id"]


def upload_file(local_path: Path, subfolder: str, mime_type: str | None = None) -> dict[str, Any]:
    """Upload a file into Google Drive <root>/<subfolder>/ if configured."""
    if not is_configured():
        return {"ok": False, "skipped": True, "reason": "Google Drive secrets not configured"}
    from googleapiclient.http import MediaFileUpload

    svc = _get_service()
    root_id = os.environ["GDRIVE_FOLDER_ID"].strip()
    folder_id = _ensure_subfolder(svc, root_id, subfolder)
    media = MediaFileUpload(str(local_path), mimetype=mime_type, resumable=True)
    meta = {"name": local_path.name, "parents": [folder_id]}
    created = svc.files().create(body=meta, media_body=media, fields="id,name,webViewLink").execute()
    return {"ok": True, "id": created["id"], "name": created["name"], "url": created.get("webViewLink", "")}


def move_file(file_id: str, target_subfolder: str) -> dict[str, Any]:
    if not is_configured():
        return {"ok": False, "skipped": True}
    svc = _get_service()
    root_id = os.environ["GDRIVE_FOLDER_ID"].strip()
    target_id = _ensure_subfolder(svc, root_id, target_subfolder)
    cur = svc.files().get(fileId=file_id, fields="parents").execute()
    prev = ",".join(cur.get("parents", []))
    updated = svc.files().update(
        fileId=file_id,
        addParents=target_id,
        removeParents=prev,
        fields="id,parents,webViewLink",
    ).execute()
    return {"ok": True, "id": updated["id"], "url": updated.get("webViewLink", "")}


def save_json_to_drive(data: dict[str, Any], filename: str, subfolder: str, tmp_dir: Path) -> dict[str, Any]:
    tmp_dir.mkdir(parents=True, exist_ok=True)
    p = tmp_dir / filename
    p.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    return upload_file(p, subfolder, mime_type="application/json")
