\# RoadGuard AI – AI-Based Pothole \& Crack Detection



\## 1. Project Overview



RoadGuard AI is an AI-powered road damage detection and reporting system designed to identify potholes and road cracks using computer vision.



The system uses a YOLOv8 segmentation model to detect road damage, generate segmentation masks, classify damage severity, and submit GPS-tagged reports to a dashboard.



The objective is to support faster road condition monitoring and help identify areas that may require maintenance.



\## 2. Key Features



\- \*\*AI-based detection:\*\* Detects potholes and cracks.

\- \*\*Instance segmentation:\*\* Displays segmentation masks over detected road damage.

\- \*\*Image upload:\*\* Allows users to upload road images for analysis.

\- \*\*Live camera detection:\*\* Supports real-time camera-based detection.

\- \*\*GPS integration:\*\* Attaches location coordinates to submitted reports.

\- \*\*Severity classification:\*\* Classifies detected damage as minor, moderate, or severe.

\- \*\*Duplicate prevention:\*\* Avoids duplicate reports using damage type, time, and geographic distance.

\- \*\*Interactive dashboard:\*\* Displays submitted reports and road damage statistics.

\- \*\*Map visualization:\*\* Shows reported damage locations with interactive markers.



\## 3. Technology Stack



| Component | Technology |

|---|---|

| Programming language | Python, JavaScript |

| Frontend | React, Vite |

| Backend | FastAPI |

| AI model | YOLOv8s-seg |

| Computer vision | Ultralytics, OpenCV |

| Database | SQLite |

| Map and location | GPS and interactive map |

| Deployment | Render, Cloudflare Tunnel |

| Development tools | VS Code, Git, GitHub, Google Colab |



\## 4. Machine Learning Model



The project uses a YOLOv8s-seg segmentation model initialized with pretrained YOLOv8 weights and fine-tuned on a combined pothole and crack dataset.



\*\*Model configuration:\*\*

\- Model: YOLOv8s-seg

\- Task: Instance segmentation

\- Classes: Pothole and Crack

\- Image size: 640 × 640

\- Training epochs: 50

\- Batch size: 8

\- Optimizer: AdamW

\- Training environment: Google Colab

\- GPU: NVIDIA Tesla T4



\### Dataset Summary



| Split | Images |

|---|---:|

| Training | 800 |

| Validation | 200 |

| Testing | 317 |

| \*\*Total\*\* | \*\*1,317\*\* |



The dataset contains images of potholes and road cracks. Dataset sources and their respective licences should be documented according to the original dataset records.



\### Test Results



| Class | Mask mAP@50 | Mask mAP@50–95 |

|---|---:|---:|

| Pothole | 89.63% | 63.01% |

| Crack | 28.00% | 9.26% |

| \*\*Overall\*\* | \*\*58.81%\*\* | \*\*36.14%\*\* |



The model performs better on pothole detection than crack detection. Crack segmentation requires further improvement through additional training images, annotation refinement, and model tuning.



The test evaluation recorded approximately 11.3 ms inference time per image on an NVIDIA Tesla T4. This is model inference time, not a measured live-camera application FPS.



\## 5. Application Workflow



1\. The user opens RoadGuard AI.

2\. The user uploads a road image or uses the live camera.

3\. The backend processes the image using the trained YOLOv8 segmentation model.

4\. The application displays detected damage and segmentation masks.

5\. The system determines the damage category and severity.

6\. The user can submit a road damage report with GPS coordinates.

7\. The backend stores reports in SQLite.

8\. Duplicate reports are filtered using the configured time and distance criteria.

9\. The dashboard displays reports and their locations on a map.



\## 6. Project Structure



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

│   ├── training\_report.md

│   └── road\_test\_log.md

│

├── requirements.txt

└── README.md

```



\## 7. Installation and Setup



\### Prerequisites



\- Python installed

\- Node.js and npm installed

\- Git installed



\### Step 1: Clone the repository



```bash

git clone https://github.com/divyasontakke/pothole-crack-detection.git

cd pothole-crack-detection

```



\### Step 2: Set up the Python environment



```powershell

python -m venv venv

.\\venv\\Scripts\\Activate.ps1

pip install -r requirements.txt

```



\### Step 3: Ensure the trained model is available



Place the trained model at:



```text

model/best.pt

```



The trained model file is required to run AI inference.



\### Step 4: Start the backend



```powershell

uvicorn backend.main:app --host 0.0.0.0 --port 8000

```



The backend API will be available locally at:



```text

http://127.0.0.1:8000

```



\### Step 5: Start the frontend



Open another terminal:



```powershell

cd frontend

npm install

npm run dev

```



Open the local URL displayed by Vite in your browser.



\## 8. Live Application



\*\*Live frontend:\*\*  

https://roadguard-ai-gvyc.onrender.com



\*\*GitHub repository:\*\*  

https://github.com/divyasontakke/pothole-crack-detection



Note: The current backend is hosted on the development laptop and exposed through a Cloudflare Quick Tunnel. The laptop, backend server, and tunnel must remain running for the deployed frontend to access the backend. The tunnel URL may change when restarted.



\## 9. Testing and Evaluation



The following application features have been tested:



\- Image-based damage detection.

\- Segmentation mask generation.

\- Live camera detection.

\- GPS-based report submission.

\- Duplicate report prevention.

\- Dashboard report display.

\- Map markers and marker popups.



\*\*Real-world road testing:\*\* A 500-metre physical road test has not yet been conducted. Therefore, real-world detection counts, missed detections, and false alerts have not been reported.



\## 10. Limitations



\- Crack segmentation performance is lower than pothole segmentation performance.

\- Backend availability currently depends on the development laptop and temporary tunnel.

\- Real-world road testing is pending.

\- Model performance may vary with lighting, camera quality, road conditions, and image quality.



\## 11. Future Improvements



\- Improve crack detection using more annotated training images.

\- Conduct extensive real-world road testing.

\- Deploy the backend on a permanent hosting service.

\- Add offline detection capabilities.

\- Introduce automatic face and number-plate blurring.

\- Improve mobile responsiveness and application performance.

\- Build a larger road health monitoring database.



\## 12. Training Evidence



Training and evaluation evidence is available in the `training/evidence/` directory.



It includes:

\- Training results graph.

\- Confusion matrix.

\- Mask precision-recall curves.

\- Mask F1 curves.

\- Validation prediction images.

\- Training configuration and results CSV.



The detailed training report is available at `training/training\_report.md`.



\---



\*\*Project:\*\* RoadGuard AI – AI-Based Pothole \& Crack Detection  

\*\*Model:\*\* YOLOv8s-seg  

\*\*Classes:\*\* Pothole, Crack

