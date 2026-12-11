# AI analysis service

FastAPI loads a bundle from `AI_MODEL_PATH` (default: `A/final_convnext_tiny.pth`). It scores five square crops (full frame, 80% centre, 60% centre, top-left, bottom-right), soft-votes members per crop, selects the highest class-1 crop, and computes ensemble Grad-CAM for that crop. The callback returns the `gradcam_key`, crop coordinates and individual crop scores. The loader supports ResNeSt-26d and ConvNeXt-Tiny bundles.

The NestJS backend does not send `callback_url` in `/jobs`; this service posts results to `AI_CALLBACK_URL` from `.env`. A per-job `callback_url` is still accepted when present.

The ResNeSt file currently in `A/` is an existing legacy bundle. Its stored report predates the multi-crop serving change, so its old test metrics do not validate the current inference path. The rebuilt notebooks now export into this exact `A/` directory; run NV2 audit, NV3 tuning, NV1 final training, then NV2 blind test evaluation before treating either bundle as the current evaluated deployment.

To switch architectures, set `AI_MODEL_PATH=A/final_convnext_tiny.pth` and `AI_MODEL_VERSION=convnext_tiny-ensemble-v1` in `.env` after that bundle is exported.

## Run locally

Create `.env` from `.env.example` and configure S3 plus service/callback keys. Then run:

```bash
cd aiForLocal
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

From the repo root, `pnpm dev:ai` starts the same command. With `backend/.env` using `NODE_ENV=development` and `AI_SERVICE_URL=http://127.0.0.1:8000`, `pnpm dev` runs NestJS, Next.js and this AI service together. Production continues to use the separately deployed `aiForWeb` service and is unchanged.

Health check: `GET /health`.
