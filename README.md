# RoadGuard AI – AI-Based Pothole & Crack Detection

An AI-powered road damage detection and reporting system that identifies potholes and road cracks using computer vision and instance segmentation.

RoadGuard AI uses a fine-tuned YOLOv8 segmentation model to detect road damage, generate segmentation masks, classify damage severity, and submit GPS-tagged reports to an interactive dashboard.

The objective is to support faster road condition monitoring and help identify locations that may require maintenance.

---

## 1. Key Features

- **AI-Based Detection:** Detects potholes and road cracks.
- **Instance Segmentation:** Generates segmentation masks over detected road damage.
- **Image Upload:** Allows users to upload road images for analysis.
- **Live Camera Detection:** Supports real-time camera-based detection.
- **GPS Integration:** Attaches geographic coordinates to submitted reports.
- **Severity Classification:** Classifies damage as Minor, Moderate, or Severe.
- **Duplicate Report Prevention:** Filters duplicate reports using damage type, time, and geographic distance.
- **Interactive Dashboard:** Displays submitted reports and road damage statistics.
- **Map Visualization:** Displays reported damage locations using interactive map markers and popups.

---

## 2. Technology Stack

| Component | Technology |
|---|---|
| Programming Languages | Python, JavaScript |
| Frontend | React, Vite |
| Backend | FastAPI |
| AI Model | YOLOv8s-seg |
| Computer Vision | Ultralytics, OpenCV |
| Database | SQLite |
| Maps & Location | GPS, Interactive Map |
| Deployment | Render |
| Development Tools | VS Code, Git, GitHub, Google Colab |

---

## 3. Machine Learning Model

The project uses a YOLOv8s-seg model initialized with pretrained YOLOv8 weights and fine-tuned on a combined pothole and crack dataset.

### Model Configuration

| Parameter | Configuration |
|---|---|
| Model | YOLOv8s-seg |
| Task | Instance Segmentation |
| Classes | Pothole, Crack |
| Image Size | 640 × 640 |
| Training Epochs | 50 |
| Batch Size | 8 |
| Optimizer | AdamW |
| Training Environment | Google Colab |
| GPU | NVIDIA Tesla T4 |

### Dataset Summary

| Dataset Split | Number of Images |
|---|---:|
| Training | 800 |
| Validation | 200 |
| Testing | 317 |
| **Total** | **1,317** |

The dataset contains road images annotated for potholes and cracks. Dataset sources and their respective licences should be documented according to the original dataset records.

### Test Evaluation Results

The model was evaluated using mask-based Mean Average Precision (mAP).

| Class | Mask mAP@50 | Mask mAP@50–95 |
|---|---:|---:|
| Pothole | 89.63% | 63.01% |
| Crack | 28.00% | 9.26% |
| **Overall** | **58.81%** | **36.14%** |

**Performance Analysis:**

- The model demonstrates stronger segmentation performance for potholes.
- Crack detection performance is comparatively lower.
- Further improvements can be achieved through additional annotated crack images, annotation refinement, and model tuning.

The test evaluation recorded approximately **11.3 ms inference time per image** on an NVIDIA Tesla T4 GPU. This represents model inference time and should not be interpreted as measured live-camera application FPS.

---

## 4. Application Workflow

1. The user opens the RoadGuard AI application.
2. The user uploads a road image or starts the live camera.
3. The image is processed by the FastAPI backend using the trained YOLOv8 segmentation model.
4. The application displays detected road damage with segmentation masks.
5. The system determines the damage category and severity.
6. The user can submit a road damage report with GPS coordinates.
7. The backend stores submitted reports in an SQLite database.
8. Duplicate reports are filtered using configured time and geographic-distance criteria.
9. The interactive dashboard displays submitted reports and their locations on a map.

---

## 5. Project Structure

