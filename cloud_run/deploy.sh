#!/usr/bin/env bash
# Deploy AutoShorts Studio v3 Worker to Google Cloud Run Jobs ($10/mo Google AI Pro credits).
# Prerequisites: claim $10/mo credit, link GCP billing account, run `gcloud auth login`.
set -euo pipefail

PROJECT_ID="${GCP_PROJECT_ID:?Set GCP_PROJECT_ID first}"
REGION="${GCP_REGION:-asia-south1}"
JOB_NAME="autoshorts-worker"
IMAGE="gcr.io/${PROJECT_ID}/${JOB_NAME}:latest"

echo "==> Enabling required APIs on ${PROJECT_ID}..."
gcloud services enable run.googleapis.com cloudscheduler.googleapis.com cloudbuild.googleapis.com billingbudgets.googleapis.com --project "$PROJECT_ID"

echo "==> Building container via Cloud Build..."
gcloud builds submit --tag "$IMAGE" --project "$PROJECT_ID" .

echo "==> Creating/updating Cloud Run Job (${REGION}, 2 vCPU, 4 GiB RAM)..."
gcloud run jobs deploy "$JOB_NAME" \
  --image "$IMAGE" \
  --region "$REGION" \
  --cpu 2 \
  --memory 4Gi \
  --task-timeout 900s \
  --max-retries 1 \
  --project "$PROJECT_ID"

echo "==> Setting daily Cloud Scheduler trigger (08:00 IST = 02:30 UTC)..."
echo "Add GEMINI_API_KEYS, R2_*, GOOGLE_*, META_*, TIKTOK_* via Secret Manager or --set-env-vars."
echo "Recommended: Create a \$9/month GCP Billing Budget Alert so \$10/mo credits never spill over to card!"
