
import { useState, useRef, useEffect } from "react";
import MapDashboard from "./MapDashboard";
import "./App.css";
const API_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

function App() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Camera states
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraDetections, setCameraDetections] = useState([]);
  const [cameraInferenceTime, setCameraInferenceTime] = useState(0);
  const [cameraFps, setCameraFps] = useState(0);

  // Report states
  const [reporting, setReporting] = useState(false);
  const [reportMessage, setReportMessage] = useState("");
  const [reportError, setReportError] = useState("");

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const cameraActiveRef = useRef(false);

  // Handle image selection
  const handleFileChange = (event) => {
    const selectedFile = event.target.files[0];

    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
    setResult(null);
    setError("");
  };

  // Predict uploaded image
  const handlePredict = async () => {
    if (!file) {
      setError("Please upload a road image first.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${API_URL}/predict`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Prediction failed.");
      }

      setResult(data);
    } catch (err) {
      setError(
        err.message ||
          "Unable to connect to the backend. Check whether FastAPI is running."
      );
    } finally {
      setLoading(false);
    }
  };

  // Download annotated image
  const handleDownload = async () => {
    if (!preview || !result) return;

    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = result.image_width;
      canvas.height = result.image_height;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

      result.detections.forEach((detection) => {
        const points = detection.mask_polygon;

        if (!points || points.length < 3) return;

        const color =
          detection.class.toLowerCase() === "pothole"
            ? "#ff3030"
            : "#ff9900";

        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);

        points.slice(1).forEach(([x, y]) => {
          ctx.lineTo(x, y);
        });

        ctx.closePath();
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.45;
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      const link = document.createElement("a");
      link.download = "road-damage-detection.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
    };

    image.src = preview;
  };

  // Get the current GPS location
  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(
          new Error("GPS location is not supported by this browser.")
        );
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          let message = "Unable to get your GPS location.";

          if (error.code === 1) {
            message =
              "Location permission denied. Please allow location access.";
          } else if (error.code === 2) {
            message = "GPS location is unavailable.";
          } else if (error.code === 3) {
            message = "GPS request timed out. Please try again.";
          }

          reject(new Error(message));
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );
    });
  };


// Submit camera detections as road-damage reports
const handleReportCameraDetections = async () => {
  if (cameraDetections.length === 0) {
    setReportError("No road damage detected to report.");
    return;
  }

  setReporting(true);
  setReportMessage("");
  setReportError("");

  let successfulReports = 0;

  try {
    // Get the device's current GPS coordinates
    const location = await getCurrentLocation();

    // Submit each detected damage separately
    for (const detection of cameraDetections) {
      const response = await fetch(`${API_URL}/reports`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          damage_type: detection.class.toLowerCase(),
          severity: detection.severity.toLowerCase(),
          confidence: detection.confidence,
          latitude: location.latitude,
          longitude: location.longitude,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || "Failed to submit a report."
        );
      }

      successfulReports++;
    }

    setReportMessage(
      `${successfulReports} road-damage report(s) submitted successfully!`
    );

  } catch (error) {
    if (successfulReports > 0) {
      setReportMessage(
        `${successfulReports} report(s) were saved before an error occurred.`
      );
    }

    setReportError(
      error.message || "Unable to submit damage report."
    );

  } finally {
    setReporting(false);
  }
};


