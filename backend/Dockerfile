FROM python:3.14.10-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev && \
    rm -rf /var/lib/apt/lists/*

COPY requirements.txt constraints.txt ./
RUN python -m pip install --no-cache-dir pip==26.2.2 && \
    python -m pip install --no-cache-dir -r requirements.txt

COPY . .

# Run as an unprivileged user. Mounted volumes for avatars, audio and TTS previews
# must be writable by UID/GID 1001 (e.g. `chown -R 1001:1001 "$DATA_PATH"/{avatars,audio,tts_previews}`).
RUN groupadd --system --gid 1001 app && \
    useradd --system --uid 1001 --gid app --no-create-home app && \
    mkdir -p /app/avatars /app/tts_previews /data/audio && \
    chown -R app:app /app/avatars /app/tts_previews /data/audio
USER app

ENV UVICORN_WORKERS=1
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
