#!/usr/bin/env python3
"""Studio Three.js WebGL 3D Scene Renderer (Headless Chromium + Three.js r128 PBR).

Renders real WebGL Three.js 3D scenes with PBR materials, directional/rim
lighting, exponential depth fog, emissive particles, and smooth camera tracks,
then overlays crisp 1080x1920 typography, captions, and voice-reactive mascot.
Raises WebGLUnavailableError cleanly if Playwright/Chromium/Three.js is absent so
universal_engine.py can seamlessly fall back to the pure-NumPy engine_3d.
"""
from __future__ import annotations

import base64
import io
import json
import math
import os
import shutil
import subprocess
import urllib.request
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw

from renderer import engine_3d, render_short

W, H, FPS = 1080, 1920, 30
WEBGL_W, WEBGL_H = 648, 1152  # Exact 9:16 aspect ratio rendered fast in WebGL, upscaled under 1080p vector HUD
SAFE_SIDE = 96

THREE_CDN_URLS = [
    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
    "https://unpkg.com/three@0.128.0/build/three.min.js",
]


class WebGLUnavailableError(RuntimeError):
    """Raised when Headless Chromium WebGL or Three.js cannot run on this host."""


def _ensure_three_js() -> str:
    root = Path(__file__).resolve().parent.parent
    local = root / "vendor" / "three.min.js"
    if local.is_file() and local.stat().st_size > 100_000:
        return local.read_text(encoding="utf-8", errors="ignore")
    for url in THREE_CDN_URLS:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "AutoShortsStudio/3.0"})
            data = urllib.request.urlopen(req, timeout=20).read()
            if len(data) > 100_000 and b"THREE" in data[:2048]:
                local.parent.mkdir(parents=True, exist_ok=True)
                local.write_bytes(data)
                return data.decode("utf-8", errors="ignore")
        except Exception:
            continue
    raise WebGLUnavailableError("three.min.js could not be loaded locally or from CDN.")


def _find_chromium_executable() -> str | None:
    for name in ("google-chrome", "chromium", "chromium-browser", "chrome"):
        hit = shutil.which(name)
        if hit:
            return hit
    for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"):
        if Path(p).is_file():
            return p
    return None


