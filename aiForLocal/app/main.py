from __future__ import annotations

import hmac
import io
import logging
import os
import threading
import time
from contextlib import asynccontextmanager
from typing import Any, Iterator
from urllib.parse import urlparse

import boto3
import httpx
import numpy as np
import timm
import torch
import torch.nn.functional as F
from botocore.config import Config
from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException
from huggingface_hub import hf_hub_download
from PIL import Image, ImageOps
from pydantic import BaseModel, Field, HttpUrl

logging.basicConfig(level=logging.INFO)
LOGGER = logging.getLogger("ai-service")
load_dotenv()

MODEL_PATH = os.getenv("AI_MODEL_PATH", "final_convnext_tiny.pth")
MODEL_VERSION = os.getenv("AI_MODEL_VERSION", "convnext_tiny-ensemble-v1")
DEVICE = torch.device("cuda" if torch.cuda.is_available() and os.getenv("AI_DEVICE", "auto") != "cpu" else "cpu")
THREADS = int(os.getenv("AI_THREADS", "0")) or min(os.cpu_count() or 1, 4)
torch.set_num_threads(THREADS)
MAX_MEMBERS = int(os.getenv("AI_MAX_MEMBERS", "0"))
PRELOAD = DEVICE.type == "cuda" or os.getenv("AI_PRELOAD", "0") == "1"
MAX_PENDING = int(os.getenv("AI_MAX_PENDING", "20"))
CALLBACK_HOSTS = {h.strip().lower() for h in os.getenv("AI_CALLBACK_HOSTS", "").split(",") if h.strip()}
CALLBACK_URL = os.getenv("AI_CALLBACK_URL", "").strip().rstrip("/")

MAX_IMAGE_BYTES = 12 * 1024 * 1024
MAX_PIXELS = 40_000_000

CROP_SPECS: tuple[tuple[float, float, float], ...] = (
    (1.0, 0.5, 0.5),
    (0.8, 0.5, 0.5),
    (0.6, 0.5, 0.5),
    (0.8, 0.0, 0.0),
    (0.8, 1.0, 1.0),
)

ARCHS = {
    "resnest26d": "resnest26d.gluon_in1k",
    "convnext_tiny": "convnext_tiny.fb_in1k",
}

model_arch = "convnext_tiny"
model_name = "npc-image-ensemble"
timm_name = ARCHS["convnext_tiny"]
model_threshold = 0.5
input_size = 224
mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
jpeg_tables: dict[int, list[int]] = {}
jpeg_sampling = 2

states: list[dict[str, torch.Tensor]] = []
preloaded: list[torch.nn.Module] | None = None
worker: torch.nn.Module | None = None
n_members = 0

ready = False
load_error: str | None = None
model_lock = threading.Lock()
accepted_jobs: set[str] = set()
jobs_lock = threading.Lock()

s3 = boto3.client(
    "s3",
    region_name=os.getenv("S3_REGION", "us-east-1"),
    endpoint_url=os.getenv("S3_ENDPOINT") or None,
    aws_access_key_id=os.getenv("S3_ACCESS_KEY"),
    aws_secret_access_key=os.getenv("S3_SECRET_KEY"),
    config=Config(
        retries={"max_attempts": 3, "mode": "standard"},
        connect_timeout=5,
        read_timeout=20,
        s3={"addressing_style": "path"} if os.getenv("S3_FORCE_PATH_STYLE", "").lower() == "true" else None,
    ),
)
bucket = os.getenv("S3_BUCKET", "")
service_key = os.getenv("AI_SERVICE_KEY", "")
callback_secret = os.getenv("AI_CALLBACK_SECRET", "")


class AnalysisJob(BaseModel):
    analysis_id: str
    case_id: str
    image_key: str = Field(min_length=1, max_length=500)
    mime_type: str = Field(pattern=r"^image/(jpeg|png|webp|jpg)$")
    gradcam_key: str = Field(min_length=1, max_length=500)
    callback_url: HttpUrl | None = None


def resolve_checkpoint() -> str:
    if os.path.isfile(MODEL_PATH):
        return MODEL_PATH
    repo = os.getenv("HF_MODEL_REPO")
    if not repo:
        raise RuntimeError(f"Không tìm thấy checkpoint: {MODEL_PATH} và không có cấu hình HF_MODEL_REPO")
    path = hf_hub_download(
        repo_id=repo,
        filename=os.getenv("HF_MODEL_FILENAME", MODEL_PATH),
        token=os.getenv("HF_MODEL_TOKEN"),
    )
    LOGGER.info("Downloaded checkpoint from HF Hub: %s", path)
    return path


