import sqlite3
import os
import json
import uuid
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "drone_simulator.db")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Try to add new columns to an existing table. If they exist, it will just fail gracefully.
    try:
        new_cols = [
            "algorithm TEXT", "navigation_accuracy REAL", "precision REAL",
            "recall REAL", "f1_score REAL", "collision_count INTEGER",
            "energy_consumption REAL", "path_length REAL", "computational_time REAL",
            "execution_time REAL", "average_speed REAL", "maximum_speed REAL",
            "battery_usage REAL", "reward REAL", "loss REAL", "convergence INTEGER",
            "cpu_usage REAL", "memory_usage REAL"
        ]
        for col in new_cols:
            cursor.execute(f"ALTER TABLE flights ADD COLUMN {col}")
    except Exception:
        pass

    # Create flights table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS flights (
        id TEXT PRIMARY KEY,
        status TEXT,
        priority TEXT,
        environment TEXT,
        start_lat REAL,
        start_lon REAL,
        dest_lat REAL,
        dest_lon REAL,
        distance REAL,
        eta REAL,
        flight_duration REAL,
        safety_score REAL,
        efficiency_score REAL,
        created_at TEXT,
        algorithm TEXT,
        navigation_accuracy REAL,
        precision REAL,
        recall REAL,
        f1_score REAL,
        collision_count INTEGER,
        energy_consumption REAL,
        path_length REAL,
        computational_time REAL,
        execution_time REAL,
        average_speed REAL,
        maximum_speed REAL,
        battery_usage REAL,
        reward REAL,
        loss REAL,
        convergence INTEGER,
        cpu_usage REAL,
        memory_usage REAL
    )
    """)
    
    # Create telemetry log table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS flight_telemetry (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        flight_id TEXT,
        timestamp REAL,
        altitude REAL,
        speed REAL,
        battery REAL,
        wind_speed REAL,
        rpm REAL,
        obstacle_detected INTEGER,
        FOREIGN KEY(flight_id) REFERENCES flights(id)
    )
    """)
    
    conn.commit()
    conn.close()

def save_flight(flight_data: dict):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Generate UUID if not provided
    flight_id = flight_data.get("id") or str(uuid.uuid4())
    
    cursor.execute("""
    INSERT OR REPLACE INTO flights (
        id, status, priority, environment, start_lat, start_lon, dest_lat, dest_lon,
        distance, eta, flight_duration, safety_score, efficiency_score, created_at,
        algorithm, navigation_accuracy, precision, recall, f1_score, collision_count,
        energy_consumption, path_length, computational_time, execution_time,
        average_speed, maximum_speed, battery_usage, reward, loss, convergence,
        cpu_usage, memory_usage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        flight_id,
        flight_data.get("status", "COMPLETED"),
        flight_data.get("priority", "SAFEST"),
        flight_data.get("environment", "CITY"),
        flight_data.get("start_lat", 0.0),
        flight_data.get("start_lon", 0.0),
        flight_data.get("dest_lat", 0.0),
        flight_data.get("dest_lon", 0.0),
        flight_data.get("distance", 0.0),
        flight_data.get("eta", 0.0),
        flight_data.get("flight_duration", 0.0),
        flight_data.get("safety_score", 1.0),
        flight_data.get("efficiency_score", 1.0),
        flight_data.get("created_at", datetime.now().isoformat()),
        flight_data.get("algorithm", "A*"),
        flight_data.get("navigation_accuracy", 0.0),
        flight_data.get("precision", 0.0),
        flight_data.get("recall", 0.0),
        flight_data.get("f1_score", 0.0),
        flight_data.get("collision_count", 0),
        flight_data.get("energy_consumption", 0.0),
        flight_data.get("path_length", 0.0),
        flight_data.get("computational_time", 0.0),
        flight_data.get("execution_time", 0.0),
        flight_data.get("average_speed", 0.0),
        flight_data.get("maximum_speed", 0.0),
        flight_data.get("battery_usage", 0.0),
        flight_data.get("reward", 0.0),
        flight_data.get("loss", 0.0),
        flight_data.get("convergence", 0),
        flight_data.get("cpu_usage", 0.0),
        flight_data.get("memory_usage", 0.0)
    ))
    
    # Insert telemetry array if present
    telemetries = flight_data.get("telemetry_log", [])
    for t in telemetries:
        cursor.execute("""
        INSERT INTO flight_telemetry (
            flight_id, timestamp, altitude, speed, battery, wind_speed, rpm, obstacle_detected
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            flight_id,
            t.get("timestamp", 0.0),
            t.get("altitude", 0.0),
            t.get("speed", 0.0),
            t.get("battery", 100.0),
            t.get("wind_speed", 0.0),
            t.get("rpm", 0.0),
            t.get("obstacle_detected", 0)
        ))
        
    conn.commit()
    conn.close()
    return flight_id

def get_flight(flight_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("SELECT * FROM flights WHERE id = ?", (flight_id,))
    flight = cursor.fetchone()
    if not flight:
        conn.close()
        return None
        
    flight_dict = dict(flight)
    
    cursor.execute("SELECT * FROM flight_telemetry WHERE flight_id = ? ORDER BY timestamp ASC", (flight_id,))
    telemetries = cursor.fetchall()
    flight_dict["telemetry_log"] = [dict(t) for t in telemetries]
    
    conn.close()
    return flight_dict

def get_all_flights(limit=20):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute("SELECT * FROM flights ORDER BY created_at DESC LIMIT ?", (limit,))
    flights = cursor.fetchall()
    
    result = [dict(f) for f in flights]
    conn.close()
    return result

def export_flights_csv():
    import csv
    import io
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM flights ORDER BY created_at DESC")
    rows = cursor.fetchall()
    
    output = io.StringIO()
    writer = csv.writer(output)
    if rows:
        writer.writerow(rows[0].keys())
        for row in rows:
            writer.writerow(row)
    conn.close()
    return output.getvalue()

# Initialize on import
init_db()
