"""Optional bridge to artemnovitckii/claude-animation-skills (MIT).

When the repo is cloned (e.g. inside GitHub Actions runner at CLAUDE_ANIM_SKILLS_DIR),
we can render native /graph, /minimalistic-graphics, /breakdown, /vox, /anthropic clips.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any


def skills_root() -> Path | None:
    env_dir = os.environ.get("CLAUDE_ANIM_SKILLS_DIR", "").strip()
    candidates = [Path(env_dir)] if env_dir else []
    candidates += [
        Path.home() / "claude-animation-skills",
        Path(__file__).resolve().parent.parent / "vendor" / "claude-animation-skills",
    ]
    for p in candidates:
        if p and (p / "kit" / "anim.py").is_file() and (p / "skills").is_dir():
            return p
    return None


def render_skill_clip(skill_name: str, spec: dict[str, Any], out_mp4: Path, timeout: int = 180) -> bool:
    """Render a single 1080x1920 MP4 clip using claude-animation-skills if installed."""
    root = skills_root()
    if not root:
        return False
    builder = root / "skills" / skill_name / "build.py"
    if not builder.is_file():
        return False

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    spec_file = out_mp4.with_suffix(".spec.json")
    payload = dict(spec)
    payload["out"] = str(out_mp4)
    spec_file.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    try:
        res = subprocess.run(
            [sys.executable, str(builder), str(spec_file)],
            cwd=str(root),
            timeout=timeout,
            capture_output=True,
            text=True,
        )
        return res.returncode == 0 and out_mp4.is_file() and out_mp4.stat().st_size > 10240
    except Exception:
        return False
