# AutoShorts Studio — ₹0 3-Agent Daily YouTube Shorts Pipeline

Automated **Research → Emotional Voice + Motion Graphics → YouTube Shorts Upload** pipeline running on **GitHub Actions (₹0/month)** with **Google Drive backup** and a **passcode-protected control dashboard** (dual-hosted on **GitHub Pages** & **Vercel**).

## Architecture
- **Agent 1 (`agents/research_agent.py`):** Pulls live trending GitHub AI/animation repos & HackerNews AI stories, deduplicates via `state/history.json`, alternates **Hindi (Hinglish)** & **English**, rotates visual themes (`dark_neon` / `light_blueprint`), and writes an expressive script with inline emotion tags (`[excited]`, `[chuckles]`, `[pause]`, `[whisper]`, `[gasps]`).
- **Agent 2 (`agents/video_builder_agent.py`):** Synthesizes ultra-natural human speech using **`gemini-3.8-flash-tts`** (multi-key failover → `gemini-2.5-flash-preview-tts` → `edge-tts` fallback), aligns word timings (`faster-whisper` or proportional), mixes subtle copyright-free ambient synth BGM + scene transition SFX, and renders **`1080×1920 @ 30fps` MP4** + poster + safe-area contact sheet (`renderer/render_short.py` + optional `artemnovitckii/claude-animation-skills` bridge).
- **Agent 3 (`agents/upload_agent.py`):** Uploads ready Shorts via **YouTube Data API v3** (`YOUTUBE_PRIVACY=public` default; requires OAuth Production/verification for unlocked public uploads), archives in Google Drive `uploaded/`, and updates `web/data/pipeline_state.json`.

## Required GitHub Actions Secrets (Never Commit Keys!)
Add these under **Repo → Settings → Secrets and variables → Actions**:
- `GEMINI_API_KEYS` — comma-separated Gemini API keys (AI Studio)
- `GOOGLE_CLIENT_ID` — OAuth 2.0 Client ID (Drive + YouTube scopes)
- `GOOGLE_CLIENT_SECRET` — OAuth 2.0 Client Secret
- `GOOGLE_REFRESH_TOKEN` — Refresh Token (`drive.file` + `youtube.upload`)
- `GDRIVE_FOLDER_ID` — Root Drive folder ID (`jobs/`, `ready/`, `uploaded/` auto-created)

## Dashboard Website (`web/`)
- **No Sign-In button** — protected by a clean startup passcode gate (SHA-256 verified client-side; zero API secrets are stored in frontend JS).
- Live animated studio UI, playable latest Short MP4 + emotional voice player, safe-area contact sheet viewer, live GitHub Trending radar, and one-click GitHub Actions `workflow_dispatch` launcher (optional PAT saved only in your browser's `localStorage`).

## Local Run
```bash
# Put keys in ~/.config/autoshorts/secrets.env (chmod 600), NEVER inside the repo!
python3 agents/research_agent.py --lang hi --theme dark_neon --no-drive
python3 agents/video_builder_agent.py --job out/jobs/today.json --no-drive --export-web-demo
python3 agents/upload_agent.py --meta "$(ls -t out/ready/*.meta.json | head -n 1)" --dry-run
```
