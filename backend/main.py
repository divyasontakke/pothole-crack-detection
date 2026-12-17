
from pathlib import Path
from io import BytesIO
import time
import os

import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError

from pydantic import BaseModel, Field
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO

from backend.database import create_table, save_report, get_all_reports, find_duplicate_report


# ==========================================
# PROJECT PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = Path(
    os.getenv("MODEL_PATH", str(BASE_DIR / "model" / "best.pt"))
).expanduser()



# ==========================================
# INITIALIZE FASTAPI
# ==========================================

app = FastAPI(
    title="Pothole and Crack Detection API",
    description="Road damage detection using YOLOv8 segmentation",
    version="1.0.0"
)


# ==========================================
# CORS CONFIGURATION
# ==========================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


# ==========================================
# LOAD YOLO MODEL
# ==========================================

if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"Model not found: {MODEL_PATH}. "
        "Place best.pt inside the model folder."
    )

model = YOLO(str(MODEL_PATH))

# Initialize database table
create_table()


# ==========================================
# REPORT REQUEST MODEL
# ==========================================

class ReportRequest(BaseModel):
    damage_type: str = Field(min_length=1, max_length=30)
    severity: str = Field(min_length=1, max_length=30)

    confidence: float = Field(ge=0, le=1)

    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


# ==========================================
# HOME ROUTE
# ==========================================

@app.get("/")
def home():
    return {
        "message": "Pothole and Crack Detection API is running",
        "model": "YOLOv8s-seg",
        "classes": ["pothole", "crack"]
    }


# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": model is not None
    }


# ==========================================
# SEVERITY CALCULATION
# ==========================================

def calculate_severity(area_percent):
    """
    Calculate severity based on the percentage
    of the image covered by the damage mask.
    """

    if area_percent < 1:
        return "minor"

    elif area_percent < 5:
        return "moderate"

    return "severe"


# ==========================================
# COMMON IMAGE PREDICTION FUNCTION
# ==========================================

def process_image(image_array):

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

            # Class and confidence
            class_id = int(result.boxes.cls[i].item())
            class_name = model.names[class_id]
            confidence = float(result.boxes.conf[i].item())

            # Bounding box coordinates
            x1, y1, x2, y2 = (
                result.boxes.xyxy[i].cpu().numpy().tolist()
            )

            # Segmentation polygon
            polygon = result.masks.xy[i].tolist()

            # Calculate segmentation mask area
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

    return {
        "image_width": width,
        "image_height": height,
        "total_detections": len(detections),
        "inference_time_ms": round(inference_time, 2),
        "detections": detections
    }


# ==========================================
# IMAGE READING FUNCTION
# ==========================================

async def read_uploaded_image(file: UploadFile):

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
        return np.array(image)

    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="Unable to read the uploaded image."
        )

    finally:
        await file.close()


# ==========================================
# IMAGE PREDICTION API
# ==========================================

@app.post("/predict")
async def predict(file: UploadFile = File(...)):

    image_array = await read_uploaded_image(file)

    result = process_image(image_array)

    return {
        "filename": file.filename,
        **result
    }


# ==========================================
# LIVE CAMERA FRAME PREDICTION API
# ==========================================

@app.post("/predict-frame")
async def predict_frame(file: UploadFile = File(...)):

    image_array = await read_uploaded_image(file)

    return process_image(image_array)


# ==========================================
# CREATE ROAD DAMAGE REPORT
# ==========================================


@app.post("/reports")
def create_report(report: ReportRequest):

    damage_type = report.damage_type.strip().lower()
    severity = report.severity.strip().lower()

    # Validate damage type
    if damage_type not in ["pothole", "crack"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid damage type."
        )

    # Validate severity
    if severity not in ["minor", "moderate", "severe"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid severity."
        )

    # Check for duplicate report
    duplicate = find_duplicate_report(
        damage_type=damage_type,
        latitude=report.latitude,
        longitude=report.longitude
    )

    if duplicate:
        return {
            "message": "Duplicate report skipped.",
            "duplicate": True,
            "existing_report_id": duplicate["report_id"],
            "distance_metres": duplicate["distance_metres"]
        }

    # Save only if not duplicate
    report_id = save_report(
        damage_type=damage_type,
        severity=severity,
        confidence=report.confidence,
        latitude=report.latitude,
        longitude=report.longitude
    )

    return {
        "message": "Road damage report saved successfully.",
        "duplicate": False,
        "report_id": report_id
    }



# ==========================================
# FETCH ALL ROAD DAMAGE REPORTS
# ==========================================

@app.get("/reports")
def list_reports():

    reports = get_all_reports()

    return {
        "total_reports": len(reports),
        "reports": reports
    }
