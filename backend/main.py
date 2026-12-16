
from pathlib import Path
from io import BytesIO
import time

import cv2
import numpy as np
from PIL import Image
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO


# Project paths
BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "model" / "best.pt"

# Initialize FastAPI
app = FastAPI(
    title="Pothole and Crack Detection API",
    description="Road damage detection using YOLOv8 segmentation",
    version="1.0.0"
)

# Allow frontend communication during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load trained model
if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"Model not found: {MODEL_PATH}. "
        "Place best.pt inside the model folder."
    )

model = YOLO(str(MODEL_PATH))


@app.get("/")
def home():
    return {
        "message": "Pothole and Crack Detection API is running",
        "model": "YOLOv8s-seg",
        "classes": ["pothole", "crack"]
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": True
    }


def calculate_severity(area_percent):
    """
    Initial severity rules based on the percentage
    of the image covered by the detected mask.

    These thresholds can be calibrated during road testing.
    """
    if area_percent < 1:
        return "minor"
    elif area_percent < 5:
        return "moderate"
    else:
        return "severe"


@app.post("/predict")
async def predict(file: UploadFile = File(...)):

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid image."
        )

    contents = await file.read()

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty."
        )

    try:
        image = Image.open(BytesIO(contents)).convert("RGB")
        image_array = np.array(image)
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read the uploaded image."
        )

    height, width = image_array.shape[:2]

    start_time = time.perf_counter()

    results = model.predict(
        source=image_array,
        imgsz=416,
        conf=0.25,
        verbose=False
    )

    inference_time = (time.perf_counter() - start_time) * 1000

    result = results[0]
    detections = []

    if result.boxes is not None and result.masks is not None:

        for i in range(len(result.boxes)):

            class_id = int(result.boxes.cls[i].item())
            class_name = model.names[class_id]
            confidence = float(result.boxes.conf[i].item())

            # Bounding box coordinates
            x1, y1, x2, y2 = (
                result.boxes.xyxy[i].cpu().numpy().tolist()
            )

            # Segmentation polygon
            polygon = result.masks.xy[i].tolist()

            # Calculate mask area in original image dimensions
            mask = result.masks.data[i].cpu().numpy()

            resized_mask = cv2.resize(
                mask.astype(np.uint8),
                (width, height),
                interpolation=cv2.INTER_NEAREST
            )

            mask_area = int(np.count_nonzero(resized_mask))
            image_area = width * height

            area_percent = (mask_area / image_area) * 100

            severity = calculate_severity(area_percent)

            detections.append({
                "class": class_name,
                "confidence": round(confidence, 4),
                "bounding_box": {
                    "x1": round(x1, 2),
                    "y1": round(y1, 2),
                    "x2": round(x2, 2),
                    "y2": round(y2, 2)
                },
                "mask_polygon": polygon,
                "mask_area_pixels": mask_area,
                "mask_area_percent": round(area_percent, 4),
                "severity": severity
            })


@app.post("/predict-frame")
async def predict_frame(file: UploadFile = File(...)):

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="Please send a valid camera frame."
        )

    contents = await file.read()

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Camera frame is empty."
        )

    try:
        image = Image.open(BytesIO(contents)).convert("RGB")
        image_array = np.array(image)
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read camera frame."
        )

    height, width = image_array.shape[:2]

    start_time = time.perf_counter()

    results = model.predict(
        source=image_array,
        imgsz=416,
        conf=0.25,
        verbose=False
    )

    inference_time = (time.perf_counter() - start_time) * 1000

    result = results[0]
    detections = []

    if result.boxes is not None and result.masks is not None:

        for i in range(len(result.boxes)):

            class_id = int(result.boxes.cls[i].item())
            class_name = model.names[class_id]
            confidence = float(result.boxes.conf[i].item())

            x1, y1, x2, y2 = (
                result.boxes.xyxy[i].cpu().numpy().tolist()
            )

            polygon = result.masks.xy[i].tolist()

            mask = result.masks.data[i].cpu().numpy()

            resized_mask = cv2.resize(
                mask.astype(np.uint8),
                (width, height),
                interpolation=cv2.INTER_NEAREST
            )

            mask_area = int(np.count_nonzero(resized_mask))
            area_percent = (mask_area / (width * height)) * 100

            detections.append({
                "class": class_name,
                "confidence": round(confidence, 4),
                "bounding_box": {
                    "x1": round(x1, 2),
                    "y1": round(y1, 2),
                    "x2": round(x2, 2),
                    "y2": round(y2, 2)
                },
                "mask_polygon": polygon,
                "mask_area_pixels": mask_area,
                "mask_area_percent": round(area_percent, 4),
                "severity": calculate_severity(area_percent)
            })

    return {
        "image_width": width,
        "image_height": height,
        "total_detections": len(detections),
        "inference_time_ms": round(inference_time, 2),
        "detections": detections
    }

