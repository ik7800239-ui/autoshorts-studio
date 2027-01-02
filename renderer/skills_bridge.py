"""Multi-Repo Bridge to All Integrated Video Skill Libraries (MIT / Apache-2.0).

Supports:
  - artemnovitckii/claude-animation-skills (16 animation builds)
  - charlie947/motion-graphics-skills      (Promo / Launch packs)
  - Vincentwei1021/video-shotcraft         (124 shot recipe cards / 150 motion shots)
  - lemomo-ai/lemo-opuscar                 (99 film & 3D diorama styles)
  - Viprasol-Tech/claude-video-editing-skills (95 genre + Hindi-ready style skins)
  - deenukhan/animation-styles             (39 code-drawn 2D/3D Remotion styles)
  - Safiullah-Rahu/claude-video-skills     (61 explainers, 3D dioramas & reels)
  - zhuyansen/awesome-claude-video-skills  (803+ curated directory)
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

VENDOR_ROOT = Path(__file__).resolve().parent.parent / "vendor"

SKILL_REPO_SPECS: dict[str, tuple[str, str]] = {
    "claude-animation-skills": ("CLAUDE_ANIM_SKILLS_DIR", "claude-animation-skills"),
    "motion-graphics-skills": ("MOTION_GFX_SKILLS_DIR", "motion-graphics-skills"),
    "video-shotcraft": ("SHOTCRAFT_SKILLS_DIR", "video-shotcraft"),
    "lemo-opuscar": ("LEMO_OPUSCAR_DIR", "lemo-opuscar"),
    "claude-video-editing-skills": ("VIPRASOL_SKILLS_DIR", "claude-video-editing-skills"),
    "animation-styles": ("ANIM_STYLES_DIR", "animation-styles"),
    "claude-video-skills": ("SAFIULLAH_SKILLS_DIR", "claude-video-skills"),
    "awesome-claude-video-skills": ("AWESOME_VIDEO_SKILLS_DIR", "awesome-claude-video-skills"),
}


def resolve_repo_root(repo_key: str) -> Path | None:
    env_var, folder = SKILL_REPO_SPECS.get(repo_key, ("", repo_key))
    candidates: list[Path] = []
    if env_var:
        val = os.environ.get(env_var, "").strip()
        if val:
            candidates.append(Path(val))
    candidates.extend([
        Path.home() / folder,
        VENDOR_ROOT / folder,
    ])
    for p in candidates:
        if p and p.is_dir():
            return p
    return None


def detected_skill_packs() -> list[str]:
    """Return all integrated external video skill repositories currently present on disk."""
    found: list[str] = []
    for key in SKILL_REPO_SPECS:
        root = resolve_repo_root(key)
        if root is not None:
            found.append(key)
    return found


def skills_root() -> Path | None:
    p = resolve_repo_root("claude-animation-skills")
    if p and (p / "kit" / "anim.py").is_file() and (p / "skills").is_dir():
        return p
    return None


def get_style_guidance(design_preset: str) -> str:
    """Extract concise style/shot/rhythm guidance from cloned skill packs for a preset slug."""
    slug = str(design_preset or "").strip().lower()
    if not slug:
        return ""

    # 1. Check lemomo-ai/lemo-opuscar (styles/<slug>/style.json + STYLE.md)
    lemo = resolve_repo_root("lemo-opuscar")
    if lemo:
        st_dir = lemo / "styles" / slug
        if st_dir.is_dir():
            bits: list[str] = []
            sj = st_dir / "style.json"
            if sj.is_file():
                try:
                    d = json.loads(sj.read_text(encoding="utf-8", errors="ignore"))
                    bits.append(f"Lemo-Opuscar '{d.get('en', slug)}' ({d.get('category_en', '')}): {d.get('line', '')}")
                except Exception:
                    pass
            sm = st_dir / "STYLE.md"
            if sm.is_file():
                bits.append(sm.read_text(encoding="utf-8", errors="ignore")[:500].replace("\n", " "))
            if bits:
                return " | ".join(bits)[:650]

    # 2. Check Safiullah-Rahu/claude-video-skills (skills/<slug>/SKILL.md)
    saf = resolve_repo_root("claude-video-skills")
    if saf:
        sk_md = saf / "skills" / slug / "SKILL.md"
        if sk_md.is_file():
            return f"Claude-Video-Skills '{slug}': " + sk_md.read_text(encoding="utf-8", errors="ignore")[:600].replace("\n", " ")

    # 3. Check Vincentwei1021/video-shotcraft (references/shots/**/<slug>.md)
    shot = resolve_repo_root("video-shotcraft")
    if shot:
        shots_dir = shot / "references" / "shots"
        if shots_dir.is_dir():
            clean_slug = slug.removeprefix("sc-").removeprefix("3d-")
            for cand in shots_dir.rglob(f"{clean_slug}.md"):
                return f"Video-ShotCraft card '{clean_slug}': " + cand.read_text(encoding="utf-8", errors="ignore")[:600].replace("\n", " ")

    # 4. Check Viprasol-Tech/claude-video-editing-skills
    vip = resolve_repo_root("claude-video-editing-skills")
    if vip:
        for cand in (vip / "plugins").rglob(f"*{slug.removeprefix('vip-')}*"):
            if cand.is_file() and cand.suffix.lower() in (".md", ".json"):
                return f"Viprasol Video Studio '{slug}': " + cand.read_text(encoding="utf-8", errors="ignore")[:550].replace("\n", " ")

    # 5. Check motion-graphics-skills / claude-animation-skills
    for key in ("motion-graphics-skills", "claude-animation-skills"):
        root = resolve_repo_root(key)
        if root:
            cand = root / "skills" / slug / "SKILL.md"
            if cand.is_file():
                return f"{key} '{slug}': " + cand.read_text(encoding="utf-8", errors="ignore")[:550].replace("\n", " ")

    return ""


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
