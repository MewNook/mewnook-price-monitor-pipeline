# Basic Local Docker image for running the Mewnook Python pipeline cleanly
# (Designed for local reproducibility & handoff — not Linux VPS production ops)
FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY pipeline/requirements.txt ./pipeline/requirements.txt
RUN pip install --no-cache-dir -r pipeline/requirements.txt

COPY pipeline/ ./pipeline/
COPY tests/ ./tests/
COPY .env.example ./.env.example

RUN mkdir -p /app/data /app/output /app/dashboard/public/data

CMD ["python", "pipeline/run_pipeline.py", "--demo-offline"]
