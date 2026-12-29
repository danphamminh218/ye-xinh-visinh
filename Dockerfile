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
COPY data/advanced_300_questions.json ./data/advanced_300_questions.json

# Ensure runtime directories and mount target exist
RUN mkdir -p /app/data /app/uploads /app/backups /data

EXPOSE 8765

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python3 -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.environ.get('PORT', '8765') + '/healthz', timeout=3)"

CMD ["python3", "server.py"]