// Submit browser-uploaded detections as road-damage reports
const handleReportUploadedDetections = async () => {
  if (!result || !result.detections || result.detections.length === 0) {
    setReportError("No road damage detected to report.");
    return;
  }

  setReporting(true);
  setReportMessage("");
  setReportError("");

  let successfulReports = 0;

  try {
    // Get current GPS coordinates
    const location = await getCurrentLocation();

    // Submit each detected pothole or crack
    for (const detection of result.detections) {
      const response = await fetch(`${API_URL}/reports`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          damage_type: detection.class.toLowerCase(),
          severity: detection.severity.toLowerCase(),
          confidence: detection.confidence,
          latitude: location.latitude,
          longitude: location.longitude,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.detail || "Failed to submit a report.");
      }

      successfulReports++;
    }

    setReportMessage(
      `${successfulReports} road-damage report(s) submitted successfully!`
    );

  } catch (error) {
    setReportError(
      error.message || "Unable to submit damage report."
    );
  } finally {
    setReporting(false);
  }
};



  // Start camera
  const startCamera = async () => {
    try {
      setCameraError("");
      setReportMessage("");
      setReportError("");

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera access requires localhost or HTTPS.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      cameraActiveRef.current = true;
      setCameraActive(true);
    } catch (error) {
      setCameraError(
        error.message || "Unable to access camera. Please check permissions."
      );
    }
  };

  // Stop camera
  const stopCamera = () => {
    cameraActiveRef.current = false;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setCameraActive(false);
    setCameraDetections([]);
    setCameraFps(0);
    setCameraInferenceTime(0);
  };

  // Process camera frames
  const processCameraFrames = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas) return;

    let frameCount = 0;
    let fpsStart = performance.now();

    while (cameraActiveRef.current) {
      try {
        if (video.readyState < 2 || !video.videoWidth) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          continue;
        }

        const scale = Math.min(1, 640 / video.videoWidth);
        const width = Math.round(video.videoWidth * scale);
        const height = Math.round(video.videoHeight * scale);

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");

        // Capture the current camera frame
        const frameCanvas = document.createElement("canvas");
        frameCanvas.width = width;
        frameCanvas.height = height;

        const frameContext = frameCanvas.getContext("2d");
        frameContext.drawImage(video, 0, 0, width, height);

        const blob = await new Promise((resolve) =>
          frameCanvas.toBlob(resolve, "image/jpeg", 0.75)
        );

        if (!blob) continue;

        const formData = new FormData();
        formData.append("file", blob, "camera-frame.jpg");

        const response = await fetch(
          `${API_URL}/predict-frame`,
          {
            method: "POST",
            body: formData,
          }
        );

        if (!response.ok) {
          throw new Error("Camera prediction request failed.");
        }

        const data = await response.json();

        // Draw detected segmentation masks
        ctx.clearRect(0, 0, width, height);

        data.detections.forEach((detection) => {
          const points = detection.mask_polygon;

          if (!points || points.length < 3) return;

          const color =
            detection.class.toLowerCase() === "pothole"
              ? "#ff3030"
              : "#ff9900";

          ctx.beginPath();
          ctx.moveTo(points[0][0], points[0][1]);

          points.slice(1).forEach(([x, y]) => {
            ctx.lineTo(x, y);
          });

          ctx.closePath();
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.45;
          ctx.fill();

          ctx.globalAlpha = 1;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.stroke();
        });

        setCameraDetections(data.detections);
        setCameraInferenceTime(data.inference_time_ms);

        frameCount++;

        const now = performance.now();

        if (now - fpsStart >= 1000) {
          setCameraFps(
            Number(
              ((frameCount * 1000) / (now - fpsStart)).toFixed(1)
            )
          );

          frameCount = 0;
          fpsStart = now;
        }
      } catch (error) {
        setCameraError(error.message || "Camera detection failed.");
        cameraActiveRef.current = false;
        break;
      }

      // Wait before processing the next frame
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  };

  // Start camera processing when camera becomes active
  useEffect(() => {
    if (!cameraActive) return;

    const video = videoRef.current;

    if (video && streamRef.current) {
      video.srcObject = streamRef.current;

      video.play()
        .then(() => processCameraFrames())
        .catch(() => {
          setCameraError("Unable to start camera preview.");
          stopCamera();
        });
    }

    return () => {
      cameraActiveRef.current = false;
    };
  }, [cameraActive]);

  // Cleanup camera when component unmounts
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <div className="app">
      <header className="navbar">
        <div className="brand">
          <span className="brand-icon">🛣️</span>
          <span>RoadGuard AI</span>
        </div>

        <span className="nav-label">
          Pothole & Crack Detection
        </span>
      </header>

      <main className="container">
        <section className="hero">
          <p className="eyebrow">
            AI-POWERED ROAD MONITORING
          </p>

          <h1>Road Damage Detection System</h1>

          <p className="subtitle">
            Detect potholes and road cracks using artificial intelligence
            and YOLOv8 segmentation.
          </p>
        </section>

        <MapDashboard />

        {/* LIVE ROAD DETECTION SECTION */}
        <section className="camera-card">
          <h2>Live Road Detection</h2>

          <p className="section-description">
            Use your device camera to detect potholes and cracks in real time.
          </p>

          <div className="camera-stage">
            <video
              ref={videoRef}
              className="camera-video"
              autoPlay
              muted
              playsInline
            />

            <canvas
              ref={canvasRef}
              className="camera-overlay"
            />

            {!cameraActive && (
              <div className="camera-placeholder">
                <span>📷</span>
                <p>Camera is currently stopped</p>
              </div>
            )}
          </div>

          <div className="camera-buttons">
            {!cameraActive ? (
              <button
                className="start-camera"
                onClick={startCamera}
              >
                Start Camera
              </button>
            ) : (
              <button
                className="stop-camera"
                onClick={stopCamera}
              >
                Stop Camera
              </button>
            )}
          </div>

          {cameraError && (
            <p className="error-message">{cameraError}</p>
          )}

          {cameraActive && (
            <div className="camera-stats">
              <div className="summary-item">
                <span>Processing FPS</span>
                <strong>{cameraFps}</strong>
              </div>

              <div className="summary-item">
                <span>Inference Time</span>
                <strong>{cameraInferenceTime} ms</strong>
              </div>

              <div className="summary-item">
                <span>Detections</span>
                <strong>{cameraDetections.length}</strong>
              </div>
            </div>
          )}

          {/* CAMERA DETECTION LIST */}
          {cameraDetections.length > 0 && (
            <>
              <div className="detection-list">
                {cameraDetections.map((detection, index) => (
                  <div className="detection-item" key={index}>
                    <div>
                      <h3>{detection.class}</h3>

                      <p>
                        Confidence:{" "}
                        {(detection.confidence * 100).toFixed(2)}%
                      </p>

                      <p>Severity: {detection.severity}</p>
                    </div>

                    <span className={`severity ${detection.severity}`}>
                      {detection.severity.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>

              {/* REPORT DETECTED DAMAGE BUTTON */}
              <div className="report-section">
                <button
                  className="report-button"
                  onClick={handleReportCameraDetections}
                  disabled={reporting}
                >
                  {reporting
                    ? "Submitting Reports..."
                    : "Report Detected Damage"}
                </button>
              </div>
            </>
          )}

          {/* REPORT SUCCESS MESSAGE */}
          {reportMessage && (
            <p className="report-success">
              {reportMessage}
            </p>
          )}

          {/* REPORT ERROR MESSAGE */}
          {reportError && (
            <p className="error-message">
              {reportError}
            </p>
          )}
        </section>

        {/* UPLOAD ROAD IMAGE SECTION */}
        <section className="upload-card">
          <h2>Upload Road Image</h2>

          <p className="section-description">
            Select a road image to identify potholes and cracks.
          </p>

          <label className="upload-area">
            <span className="upload-icon">📷</span>

            <strong>
              {file ? file.name : "Choose a road image"}
            </strong>

            <span>Click here to browse your files</span>

            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              hidden
            />
          </label>

          {preview && (
            <div className="preview-section">
              <h3>
                {result ? "Segmentation Results" : "Image Preview"}
              </h3>

              <div className="image-overlay-container">
                <img
                  src={preview}
                  alt="Selected road"
                  className="preview-image"
                />

                {result && (
                  <svg
                    className="segmentation-overlay"
                    viewBox={`0 0 ${result.image_width} ${result.image_height}`}
                    preserveAspectRatio="none"
                  >
                    {result.detections.map((detection, index) => {
                      const color =
                        detection.class.toLowerCase() === "pothole"
                          ? "#ff3030"
                          : "#ff9900";

                      return (
                        <polygon
                          key={index}
                          points={detection.mask_polygon
                            .map(
                              (point) =>
                                `${point[0]},${point[1]}`
                            )
                            .join(" ")}
                          fill={color}
                          fillOpacity="0.45"
                          stroke={color}
                          strokeWidth="2"
                        />
                      );
                    })}
                  </svg>
                )}
              </div>
            </div>
          )}

          {result && (
            <div className="mask-legend">
              <span className="pothole-legend">
                ● Pothole
              </span>

              <span className="crack-legend">
                ● Crack
              </span>
            </div>
          )}

          <button
            className="detect-button"
            onClick={handlePredict}
            disabled={!file || loading}
          >
            {loading ? "Analyzing Image..." : "Detect Road Damage"}
          </button>

          {error && (
            <p className="error-message">{error}</p>
          )}
        </section>

        {/* DETECTION RESULTS SECTION */}
        {result && (
          <section className="results-card">
            <h2>Detection Results</h2>

            <button
              className="download-button"
              onClick={handleDownload}
            >
              Download Annotated Image
            </button>

            <div className="summary-grid">
              <div className="summary-item">
                <span>Total Detections</span>
                <strong>{result.total_detections}</strong>
              </div>

              <div className="summary-item">
                <span>Inference Time</span>
                <strong>{result.inference_time_ms} ms</strong>
              </div>

              <div className="summary-item">
                <span>Image Dimensions</span>
                <strong>
                  {result.image_width} × {result.image_height}
                </strong>
              </div>
            </div>

            {result.detections.length === 0 ? (
              <p className="no-detection">
                No potholes or cracks were detected in this image.
              </p>
            ) : (
              <div className="detection-list">
                {result.detections.map((detection, index) => (
                  <div className="detection-item" key={index}>
                    <div>
                      <h3>
                        {detection.class.charAt(0).toUpperCase() +
                          detection.class.slice(1)}
                      </h3>

                      <p>
                        Confidence:{" "}
                        {(detection.confidence * 100).toFixed(2)}%
                      </p>

                      <p>
                        Mask Area: {detection.mask_area_percent}%
                      </p>
                    </div>

                    <span className={`severity ${detection.severity}`}>
                      {detection.severity.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            )}
                  

            {result.detections.length > 0 && (
              <div className="report-actions">
                <button
                  className="detect-button"
                  onClick={handleReportUploadedDetections}
                  disabled={reporting}
                >
                  {reporting
                    ? "Submitting Reports..."
                    : "Submit Road Damage Report"}
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      <footer>
        RoadGuard AI | Real-Time Pothole & Crack Detection
      </footer>
    </div>
  );
}

export default App;