```text
pothole-crack-detection/
│
├── backend/
│   ├── main.py
│   └── database.py
│
├── frontend/
│   └── React + Vite application
│
├── model/
│   └── best.pt
│
├── training/
│   ├── evidence/
│   ├── training_report.md
│   └── road_test_log.md
│
├── requirements.txt
└── README.md
```

---

## 6. Installation and Setup

### Prerequisites

Make sure the following are installed:

- Python
- Node.js and npm
- Git

### Step 1: Clone the Repository

```bash
git clone https://github.com/divyasontakke/pothole-crack-detection.git

cd pothole-crack-detection
```

### Step 2: Set Up the Python Environment

```powershell
python -m venv venv

.\venv\Scripts\Activate.ps1

pip install -r requirements.txt
```

### Step 3: Ensure the Trained Model Is Available

Place the trained model at:

```text
model/best.pt
```

The trained model file is required for AI inference.

### Step 4: Start the Backend

From the project root directory, run:

```powershell
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

The backend API will be available locally at:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

### Step 5: Start the Frontend

Open another terminal:

```powershell
cd frontend

npm install

npm run dev
```

Open the local URL displayed by Vite in your browser.

---

## 7. Live Application & Repository

| Resource | Link |
|---|---|
| **Live Frontend** | https://roadguard-ai-gvyc.onrender.com |
| **Live Backend API** | https://roadguard-ai-backend-2en7.onrender.com |
| **Backend API Documentation** | https://roadguard-ai-backend-2en7.onrender.com/docs |
| **GitHub Repository** | https://github.com/divyasontakke/pothole-crack-detection |

The frontend and backend are deployed on Render.

*Note: The backend uses Render's free hosting service, which may take some time to respond after periods of inactivity.*

---

## 8. Testing and Evaluation

The following application features have been tested:

- Image-based pothole and crack detection.
- Segmentation mask generation.
- Live camera detection.
- GPS-based report submission.
- Severity classification.
- Duplicate report prevention.
- Dashboard report display.
- Interactive map markers and popups.
- Visibility of multiple reports at nearby locations.

### Real-World Road Testing

A physical road test covering at least 500 metres is still pending.

Therefore, real-world detection counts, missed detections, and false alerts have not yet been reported.

These measurements will be documented after completing the physical road test.

---

## 9. Limitations

- Crack segmentation performance is lower than pothole segmentation performance.
- Real-world road testing is pending.
- Model performance may vary depending on lighting, camera quality, road conditions, and image quality.
- The free hosting service may experience delays after periods of inactivity.
- SQLite storage on the hosted backend may not provide permanent persistence across service restarts or redeployments.

---

## 10. Future Improvements

- Improve crack detection using additional annotated training images.
- Conduct extensive real-world road testing.
- Introduce offline detection capabilities.
- Implement automatic face and number-plate blurring.
- Improve mobile responsiveness and application performance.
- Build a larger road health monitoring database.
- Explore permanent backend hosting and persistent database storage.

---

## 11. Training Evidence

Training and evaluation evidence is maintained in the `training/evidence/` directory.

The evidence includes:

- Training results graph.
- Confusion matrix.
- Mask precision-recall curves.
- Mask F1 curves.
- Validation prediction images.
- Training configuration (`args.yaml`).
- Training results (`results.csv`).

The detailed training report is available at:

```text
training/training_report.md
```

---

## 12. Demo Video

**RoadGuard AI – Live Demonstration**

[Add your Google Drive or YouTube demo video link here after recording.]

The demonstration will showcase:

- Live camera-based pothole and crack detection.
- Segmentation masks.
- GPS-based report submission.
- Severity classification.
- Reports appearing on the interactive dashboard.
- Map markers and report details.

---

## Project Information

| Detail | Description |
|---|---|
| Project Name | RoadGuard AI |
| Project Title | AI-Based Pothole & Crack Detection |
| Model | YOLOv8s-seg |
| Detection Classes | Pothole, Crack |
| Backend | FastAPI |
| Frontend | React + Vite |
| Database | SQLite |

**Developed as an AI-based road damage detection and reporting project.**