def new_network() -> torch.nn.Module:
    net = timm.create_model(timm_name, pretrained=False, num_classes=1)
    net.eval()
    for p in net.parameters():
        p.requires_grad_(False)
    return net.to(DEVICE).to(memory_format=torch.channels_last)


def load_model() -> None:
    global states, preloaded, worker, n_members, model_arch, model_name, timm_name
    global model_threshold, input_size, mean, std, jpeg_tables, jpeg_sampling

    ckpt = torch.load(resolve_checkpoint(), map_location="cpu", weights_only=True, mmap=True)
    arch = ckpt.get("arch")
    if arch not in ARCHS or ckpt.get("timm_name") != ARCHS[arch]:
        raise RuntimeError("Checkpoint phải là bundle ResNeSt-26d hoặc ConvNeXt-Tiny đúng timm_name")
    members = ckpt.get("members")
    if not isinstance(members, list) or not members or not all(isinstance(m, dict) for m in members):
        raise RuntimeError("Checkpoint phải chứa danh sách state_dict của ensemble")

    size = int(ckpt.get("size", 0))
    threshold = float(ckpt.get("threshold", -1))
    input_mean = np.asarray(ckpt.get("mean"), dtype=np.float32)
    input_std = np.asarray(ckpt.get("std"), dtype=np.float32)
    jpeg = ckpt.get("jpeg")
    if size <= 0 or not 0 <= threshold <= 1 or input_mean.shape != (3,) or input_std.shape != (3,):
        raise RuntimeError("Metadata preprocessing/threshold trong checkpoint không hợp lệ")
    if not isinstance(jpeg, dict) or not isinstance(jpeg.get("qtables"), dict):
        raise RuntimeError("Checkpoint thiếu bảng JPEG dùng khi huấn luyện")

    if 0 < MAX_MEMBERS < len(members):
        idx = sorted(set(np.linspace(0, len(members) - 1, MAX_MEMBERS).round().astype(int).tolist()))
        members = [members[i] for i in idx]

    model_arch, timm_name = arch, ckpt["timm_name"]
    model_name = f"{arch}-npc-ensemble"
    model_threshold, input_size, mean, std = threshold, size, input_mean, input_std
    jpeg_tables = {int(k): v for k, v in jpeg["qtables"].items()}
    jpeg_sampling = jpeg["sampling"]
    n_members = len(members)

    if PRELOAD:
        nets = []
        for m in members:
            net = new_network()
            net.load_state_dict(m, strict=True)
            nets.append(net)
        preloaded, states, worker = nets, [], None
    else:
        preloaded, states, worker = None, members, new_network()
    LOGGER.info("Loaded %s: %d members, device=%s, preload=%s, threads=%d, threshold=%.4f",
                model_name, n_members, DEVICE, PRELOAD, THREADS, model_threshold)


def iter_members() -> Iterator[torch.nn.Module]:
    if preloaded is not None:
        yield from preloaded
        return
    assert worker is not None
    for state in states:
        worker.load_state_dict(state, strict=True)
        yield worker


def _load_in_background() -> None:
    global ready, load_error
    try:
        load_model()
        predict(Image.fromarray(np.full((input_size, input_size, 3), 127, np.uint8)))
        ready = True
        LOGGER.info("Model ready")
    except Exception as exc:
        load_error = str(exc)
        LOGGER.exception("Model load failed")


@asynccontextmanager
async def lifespan(_: FastAPI):
    threading.Thread(target=_load_in_background, daemon=True).start()
    yield


app = FastAPI(title="NPC image analysis", version=MODEL_VERSION, lifespan=lifespan)


@app.get("/health")
def health() -> dict[str, str]:
    if not ready:
        raise HTTPException(status_code=503, detail=load_error or "Model đang được nạp")
    return {"status": "ok", "model": model_name, "members": str(n_members), "device": str(DEVICE)}


def verify_key(value: str | None) -> None:
    if not service_key or value is None or not hmac.compare_digest(value, service_key):
        raise HTTPException(status_code=401, detail="Không được phép")


