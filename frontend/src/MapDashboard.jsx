
import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";
import "./MapDashboard.css";

const API_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

// Automatically fit map to report locations
function MapAutoFit({ reports }) {
  const map = useMap();

  useEffect(() => {
    if (reports.length > 0) {
      const bounds = reports.map((report) => [
        Number(report.latitude),
        Number(report.longitude),
      ]);

      map.fitBounds(bounds, {
        padding: [40, 40],
        maxZoom: 15,
      });
    }
  }, [reports, map]);

  return null;
}

// Get marker color based on severity
function getSeverityColor(severity) {
  switch (severity?.toLowerCase()) {
    case "severe":
      return "#dc2626";
    case "moderate":
      return "#f97316";
    case "minor":
      return "#16a34a";
    default:
      return "#2563eb";
  }
}

function MapDashboard() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch reports from backend
  const fetchReports = async () => {
    try {
      const response = await fetch(`${API_URL}/reports`);

      if (!response.ok) {
        throw new Error("Unable to fetch road-damage reports.");
      }

      const data = await response.json();

      setReports(data.reports || []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  };

  // Fetch reports initially and refresh every 10 seconds
  useEffect(() => {
    fetchReports();

    const interval = setInterval(fetchReports, 10000);

    return () => clearInterval(interval);
  }, []);

  // Keep only reports with valid GPS coordinates
  const validReports = reports.filter(
    (report) =>
      Number.isFinite(Number(report.latitude)) &&
      Number.isFinite(Number(report.longitude)) &&
      Number(report.latitude) >= -90 &&
      Number(report.latitude) <= 90 &&
      Number(report.longitude) >= -180 &&
      Number(report.longitude) <= 180
  );

  // Separate markers visually when reports share GPS coordinates
  const markerPositions = new Map();
  const reportsByLocation = new Map();

  validReports.forEach((report) => {
    const latitude = Number(report.latitude);
    const longitude = Number(report.longitude);
    const locationKey = `${latitude},${longitude}`;

    if (!reportsByLocation.has(locationKey)) {
      reportsByLocation.set(locationKey, []);
    }

    reportsByLocation.get(locationKey).push(report);
  });

  reportsByLocation.forEach((group) => {
    group.forEach((report, index) => {
      const latitude = Number(report.latitude);
      const longitude = Number(report.longitude);

      if (group.length === 1) {
        markerPositions.set(report.id, [latitude, longitude]);
      } else {
        const angle = (2 * Math.PI * index) / group.length;
        const offset = 0.0005;

        markerPositions.set(report.id, [
          latitude + Math.sin(angle) * offset,
          longitude + Math.cos(angle) * offset,
        ]);
      }
    });
  });

  // Calculate dashboard statistics
  const severeCount = validReports.filter(
    (report) => report.severity === "severe"
  ).length;

  const moderateCount = validReports.filter(
    (report) => report.severity === "moderate"
  ).length;

  const minorCount = validReports.filter(
    (report) => report.severity === "minor"
  ).length;

  const potholeCount = validReports.filter(
    (report) => report.damage_type === "pothole"
  ).length;

  const crackCount = validReports.filter(
    (report) => report.damage_type === "crack"
  ).length;

  return (
    <section className="map-dashboard">
      <div className="map-heading">
        <div>
          <h2>Road Damage Map</h2>
          <p className="section-description">
            View reported potholes and cracks using GPS locations.
          </p>
        </div>

        <button className="refresh-map" onClick={fetchReports}>
          Refresh Map
        </button>
      </div>

      {error && <p className="error-message">{error}</p>}

      <div className="map-stats">
        <div className="map-stat">
          <span>Total Reports</span>
          <strong>{validReports.length}</strong>
        </div>

        <div className="map-stat">
          <span>Potholes</span>
          <strong>{potholeCount}</strong>
        </div>

        <div className="map-stat">
          <span>Cracks</span>
          <strong>{crackCount}</strong>
        </div>

        <div className="map-stat severe-stat">
          <span>Severe</span>
          <strong>{severeCount}</strong>
        </div>

        <div className="map-stat moderate-stat">
          <span>Moderate</span>
          <strong>{moderateCount}</strong>
        </div>

        <div className="map-stat minor-stat">
          <span>Minor</span>
          <strong>{minorCount}</strong>
        </div>
      </div>

      <div className="map-legend">
        <span>
          <i className="legend-dot severe-dot" /> Severe
        </span>
        <span>
          <i className="legend-dot moderate-dot" /> Moderate
        </span>
        <span>
          <i className="legend-dot minor-dot" /> Minor
        </span>
      </div>

      {loading ? (
        <p>Loading road-damage reports...</p>
      ) : (
        <MapContainer
          center={[20.5937, 78.9629]}
          zoom={5}
          scrollWheelZoom={true}
          className="road-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapAutoFit reports={validReports} />

          {validReports.map((report) => (
            <CircleMarker
              key={report.id}
              center={markerPositions.get(report.id)}
              radius={9}
              pathOptions={{
                color: getSeverityColor(report.severity),
                fillColor: getSeverityColor(report.severity),
                fillOpacity: 0.8,
                weight: 2,
              }}
            >
              <Popup>
                <div className="report-popup">
                  <h3>{report.damage_type?.toUpperCase()}</h3>

                  <p>
                    <strong>Severity:</strong> {report.severity}
                  </p>

                  <p>
                    <strong>Confidence:</strong>{" "}
                    {(Number(report.confidence) * 100).toFixed(2)}%
                  </p>

                  <p>
                    <strong>Latitude:</strong>{" "}
                    {Number(report.latitude).toFixed(6)}
                  </p>

                  <p>
                    <strong>Longitude:</strong>{" "}
                    {Number(report.longitude).toFixed(6)}
                  </p>

                  <p>
                    <strong>Reported:</strong> {report.created_at}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      )}

      {!loading && validReports.length === 0 && !error && (
        <p className="no-map-reports">
          No road-damage reports available yet.
        </p>
      )}
    </section>
  );
}

export default MapDashboard;
