from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import StreamingResponse
from PIL import Image
import io
import onnxruntime as ort
import numpy as np
import cv2
import os
import urllib.request

app = FastAPI(title="AnimeGANv3 API - Fixed & Accurate")

# ============== AUTO DOWNLOAD + LOAD ==============
model_dir = "models"
os.makedirs(model_dir, exist_ok=True)
model_name = "AnimeGANv3_Hayao_36.onnx"
model_path = os.path.join(model_dir, model_name)

if not os.path.exists(model_path):
    print("Downloading AnimeGANv3 Hayao model (~4 MB)...")
    url = "https://github.com/TachibanaYoshino/AnimeGANv3/releases/download/v1.1.0/AnimeGANv3_Hayao_36.onnx"
    urllib.request.urlretrieve(url, model_path)
    print("✅ Download complete!")

session = ort.InferenceSession(
    model_path,
    providers=["CPUExecutionProvider"]   # Force CPU to stop CUDA warnings
)
input_name = session.get_inputs()[0].name
print(f"✅ AnimeGANv3 loaded on CPU (Hayao style)")

# ============== PREPROCESS (FIXED - NHWC) ==============
def center_crop_to_square(img: Image.Image) -> Image.Image:
    w, h = img.size
    size = min(w, h)
    left = (w - size) // 2
    top = (h - size) // 2
    return img.crop((left, top, left + size, top + size))

def preprocess(pil_img: Image.Image, size: int = 256):
    # RGB HWC → float [0,1]
    img = np.array(pil_img.convert("RGB")).astype(np.float32) / 255.0

    # Center crop square
    h, w = img.shape[:2]
    if h > w:
        img = img[(h - w) // 2:(h + w) // 2, :]
    else:
        img = img[:, (w - h) // 2:(w + h) // 2]

    # Resize
    img = cv2.resize(img, (size, size))

    # NHWC batch → (1, H, W, 3)   ← THIS IS THE FIX
    return np.expand_dims(img, 0).astype(np.float32)

# ============== POSTPROCESS ==============
def postprocess(output):
    img = output[0]                    # model output
    print(f"Debug - Output shape: {img.shape}")  # for you to see
    # Most AnimeGANv3 outputs are NCHW, so transpose if needed
    if len(img.shape) == 4 and img.shape[1] == 3:
        img = np.transpose(img[0], (1, 2, 0))
    else:
        img = img[0] if len(img.shape) == 4 else img
    img = np.clip(img * 255, 0, 255).astype(np.uint8)
    return Image.fromarray(img)

# ============== API ENDPOINT ==============
@app.post("/api/generate-image")
async def generate_anime_image(
    image: UploadFile = File(...),
    auto_crop: bool = Form(True)
):
    if not image.content_type.startswith("image/"):
        raise HTTPException(400, "Upload a valid image")

    contents = await image.read()
    pil_img = Image.open(io.BytesIO(contents)).convert("RGB")

    if auto_crop:
        pil_img = center_crop_to_square(pil_img)

    input_tensor = preprocess(pil_img, size=256)
    print(f"Debug - Input shape sent to model: {input_tensor.shape}")

    output = session.run(None, {input_name: input_tensor})
    result_img = postprocess(output)

    buf = io.BytesIO()
    result_img.save(buf, format="PNG", quality=95)
    buf.seek(0)

    return StreamingResponse(buf, media_type="image/png")


@app.get("/")
async def root():
    return {"message": "✅ AnimeGANv3 API ready (fixed NHWC)! More accurate than v2"}