def resolve_callback_url(job_url: HttpUrl | None) -> str:
    raw = str(job_url).strip().rstrip("/") if job_url else CALLBACK_URL
    if not raw:
        raise HTTPException(status_code=503, detail="Thiếu AI_CALLBACK_URL")

    parsed = urlparse(raw)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc or parsed.username or parsed.password:
        raise HTTPException(status_code=503, detail="AI_CALLBACK_URL không hợp lệ")
    if CALLBACK_HOSTS and (parsed.hostname or "").lower() not in CALLBACK_HOSTS:
        raise HTTPException(status_code=400, detail="callback_url không nằm trong danh sách cho phép")
    return raw


def read_image(key: str) -> Image.Image:
    if not bucket:
        raise RuntimeError("Thiếu cấu hình S3_BUCKET")
    body = s3.get_object(Bucket=bucket, Key=key)["Body"]
    data = body.read(MAX_IMAGE_BYTES + 1)
    body.close()
    if len(data) > MAX_IMAGE_BYTES:
        raise ValueError("Ảnh vượt quá giới hạn xử lý")
    with Image.open(io.BytesIO(data)) as source:
        if source.width * source.height > MAX_PIXELS:
            raise ValueError("Kích thước ảnh vượt giới hạn xử lý")
        return ImageOps.exif_transpose(source).convert("RGB")


def make_crops(image: Image.Image) -> list[tuple[Image.Image, tuple[int, int, int, int]]]:
    width, height = image.size
    side = min(width, height)
    out, seen = [], set()
    for scale, fx, fy in CROP_SPECS:
        length = max(1, min(side, round(side * scale)))
        left, top = round((width - length) * fx), round((height - length) * fy)
        box = (left, top, left + length, top + length)
        if box not in seen:
            seen.add(box)
            out.append((image.crop(box), box))
    return out


def preprocess_image(image: Image.Image) -> tuple[Image.Image, torch.Tensor]:
    """Resize + JPEG round-trip đúng như lúc huấn luyện."""
    processed = image
    if processed.size != (input_size, input_size):
        processed = processed.resize((input_size, input_size), Image.Resampling.BICUBIC)
    buf = io.BytesIO()
    processed.save(buf, format="JPEG", qtables=jpeg_tables, subsampling=jpeg_sampling)
    buf.seek(0)
    with Image.open(buf) as decoded:
        pixels = np.asarray(decoded.convert("RGB"), dtype=np.float32) / 255.0
    tensor = torch.from_numpy((pixels - mean) / std).permute(2, 0, 1).unsqueeze(0)
    return processed, tensor


def overlay_png(image: Image.Image, heat: torch.Tensor) -> bytes:
    heat = heat / heat.max().clamp_min(1e-8)
    values = F.interpolate(heat[None, None], size=(input_size, input_size), mode="bilinear",
                           align_corners=False)[0, 0].numpy()
    red = np.clip(255 * values * 2.0, 0, 255)
    blue = np.clip(255 * (1.0 - values) * 1.5, 0, 255)
    green = np.clip(255 * (1.0 - np.abs(values - 0.5) * 2.0), 0, 255)
    color = np.stack([red, green, blue], axis=-1).astype(np.uint8)
    mixed = (np.asarray(image, dtype=np.float32) * 0.55 + color * 0.45).clip(0, 255).astype(np.uint8)
    out = io.BytesIO()
    Image.fromarray(mixed).save(out, format="PNG")
    return out.getvalue()


