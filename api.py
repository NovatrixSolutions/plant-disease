# """
# FastAPI app: serves index.html, static files, /predict endpoint (model + Grad-CAM),
# and /download_uploaded_doc for the uploaded docx you provided.
# """

# import os
# import json
# from io import BytesIO
# from typing import Dict

# import numpy as np
# from PIL import Image

# from fastapi import FastAPI, UploadFile, File, Request
# from fastapi.responses import JSONResponse, HTMLResponse, FileResponse
# from fastapi.staticfiles import StaticFiles
# from fastapi.templating import Jinja2Templates
# from fastapi.middleware.cors import CORSMiddleware

# import uvicorn
# import tensorflow as tf
# from tensorflow.keras.models import load_model # type: ignore
# from tensorflow.keras.layers import Conv2D # type: ignore

# # Grad-CAM utilities (must be in same folder)
# from gradcam_utils import preprocess_pil, make_gradcam_heatmap, overlay_heatmap, pil_to_base64

# # CONFIG
# MODEL_PATH = "best_model.h5"
# LABEL_MAP_PATH = "label_map.json"
# TREATMENT_PATH = "treatment_guide.json"
# TEMPLATES_DIR = "templates"
# STATIC_DIR = "static"
# # uploaded doc path you provided earlier (kept here for download endpoint)
# UPLOADED_DOC_PATH = "/mnt/data/b1f2a156-0bbc-4886-8c7f-30f0a00062aa.docx"

# app = FastAPI(title="Plant Disease Detector with Grad-CAM")

# # Allow CORS for local dev
# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["*"],
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# # mount static and templates
# if not os.path.exists(STATIC_DIR):
#     os.makedirs(STATIC_DIR, exist_ok=True)
# app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
# templates = Jinja2Templates(directory="templates")


# # load model
# if not os.path.exists(MODEL_PATH):
#     raise FileNotFoundError(f"Model not found at {MODEL_PATH}")
# model = load_model(MODEL_PATH)
# # ensure model built (call once)
# try:
#     model(np.zeros((1,225,225,3), dtype=np.float32))
# except Exception:
#     pass

# # load label map (index->label or invert label->index)
# if os.path.exists(LABEL_MAP_PATH):
#     with open(LABEL_MAP_PATH, "r") as f:
#         labels = json.load(f)
#     if all(str(k).isdigit() for k in labels.keys()):
#         label_map: Dict[int, str] = {int(k): labels[k] for k in labels}
#     else:
#         label_map = {v: k for k, v in labels.items()}
# else:
#     # fallback label map (ensure this has the labels your model predicts)
#     label_map = {0: "Healthy", 1: "Powdery", 2: "Rust"}

# # load treatment guides (per-disease, per-language)
# if os.path.exists(TREATMENT_PATH):
#     with open(TREATMENT_PATH, "r", encoding="utf-8") as f:
#         TREATMENT = json.load(f)
# else:
#     TREATMENT = {}

# # detect last conv layer
# def detect_last_conv_layer(m):
#     for layer in reversed(m.layers):
#         if isinstance(layer, Conv2D):
#             return layer.name
#         name = getattr(layer, "name", "").lower()
#         if "conv" in name:
#             return layer.name
#     raise RuntimeError("No conv layer found in model")

# LAST_CONV = detect_last_conv_layer(model)
# print("Using last conv layer:", LAST_CONV)

# # ROUTES ------------------------------------------------

# @app.get("/", response_class=HTMLResponse)
# async def read_index(request: Request):
#     """Render templates/index.html (frontend)."""
#     return templates.TemplateResponse("index.html", {"request": request})


# @app.post("/predict")
# async def predict(file: UploadFile = File(...), request: Request = None):
#     """
#     Accepts multipart/form-data with 'file' and optional 'lang' field.
#     Returns:
#       {
#         "disease": <label>,
#         "confidence": <float>,
#         "treatment": { "summary": "...", "steps": [...] },        # treatment for requested lang (or English fallback)
#         "treatment_multi": { "en": {...}, "hi": {...}, "te": {...} },  # all languages available for this disease
#         "gradcam_base64": "....",
#         "last_conv": "<layer name>"
#       }
#     """
#     # Read file bytes
#     contents = await file.read()
#     pil_img = Image.open(BytesIO(contents)).convert("RGB")

#     # Read optional lang from multipart form (if present)
#     lang = "en"
#     try:
#         form = await request.form()
#         if "lang" in form:
#             lang = form.get("lang") or "en"
#     except Exception:
#         lang = "en"

