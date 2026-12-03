# Multi-stage build for AgriConnect (Unified Frontend + FastAPI Backend)

# Stage 1: Build React Frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY Farm-connect-main/frontend/package*.json ./
RUN npm install
COPY Farm-connect-main/frontend/ ./
RUN npm run build

# Stage 2: Python Backend & Serving
FROM python:3.11-slim
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy backend requirements and install
COPY Farm-connect-main/backend/requirements.txt ./backend/
RUN pip install --no-cache-dir -r ./backend/requirements.txt

# Copy backend source code
COPY Farm-connect-main/backend/ ./backend/

# Copy built frontend assets to the location expected by FastAPI
COPY --from=frontend-builder /app/frontend/build ./Farm-connect-main/frontend/build

WORKDIR /app/backend
EXPOSE 8000

ENV PORT=8000
CMD ["python", "-m", "uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