def predict(image: Image.Image) -> tuple[float, bytes, dict[str, Any]]:
    """
    - Gom 5 crop thành 1 batch, mỗi member chạy backbone đúng 1 lần (no_grad).
    - Grad-CAM lấy gradient tại đầu ra stage cuối (cùng layer với bản cũ) bằng cách chỉ
      backward qua head (pool + norm + fc) => gần như miễn phí, không cần backward backbone.
    """
    image = ImageOps.exif_transpose(image).convert("RGB")
    views = make_crops(image)
    with model_lock:
        prepared = [preprocess_image(crop) for crop, _ in views]
        batch = torch.cat([t for _, t in prepared]).to(DEVICE).contiguous(memory_format=torch.channels_last)

        member_probs: list[torch.Tensor] = []
        cam_sum: torch.Tensor | None = None
        for net in iter_members():
            with torch.no_grad():
                feats = net.forward_features(batch)
            feats.requires_grad_(True)
            with torch.enable_grad():
                probs = torch.sigmoid(net.forward_head(feats).reshape(-1))
                probs.sum().backward()
            with torch.no_grad():
                weights = feats.grad.mean(dim=(2, 3), keepdim=True)
                cam = F.relu((weights * feats).sum(dim=1))
                cam = cam / cam.flatten(1).max(dim=1).values.clamp_min(1e-8)[:, None, None]
            cam_sum = cam if cam_sum is None else cam_sum + cam
            member_probs.append(probs.detach())

        probabilities = torch.stack(member_probs).mean(dim=0).cpu()
        assert cam_sum is not None
        best_index = int(probabilities.argmax())
        heat = (cam_sum[best_index] / n_members).cpu()
        png = overlay_png(prepared[best_index][0], heat)

    ranked = sorted(
        ({"box": list(box), "probability": float(p), "label": int(float(p) >= model_threshold)}
         for (_c, box), p in zip(views, probabilities.tolist(), strict=True)),
        key=lambda item: item["probability"], reverse=True,
    )
    best = ranked[0]
    return best["probability"], png, {"best_crop": best, "crops": ranked, "gradcam_probability": best["probability"]}


def send_callback(url: str, payload: dict[str, Any]) -> None:
    for attempt in range(3):
        try:
            response = httpx.post(url, json=payload, headers={"X-AI-Key": callback_secret}, timeout=20.0)
            response.raise_for_status()
            return
        except Exception:
            LOGGER.warning("Callback attempt %d failed: %s", attempt + 1, payload.get("analysis_id"))
            time.sleep(2 ** attempt)
    LOGGER.error("Callback gave up: %s", payload.get("analysis_id"))


def process_job(job: AnalysisJob, callback_url: str) -> None:
    started = time.perf_counter()
    try:
        image = read_image(job.image_key)
        probability, heatmap, details = predict(image)
        s3.put_object(Bucket=bucket, Key=job.gradcam_key, Body=heatmap, ContentType="image/png")
        payload = {
            "analysis_id": job.analysis_id,
            "status": "completed",
            "model_name": model_name,
            "model_version": MODEL_VERSION,
            "predicted_label": "malignant" if probability >= model_threshold else "benign",
            "probabilities": {"malignant": probability, "benign": 1.0 - probability},
            "risk_score": round(probability * 100, 4),
            "gradcam_key": job.gradcam_key,
            "raw_output": {
                "threshold": model_threshold,
                "ensemble_members": n_members,
                "aggregation": f"soft_voting_max_over_{len(CROP_SPECS)}_square_crops",
                "best_crop": details["best_crop"],
                "crops": details["crops"],
                "gradcam_probability": details["gradcam_probability"],
            },
        }
        LOGGER.info("Analysis %s done in %.2fs", job.analysis_id, time.perf_counter() - started)
    except Exception as exc:
        LOGGER.exception("Analysis failed: %s", job.analysis_id)
        payload = {"analysis_id": job.analysis_id, "status": "failed", "error_message": str(exc)[:1000]}
    try:
        send_callback(callback_url, payload)
    finally:
        with jobs_lock:
            accepted_jobs.discard(job.analysis_id)


@app.post("/jobs", status_code=202)
async def submit_job(
    job: AnalysisJob,
    background_tasks: BackgroundTasks,
    x_ai_key: str | None = Header(default=None),
) -> dict[str, str]:
    verify_key(x_ai_key)
    if not ready:
        raise HTTPException(status_code=503, detail="Model chưa sẵn sàng")
    if not callback_secret:
        raise HTTPException(status_code=503, detail="Thiếu AI_CALLBACK_SECRET")
    callback_url = resolve_callback_url(job.callback_url)
    with jobs_lock:
        if job.analysis_id in accepted_jobs:
            return {"status": "accepted", "analysis_id": job.analysis_id}
        if len(accepted_jobs) >= MAX_PENDING:
            raise HTTPException(status_code=429, detail="Hàng đợi đầy, thử lại sau")
        accepted_jobs.add(job.analysis_id)
    background_tasks.add_task(process_job, job, callback_url)
    return {"status": "accepted", "analysis_id": job.analysis_id}
