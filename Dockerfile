FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DEBIAN_FRONTEND=noninteractive

RUN apt-get update -qq && apt-get install -y --no-install-recommends \
    ffmpeg git curl ca-certificates fonts-noto-core fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r /app/requirements.txt boto3

COPY agents/ /app/agents/
COPY renderer/ /app/renderer/
COPY worker/ /app/worker/
COPY state/ /app/state/

# Optional MIT animation skills bundle (baked in for zero cold-start clone time)
RUN git clone --depth 1 https://github.com/artemnovitckii/claude-animation-skills.git /app/vendor/claude-animation-skills || true
ENV CLAUDE_ANIM_SKILLS_DIR=/app/vendor/claude-animation-skills

ENTRYPOINT ["python3", "/app/worker/job_runner.py"]