def _build_webgl_html(three_js_src: str, style_3d: str, mood: str) -> str:
    pal = engine_3d.MOOD_PALETTES_3D.get(mood, engine_3d.MOOD_PALETTES_3D["cinematic_dark"])
    cfg = json.dumps({
        "style": style_3d,
        "skyTop": "#%02x%02x%02x" % pal["sky_top"],
        "skyBot": "#%02x%02x%02x" % pal["sky_bot"],
        "accent": "#%02x%02x%02x" % pal["accent"],
        "accent2": "#%02x%02x%02x" % pal["accent2"],
        "base": "#%02x%02x%02x" % pal["base"],
        "w": WEBGL_W,
        "h": WEBGL_H,
    })
    return f"""<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body {{ margin: 0; padding: 0; width: {WEBGL_W}px; height: {WEBGL_H}px; overflow: hidden; background: #070b18; }}
  canvas {{ display: block; width: {WEBGL_W}px; height: {WEBGL_H}px; }}
</style>
</head>
<body>
<canvas id="c" width="{WEBGL_W}" height="{WEBGL_H}"></canvas>
<script>{three_js_src}</script>
<script>
const CFG = {cfg};
const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({{ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false }});
renderer.setSize(CFG.w, CFG.h, false);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;

const scene = new THREE.Scene();
scene.background = new THREE.Color(CFG.skyTop);
scene.fog = new THREE.FogExp2(CFG.skyBot, 0.055);

const camera = new THREE.PerspectiveCamera(44, CFG.w / CFG.h, 0.1, 120);
camera.position.set(0, 2.2, 8.2);

// Studio 3-point PBR lighting
const hemi = new THREE.HemisphereLight(CFG.accent, CFG.skyBot, 0.85);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
keyLight.position.set(6, 10, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 1024;
keyLight.shadow.mapSize.height = 1024;
scene.add(keyLight);

const rimLight = new THREE.PointLight(CFG.accent, 3.2, 24);
rimLight.position.set(-5, 3, -4);
scene.add(rimLight);

const fillLight = new THREE.PointLight(CFG.accent2, 2.4, 22);
fillLight.position.set(5, -2, 3);
scene.add(fillLight);

// Ground perspective studio grid + reflection disc
const grid = new THREE.GridHelper(36, 36, CFG.accent, CFG.skyBot);
grid.position.y = -2.2;
grid.material.opacity = 0.42;
grid.material.transparent = true;
scene.add(grid);

const hero = new THREE.Group();
scene.add(hero);

const accMat = new THREE.MeshStandardMaterial({{ color: CFG.accent, metalness: 0.72, roughness: 0.22, emissive: CFG.accent, emissiveIntensity: 0.22 }});
const acc2Mat = new THREE.MeshStandardMaterial({{ color: CFG.accent2, metalness: 0.65, roughness: 0.28, emissive: CFG.accent2, emissiveIntensity: 0.25 }});
const baseMat = new THREE.MeshStandardMaterial({{ color: CFG.base, metalness: 0.35, roughness: 0.45 }});
const glassMat = new THREE.MeshPhysicalMaterial({{ color: CFG.accent, metalness: 0.1, roughness: 0.08, transmission: 0.65, transparent: true, opacity: 0.82 }});
const wireMat = new THREE.MeshBasicMaterial({{ color: CFG.accent, wireframe: true, transparent: true, opacity: 0.55 }});

const animatedParts = [];

if (CFG.style === "hologram_hud" || CFG.style === "lidar_survey") {{
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 2), wireMat);
  const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glassMat);
  hero.add(core, inner);
  animatedParts.push({{ mesh: core, ry: 0.45, rx: 0.2 }});
  animatedParts.push({{ mesh: inner, ry: -0.7, rx: 0.35 }});
  for (let i = 0; i < 3; i++) {{
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95 + i * 0.42, 0.035, 16, 72), i % 2 === 0 ? accMat : acc2Mat);
    ring.rotation.x = i * 0.85;
    ring.rotation.y = i * 0.6;
    hero.add(ring);
    animatedParts.push({{ mesh: ring, ry: 0.55 * (i % 2 === 0 ? 1 : -1), rx: 0.25 }});
  }}
}} else if (CFG.style === "voxel_world") {{
  const blockColors = [CFG.accent, CFG.accent2, CFG.base, "#22c55e", "#f59e0b"];
  for (let gx = -2; gx <= 2; gx++) {{
    for (let gz = -2; gz <= 2; gz++) {{
      const dist = Math.abs(gx) + Math.abs(gz);
      const h = Math.max(0.6, 3.2 - dist * 0.55 + Math.sin(gx * 1.7 + gz) * 0.6);
      const mat = new THREE.MeshStandardMaterial({{ color: blockColors[(Math.abs(gx * 3 + gz) % blockColors.length)], roughness: 0.35, metalness: 0.25 }});
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, h, 0.68), mat);
      box.position.set(gx * 0.78, h * 0.5 - 1.2, gz * 0.78);
      box.castShadow = true;
      box.receiveShadow = true;
      hero.add(box);
      animatedParts.push({{ mesh: box, bob: 0.14, phase: gx * 0.8 + gz * 1.1, baseY: box.position.y }});
    }}
  }}
}} else if (CFG.style === "horror_3d") {{
  for (let i = 0; i < 12; i++) {{
    const arch = new THREE.Group();
    const pillarGeo = new THREE.BoxGeometry(0.38, 4.2, 0.48);
    const topGeo = new THREE.BoxGeometry(3.8, 0.42, 0.48);
    const darkMat = new THREE.MeshStandardMaterial({{ color: "#1f1218", roughness: 0.8, metalness: 0.2 }});
    const l = new THREE.Mesh(pillarGeo, darkMat); l.position.set(-1.7, 0.2, 0);
    const r = new THREE.Mesh(pillarGeo, darkMat); r.position.set(1.7, 0.2, 0);
    const top = new THREE.Mesh(topGeo, accMat); top.position.set(0, 2.2, 0);
    arch.add(l, r, top);
    arch.position.z = -i * 2.8;
    hero.add(arch);
    animatedParts.push({{ mesh: arch, corridor: true, idx: i }});
  }}
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 24), acc2Mat);
  orb.position.set(0, 0.3, -3);
  hero.add(orb);
  animatedParts.push({{ mesh: orb, ry: 1.2, bob: 0.25, phase: 0, baseY: 0.3 }});
}} else if (CFG.style === "phone_3d") {{
  const phone = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 4.1, 0.22), baseMat);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.92, 3.78, 0.04), glassMat);
  screen.position.z = 0.12;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.22, 4.18, 0.14), wireMat);
  phone.add(body, screen, frame);
  for (let i = 0; i < 4; i++) {{
    const card = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 0.08), i % 2 === 0 ? accMat : acc2Mat);
    card.position.set(0, 1.15 - i * 0.78, 0.28 + i * 0.04);
    phone.add(card);
  }}
  hero.add(phone);
  animatedParts.push({{ mesh: phone, ry: 0.4, bob: 0.12, phase: 0.2, baseY: 0 }});
}} else {{
  // lowpoly_island, glass_product, ps2_retro & flagship diorama
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 1.75, 0.85, 7), baseMat);
  plateau.position.y = -0.75;
  plateau.receiveShadow = true;
  hero.add(plateau);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), CFG.style === "glass_product" ? glassMat : accMat);
  gem.position.set(0, 0.9, 0);
  gem.castShadow = true;
  hero.add(gem);
  animatedParts.push({{ mesh: gem, ry: 0.9, bob: 0.22, phase: 0, baseY: 0.9 }});
  for (let i = 0; i < 6; i++) {{
    const a = (i / 6) * Math.PI * 2;
    const rad = 1.55;
    const h = 0.8 + (i % 3) * 0.45;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.36, h, 5), i % 2 === 0 ? acc2Mat : accMat);
    spire.position.set(Math.cos(a) * rad, h * 0.5 - 0.35, Math.sin(a) * rad);
    spire.castShadow = true;
    hero.add(spire);
  }}
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.04, 16, 80), acc2Mat);
  halo.rotation.x = Math.PI * 0.42;
  halo.position.y = 0.55;
  hero.add(halo);
  animatedParts.push({{ mesh: halo, rz: 0.7 }});
}}

// Volumetric floating particle field
const pCount = 260;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(pCount * 3);
for (let i = 0; i < pCount; i++) {{
  const fx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const fy = ((Math.sin(i * 78.233) * 19341.12) % 1 + 1) % 1;
  const fz = ((Math.cos(i * 39.42) * 12913.7) % 1 + 1) % 1;
  pPos[i * 3] = (fx - 0.5) * 14;
  pPos[i * 3 + 1] = fy * 9 - 2.5;
  pPos[i * 3 + 2] = (fz - 0.5) * 14;
}}
pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({{ color: CFG.accent, size: 0.09, transparent: true, opacity: 0.75 }}));
scene.add(particles);

window.__renderFrame = function(t, sidx, amp) {{
  const orbitR = 7.4 - amp * 0.65;
  const angle = t * 0.42 + sidx * 0.85;
  if (CFG.style === "horror_3d") {{
    camera.position.set(Math.sin(t * 0.9) * 0.35, 0.45 + Math.sin(t * 1.4) * 0.12, 3.6);
    camera.lookAt(0, 0.3, -12);
  }} else {{
    camera.position.set(Math.sin(angle) * orbitR * 0.42, 1.9 + Math.sin(t * 0.65) * 0.55, Math.cos(angle) * orbitR);
    camera.lookAt(0, 0.2, 0);
  }}
  particles.rotation.y = t * 0.08;
  grid.position.z = (t * 1.2) % 1.0;

  for (const part of animatedParts) {{
    if (part.ry) part.mesh.rotation.y = t * part.ry;
    if (part.rx) part.mesh.rotation.x = t * part.rx;
    if (part.rz) part.mesh.rotation.z = t * part.rz;
    if (part.bob !== undefined) part.mesh.position.y = part.baseY + Math.sin(t * 2.1 + part.phase) * part.bob + amp * 0.15;
    if (part.corridor) {{
      const z = ((part.idx * 2.8 + t * 4.5) % (12 * 2.8)) - (12 * 2.8) + 4.0;
      part.mesh.position.z = z > 4.0 ? z - 12 * 2.8 : z;
    }}
  }}
  rimLight.intensity = 2.6 + amp * 2.8;
  renderer.render(scene, camera);
}};
window.__renderFrame(0, 0, 0);
window.__glReady = true;
</script>
</body>
</html>"""


