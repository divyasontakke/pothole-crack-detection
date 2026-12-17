
import sqlite3
from pathlib import Path
import math
import os


# ==========================================
# DATABASE PATH
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

DATABASE_PATH = Path(
    os.getenv(
        "DATABASE_PATH",
        str(BASE_DIR / "road_reports.db")
    )
).expanduser()

DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)



def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def create_table():
    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            damage_type TEXT NOT NULL,
            severity TEXT NOT NULL,
            confidence REAL NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    """)

    connection.commit()
    connection.close()


def save_report(damage_type, severity, confidence, latitude, longitude):
    connection = get_connection()

    cursor = connection.execute("""
        INSERT INTO reports (
            damage_type,
            severity,
            confidence,
            latitude,
            longitude
        )
        VALUES (?, ?, ?, ?, ?)
    """, (
        damage_type,
        severity,
        confidence,
        latitude,
        longitude
    ))

    connection.commit()
    report_id = cursor.lastrowid
    connection.close()

    return report_id


def get_all_reports():
    connection = get_connection()

    rows = connection.execute("""
        SELECT * FROM reports
        ORDER BY created_at DESC
    """).fetchall()

    reports = [dict(row) for row in rows]
    connection.close()

    return reports


def find_duplicate_report(damage_type, latitude, longitude):
    connection = get_connection()

    # Get recent reports of the same damage type
    rows = connection.execute("""
        SELECT id, latitude, longitude
        FROM reports
        WHERE damage_type = ?
        AND created_at >= datetime('now', '-10 minutes')
    """, (damage_type,)).fetchall()

    connection.close()

    for row in rows:
        # Convert coordinates from degrees to radians
        lat1 = math.radians(latitude)
        lon1 = math.radians(longitude)
        lat2 = math.radians(row["latitude"])
        lon2 = math.radians(row["longitude"])

        # Haversine distance calculation
        dlat = lat2 - lat1
        dlon = lon2 - lon1

        a = (
            math.sin(dlat / 2) ** 2
            + math.cos(lat1)
            * math.cos(lat2)
            * math.sin(dlon / 2) ** 2
        )

        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

        distance = 6371000 * c  # Earth radius in metres

        if distance <= 20:
            return {
                "report_id": row["id"],
                "distance_metres": round(distance, 2)
            }

    return None