#     x = preprocess_pil(pil_img, target_size=(225,225))
#     preds = model.predict(x)
#     pred_idx = int(np.argmax(preds[0]))
#     conf = float(np.max(preds[0]))
#     predicted_label = label_map.get(pred_idx, str(pred_idx))

#     # Grad-CAM
#     heatmap = make_gradcam_heatmap(x, model, LAST_CONV, pred_index=pred_idx)
#     overlay = overlay_heatmap(pil_img, heatmap, alpha=0.45)
#     gradcam_b64 = pil_to_base64(overlay, fmt="JPEG")

#     # Get treatment info for predicted label
#     disease_data = TREATMENT.get(predicted_label, {})

#     # treatment_multi: include all language packs available for this disease (if any)
#     treatment_multi = {}
#     if isinstance(disease_data, dict) and disease_data:
#         # assume disease_data structure like: { "en": {"summary":.., "steps":[..]}, "hi": {...}, ... }
#         treatment_multi = disease_data
#     else:
#         # no disease-specific content found
#         treatment_multi = {}

#     # select treatment for requested lang (fallback to en or empty)
#     treatment = treatment_multi.get(lang) or treatment_multi.get("en") or {}


#     return JSONResponse({
#         "disease": predicted_label,
#         "confidence": round(conf, 4),
#         "treatment": treatment,
#         "treatment_multi": treatment_multi,
#         # "pesticides": pesticides_list,
#         "gradcam_base64": gradcam_b64,
#         "last_conv": LAST_CONV

#     })


# @app.get("/download_uploaded_doc")
# async def download_uploaded_doc():
#     """Serve the uploaded docx from its local path."""
#     if not os.path.exists(UPLOADED_DOC_PATH):
#         return JSONResponse({"error": "Uploaded doc not found."}, status_code=404)
#     return FileResponse(UPLOADED_DOC_PATH,
#                         media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
#                         filename=os.path.basename(UPLOADED_DOC_PATH))

# @app.get("/health")
# async def health():
#     return {"status": "ok", "model_loaded": True}

# # Run server (for local dev)
# if __name__ == "__main__":
#     uvicorn.run("api:app", host="0.0.0.0", port=8000, reload=True)












"""
FastAPI app: serves index.html, static files, /predict endpoint (model + Grad-CAM),
and /download_uploaded_doc for the uploaded docx you provided.
"""

import os
import json
from io import BytesIO
from typing import Dict

import numpy as np
from PIL import Image

from fastapi import FastAPI, UploadFile, File, Request
from fastapi.responses import JSONResponse, HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware

import uvicorn
import tensorflow as tf
from tensorflow.keras.models import load_model  # type: ignore
from tensorflow.keras.layers import Conv2D  # type: ignore

import gdown  # <-- NEW

# Grad-CAM utilities (must be in same folder)
from gradcam_utils import preprocess_pil, make_gradcam_heatmap, overlay_heatmap, pil_to_base64

# CONFIG
MODEL_PATH = "best_model.h5"
# Google Drive link for the model
DRIVE_URL = "https://drive.google.com/file/d/1RpO4Ct47TkSrDaJpq4A04JLsKPXzGCjJ/view?usp=sharing"

LABEL_MAP_PATH = "label_map.json"
TREATMENT_PATH = "treatment_guide.json"
TEMPLATES_DIR = "templates"
STATIC_DIR = "static"
# uploaded doc path you provided earlier (kept here for download endpoint)
UPLOADED_DOC_PATH = "/mnt/data/b1f2a156-0bbc-4886-8c7f-30f0a00062aa.docx"

app = FastAPI(title="Plant Disease Detector with Grad-CAM")

# Allow CORS for local dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# mount static and templates
if not os.path.exists(STATIC_DIR):
    os.makedirs(STATIC_DIR, exist_ok=True)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
templates = Jinja2Templates(directory="templates")

# -------- MODEL DOWNLOAD + LOAD --------

# Convert Google Drive share link to direct download link
if "drive.google.com" in DRIVE_URL and "/d/" in DRIVE_URL:
    file_id = DRIVE_URL.split("/d/")[1].split("/")[0]
    DOWNLOAD_URL = f"https://drive.google.com/uc?id={file_id}"
else:
    DOWNLOAD_URL = DRIVE_URL

# Download the model if it does not exist locally
if not os.path.exists(MODEL_PATH):
    print("best_model.h5 not found locally. Downloading from Google Drive...")
    gdown.download(DOWNLOAD_URL, MODEL_PATH, quiet=False)