def render_webgl_3d_video(
    job: dict[str, Any],
    voice_wav: Path,
    timed_words: list[dict[str, Any]],
    duration: float,
    out_mp4: Path,
    poster_jpg: Path,
    sheet_jpg: Path,
) -> dict[str, Any]:
    """Render genuine Three.js WebGL PBR 3D video frames in headless Chromium + FFmpeg."""
    try:
        from playwright.sync_api import sync_playwright
    except Exception as exc:
        raise WebGLUnavailableError(f"Playwright not installed: {exc}") from exc

    chrome_bin = _find_chromium_executable()
    if not chrome_bin:
        # Also allow Playwright-managed browser if executable not explicitly found
        chrome_bin = ""

    three_src = _ensure_three_js()
    style_3d = engine_3d.resolve_3d_style(job)
    mood = str(job.get("mood") or "cinematic_dark").lower()
    pal = engine_3d.MOOD_PALETTES_3D.get(mood, engine_3d.MOOD_PALETTES_3D["cinematic_dark"])
    acc = pal["accent"]
    acc2 = pal["accent2"]
    cap_pal = {"ink": (245, 248, 255), "cap_bg": acc, "cap_fg": (10, 12, 18), "cap_hi": (10, 12, 18), "lime": acc, "accent": acc}

    scenes = list(job.get("scenes") or [{"eyebrow": "WEBGL 3D", "headline": job.get("title", "3D STUDIO")}])
    n_scenes = len(scenes)
    scene_dur = duration / n_scenes
    scene_starts = [i * scene_dur for i in range(n_scenes)]
    total_frames = max(30, int(math.ceil(duration * FPS)))
    env = render_short._compute_voice_envelope(voice_wav, total_frames)

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    poster_jpg.parent.mkdir(parents=True, exist_ok=True)
    sheet_jpg.parent.mkdir(parents=True, exist_ok=True)

    mixed_m4a = out_mp4.with_suffix(".mixed.m4a")
    render_short._generate_bg_audio(
        voice_wav, mixed_m4a, duration, scene_starts,
        music_style=str(job.get("music_style") or "cinematic_epic"),
        music_url=str(job.get("music_url") or ""),
    )

    fonts = {
        "big": render_short._font(render_short.FONT_BLACK, 68),
        "sub": render_short._font(render_short.FONT_BOLD, 34),
        "cap": render_short._font(render_short.FONT_BLACK, 54),
        "mono_sm": render_short._font(render_short.FONT_MONO, 28),
    }

    html = _build_webgl_html(three_src, style_3d, mood)
    launch_args = [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--use-angle=swiftshader",
    ]

    cmd = [
        "ffmpeg", "-y", "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(FPS),
        "-i", "-", "-i", str(mixed_m4a),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart", str(out_mp4),
    ]

    snap_indices = {int(total_frames * ((i + 0.45) / min(6, n_scenes))): i for i in range(min(6, n_scenes))}
    poster_idx = min(total_frames - 1, int(total_frames * 0.25))
    snaps: list[Image.Image] = []

    try:
        with sync_playwright() as pw:
            launch_kw: dict[str, Any] = {"headless": True, "args": launch_args}
            if chrome_bin:
                launch_kw["executable_path"] = chrome_bin
            try:
                browser = pw.chromium.launch(**launch_kw)
            except Exception as exc:
                raise WebGLUnavailableError(f"Chromium WebGL launch failed: {exc}") from exc

            try:
                page = browser.new_page(viewport={"width": WEBGL_W, "height": WEBGL_H})
                page.set_content(html, wait_until="domcontentloaded")
                if not page.evaluate("() => Boolean(window.__glReady)"):
                    raise WebGLUnavailableError("WebGL renderer did not initialize cleanly.")

                proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
                try:
                    assert proc.stdin is not None
                    for fidx in range(total_frames):
                        gt = fidx / FPS
                        sidx = min(n_scenes - 1, int(gt / scene_dur))
                        amp = float(env[fidx])
                        page.evaluate("([t, s, a]) => window.__renderFrame(t, s, a)", [round(gt, 4), sidx, round(amp, 4)])
                        data_url = page.evaluate("() => document.getElementById('c').toDataURL('image/jpeg', 0.90)")
                        raw_jpg = base64.b64decode(data_url.split(",", 1)[1])
                        img = Image.open(io.BytesIO(raw_jpg)).convert("RGB").resize((W, H), Image.Resampling.BILINEAR)

                        dr = ImageDraw.Draw(img)
                        sc = scenes[sidx]
                        prog = fidx / max(1, total_frames - 1)
                        dr.rounded_rectangle((SAFE_SIDE, 74, W - SAFE_SIDE, 82), radius=4, fill=(45, 52, 68))
                        dr.rounded_rectangle((SAFE_SIDE, 74, SAFE_SIDE + max(12, int((W - 2 * SAFE_SIDE) * prog)), 82), radius=4, fill=acc)

                        eyebrow = render_short._clean_overlay_text(str(sc.get("eyebrow") or f"3D SCENE 0{sidx + 1} · {style_3d.upper()}"))[:34]
                        dr.text((SAFE_SIDE, 132), eyebrow, font=fonts["mono_sm"], fill=acc)
                        headline = render_short._clean_overlay_text(str(sc.get("headline") or sc.get("title") or job.get("title", "")).split("#")[0])
                        if headline:
                            lines = render_short._wrap_text(dr, headline.upper(), fonts["big"], W - 2 * SAFE_SIDE)
                            hy = 196
                            for ln in lines[:2]:
                                dr.text((SAFE_SIDE + 3, hy + 4), ln, font=fonts["big"], fill=(0, 0, 0))
                                dr.text((SAFE_SIDE, hy), ln, font=fonts["big"], fill=(252, 254, 255))
                                hy += 82
                        sub = render_short._clean_overlay_text(str(sc.get("sub") or sc.get("highlight") or ""))
                        if sub:
                            dr.text((SAFE_SIDE, 372), sub[:52], font=fonts["sub"], fill=acc2)

                        render_short._draw_captions(dr, timed_words, gt, cap_pal, "dark_neon", fonts["cap"])
                        render_short._draw_mascot(dr, W - 138, 1348, amp, gt, cap_pal, "dark_neon")

                        if fidx == poster_idx:
                            img.save(poster_jpg, "JPEG", quality=92)
                        if fidx in snap_indices and len(snaps) < 6:
                            thumb = img.resize((360, 640), Image.Resampling.LANCZOS)
                            ImageDraw.Draw(thumb).rectangle((32, 73, 328, 500), outline=(255, 60, 60), width=2)
                            snaps.append(thumb)

                        try:
                            proc.stdin.write(img.tobytes())
                        except BrokenPipeError:
                            break
                    try:
                        proc.stdin.close()
                    except BrokenPipeError:
                        pass
                    stderr = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
                    rc = proc.wait()
                    if rc != 0:
                        raise RuntimeError(f"FFmpeg WebGL 3D encode failed (rc={rc}): {stderr[-360:]}")
                except Exception:
                    try:
                        proc.kill()
                    except Exception:
                        pass
                    raise
            finally:
                browser.close()
    finally:
        mixed_m4a.unlink(missing_ok=True)

    if snaps:
        sheet = Image.new("RGB", (3 * 360, 2 * 640), (10, 10, 14))
        for i, im in enumerate(snaps[:6]):
            sheet.paste(im, ((i % 3) * 360, (i // 3) * 640))
        sheet.save(sheet_jpg, "JPEG", quality=88)

    return {
        "mode": "threejs_3d_webgl",
        "scene_3d": style_3d,
        "mood": mood,
        "video_path": str(out_mp4),
        "poster_path": str(poster_jpg),
        "sheet_path": str(sheet_jpg),
        "frames": total_frames,
        "duration": round(duration, 2),
        "resolution": f"{W}x{H}",
        "fps": FPS,
        "size_mb": round(out_mp4.stat().st_size / (1024 * 1024), 2),
    }
