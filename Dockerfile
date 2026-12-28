FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=8765

WORKDIR /app

# Install minimal Python dependency (pypdf for cross-platform PDF uploads)
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy application source, optimized assets, and portable pre-seeded SQLite bundle
COPY server.py ./
COPY backend/ ./backend/
COPY frontend/ ./frontend/
COPY data/seed_yexinh.db ./data/seed_yexinh.db

# Create writable runtime directories and run as non-root user
RUN useradd --create-home --shell /bin/bash yexinh && \
    mkdir -p /app/data /app/uploads /app/backups && \
    chown -R yexinh:yexinh /app

USER yexinh

EXPOSE 8765

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python3 -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8765\")}/healthz', timeout=3)"

CMD ["python3", "server.py"]