# load model
if not os.path.exists(MODEL_PATH):
    raise FileNotFoundError(f"Model not found at {MODEL_PATH} even after download attempt.")
model = load_model(MODEL_PATH)
# ensure model built (call once)
try:
    model(np.zeros((1, 225, 225, 3), dtype=np.float32))
except Exception:
    pass

# load label map (index->label or invert label->index)
if os.path.exists(LABEL_MAP_PATH):
    with open(LABEL_MAP_PATH, "r") as f:
        labels = json.load(f)
    if all(str(k).isdigit() for k in labels.keys()):
        label_map: Dict[int, str] = {int(k): labels[k] for k in labels}
    else:
        label_map = {v: k for k, v in labels.items()}
else:
    # fallback label map (ensure this has the labels your model predicts)
    label_map = {0: "Healthy", 1: "Powdery", 2: "Rust"}

# load treatment guides (per-disease, per-language)
if os.path.exists(TREATMENT_PATH):
    with open(TREATMENT_PATH, "r", encoding="utf-8") as f:
        TREATMENT = json.load(f)
else:
    TREATMENT = {}

# detect last conv layer
def detect_last_conv_layer(m):
    for layer in reversed(m.layers):
        if isinstance(layer, Conv2D):
            return layer.name
        name = getattr(layer, "name", "").lower()
        if "conv" in name:
            return layer.name
    raise RuntimeError("No conv layer found in model")


LAST_CONV = detect_last_conv_layer(model)
print("Using last conv layer:", LAST_CONV)

# ROUTES ------------------------------------------------

@app.get("/", response_class=HTMLResponse)
async def read_index(request: Request):
    """Render templates/index.html (frontend)."""
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/predict")
async def predict(file: UploadFile = File(...), request: Request = None):
    """
    Accepts multipart/form-data with 'file' and optional 'lang' field.
    Returns:
      {
        "disease": <label>,
        "confidence": <float>,
        "treatment": { "summary": "...", "steps": [...] },        # treatment for requested lang (or English fallback)
        "treatment_multi": { "en": {...}, "hi": {...}, "te": {...} },  # all languages available for this disease
        "gradcam_base64": "....",
        "last_conv": "<layer name>"
      }
    """
    # Read file bytes
    contents = await file.read()
    pil_img = Image.open(BytesIO(contents)).convert("RGB")

    # Read optional lang from multipart form (if present)
    lang = "en"
    try:
        form = await request.form()
        if "lang" in form:
            lang = form.get("lang") or "en"
    except Exception:
        lang = "en"

    x = preprocess_pil(pil_img, target_size=(225, 225))
    preds = model.predict(x)
    pred_idx = int(np.argmax(preds[0]))
    conf = float(np.max(preds[0]))
    predicted_label = label_map.get(pred_idx, str(pred_idx))

    # Grad-CAM
    heatmap = make_gradcam_heatmap(x, model, LAST_CONV, pred_index=pred_idx)
    overlay = overlay_heatmap(pil_img, heatmap, alpha=0.45)
    gradcam_b64 = pil_to_base64(overlay, fmt="JPEG")

    # Get treatment info for predicted label
    disease_data = TREATMENT.get(predicted_label, {})

    # treatment_multi: include all language packs available for this disease (if any)
    treatment_multi = {}
    if isinstance(disease_data, dict) and disease_data:
        # assume disease_data structure like: { "en": {"summary":.., "steps":[..]}, "hi": {...}, ... }
        treatment_multi = disease_data
    else:
        # no disease-specific content found
        treatment_multi = {}

    # select treatment for requested lang (fallback to en or empty)
    treatment = treatment_multi.get(lang) or treatment_multi.get("en") or {}

    return JSONResponse(
        {
            "disease": predicted_label,
            "confidence": round(conf, 4),
            "treatment": treatment,
            "treatment_multi": treatment_multi,
            # "pesticides": pesticides_list,
            "gradcam_base64": gradcam_b64,
            "last_conv": LAST_CONV,
        }
    )


@app.get("/download_uploaded_doc")
async def download_uploaded_doc():
    """Serve the uploaded docx from its local path."""
    if not os.path.exists(UPLOADED_DOC_PATH):
        return JSONResponse({"error": "Uploaded doc not found."}, status_code=404)
    return FileResponse(
        UPLOADED_DOC_PATH,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=os.path.basename(UPLOADED_DOC_PATH),
    )


@app.get("/health")
async def health():
    return {"status": "ok", "model_loaded": True}


# Run server (for local dev)
if __name__ == "__main__":
    uvicorn.run("api:app", host="0.0.0.0", port=8000, reload=True)
