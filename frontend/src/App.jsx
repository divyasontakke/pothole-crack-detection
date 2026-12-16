
import { useState } from "react";
import "./App.css";

function App() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
      const response = await fetch("http://127.0.0.1:8000/predict", {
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
            <p className="error-message">
              {error}
            </p>
          )}
        </section>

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

                    <span
                      className={`severity ${detection.severity}`}
                    >
                      {detection.severity.toUpperCase()}
                    </span>
                  </div>
                ))}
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
