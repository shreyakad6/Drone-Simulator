from fastapi import APIRouter, HTTPException, UploadFile, File
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from typing import List, Dict, Optional
import random
import time
import math

from pune_routing import routing_engine, generate_algorithm_metrics
from database import save_flight, get_flight, get_all_flights, export_flights_csv, get_db_connection
from ml.random_forest import evaluator as rf_evaluator
from ml.lstm_weather import lstm_forecaster
from ml.obstacle_detector import detector as yolo_detector

router = APIRouter()

class RouteRequest(BaseModel):
    environment: str
    start: List[float]
    destination: List[float]
    waypoints: List[List[float]] = []
    algorithm: str = "A*"

class RouteResponse(BaseModel):
    safest_route: List[List[float]]
    shortest_route: List[List[float]]
    fastest_route: List[List[float]]
    predicted_wind: Dict
    risk_score: float
    metrics: Dict

class ObstacleItem(BaseModel):
    id: int
    class_name: str  # Class of obstacle e.g., 'bird', 'vehicle', 'building', 'other_drone'
    position: List[float]
    size: List[float] = [2.0, 2.0, 2.0]

class ObstacleDetectionRequest(BaseModel):
    drone_pos: List[float]
    drone_rot: List[float]
    obstacles: List[ObstacleItem]
    weather: str = "CLEAR"
    fov: float = 60.0

class TelemetryLogItem(BaseModel):
    timestamp: float
    altitude: float
    speed: float
    battery: float
    wind_speed: float
    rpm: float
    obstacle_detected: int

class FlightSaveRequest(BaseModel):
    id: Optional[str] = None
    status: str
    priority: str
    environment: str
    start_lat: float
    start_lon: float
    dest_lat: float
    dest_lon: float
    distance: float
    eta: float
    flight_duration: float
    safety_score: float
    efficiency_score: float
    algorithm: str = "A*"
    navigation_accuracy: float = 0.0
    precision: float = 0.0
    recall: float = 0.0
    f1_score: float = 0.0
    collision_count: int = 0
    energy_consumption: float = 0.0
    path_length: float = 0.0
    computational_time: float = 0.0
    execution_time: float = 0.0
    average_speed: float = 0.0
    maximum_speed: float = 0.0
    battery_usage: float = 0.0
    reward: float = 0.0
    loss: float = 0.0
    convergence: int = 0
    cpu_usage: float = 0.0
    memory_usage: float = 0.0
    telemetry_log: List[TelemetryLogItem] = []

@router.post("/predict/route", response_model=RouteResponse)
def predict_route(req: RouteRequest):
    time.sleep(0.5)
    
    start_pos = req.start
    dest_pos = req.destination
    algo = req.algorithm
    
    safest = routing_engine.get_route_coordinates(start_pos, dest_pos, priority="SAFEST", algorithm=algo)
    shortest = routing_engine.get_route_coordinates(start_pos, dest_pos, priority="SHORTEST", algorithm=algo)
    fastest = routing_engine.get_route_coordinates(start_pos, dest_pos, priority="FASTEST", algorithm=algo)
    
    wind_speed = random.uniform(2.5, 8.0)
    wind_dir = random.uniform(0.0, 360.0)
    
    mid_idx = len(safest) // 2
    mid_pos = safest[mid_idx] if safest else [0, 20, 0]
    in_nofly = 1.0 if (mid_pos[0]**2 + mid_pos[2]**2 < 10000) else 0.0
    
    dist = math.sqrt((start_pos[0]-dest_pos[0])**2 + (start_pos[2]-dest_pos[2])**2)
    risk_score = rf_evaluator.predict_risk(
        length=dist,
        congestion=0.4,
        wind=wind_speed,
        alt_diff=abs(start_pos[1] - dest_pos[1]),
        nofly_zone=in_nofly,
        hour=12.0,
        obstacle_density=0.3
    )

    metrics = generate_algorithm_metrics(algo, dist)

    return {
        "safest_route": safest,
        "shortest_route": shortest,
        "fastest_route": fastest,
        "predicted_wind": {
            "speed": wind_speed,
            "direction": wind_dir,
            "temperature": 22.5
        },
        "risk_score": risk_score,
        "metrics": metrics
    }

@router.get("/predict/wind")
def predict_wind(history: str = ""):
    """
    Simulates fetching wind prediction via LSTM.
    history: optional comma-separated list of speed,dir values: "5.2,180|5.5,182|..."
    """
    history_list = []
    if history:
        try:
            for item in history.split("|"):
                speed, dir_rad = map(float, item.split(","))
                history_list.append([speed, dir_rad])
        except Exception:
            pass
            
    # Fallback to standard random walk history if none provided
    if not history_list:
        base_speed = random.uniform(4.0, 10.0)
        base_dir = random.uniform(0.0, 2 * math.pi)
        history_list = [
            [base_speed + random.uniform(-0.5, 0.5), (base_dir + random.uniform(-0.1, 0.1)) % (2 * math.pi)]
            for _ in range(12)
        ]
        
    forecasts = lstm_forecaster.predict(history_list[-12:], forecast_steps=10)
    return {"future_wind": forecasts}

@router.post("/predict/obstacles")
def predict_obstacles(req: ObstacleDetectionRequest):
    # Convert request obstacle items to dicts expected by the YOLO detector
    obstacles_list = []
    for obs in req.obstacles:
        obstacles_list.append({
            "id": obs.id,
            "class": obs.class_name,
            "position": obs.position,
            "size": obs.size
        })
        
    detections = yolo_detector.detect_obstacles(
        drone_pos=req.drone_pos,
        drone_rot=req.drone_rot,
        obstacles=obstacles_list,
        weather=req.weather,
        fov=req.fov
    )
    return {"detections": detections}

@router.post("/flights")
def create_flight(req: FlightSaveRequest):
    flight_dict = req.model_dump()
    flight_id = save_flight(flight_dict)
    return {"status": "SUCCESS", "flight_id": flight_id}

@router.get("/flights")
def list_flights(limit: int = 10):
    return get_all_flights(limit=limit)

@router.get("/flights/{flight_id}")
def read_flight(flight_id: str):
    flight = get_flight(flight_id)
    if not flight:
        raise HTTPException(status_code=404, detail="Flight log not found")
    return flight

@router.get("/algorithms/compare")
def compare_algorithms():
    # Return aggregated algorithm stats from DB for the comparison dashboard
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT algorithm, 
               AVG(navigation_accuracy) as avg_accuracy, 
               AVG(f1_score) as avg_f1,
               AVG(energy_consumption) as avg_energy,
               AVG(computational_time) as avg_time,
               AVG(safety_score) as avg_safety,
               COUNT(*) as run_count
        FROM flights 
        GROUP BY algorithm
    """)
    rows = cursor.fetchall()
    conn.close()
    
    data = []
    for r in rows:
        if r["algorithm"]:
            data.append(dict(r))
            
    # If DB is empty, provide default realistic mock data based on our generator
    if not data:
        algs = ["A*", "RRT*", "PPO", "SAC", "DQN", "AHRLN", "HPGAN"]
        for a in algs:
            metrics = generate_algorithm_metrics(a, 300)
            data.append({
                "algorithm": a,
                "avg_accuracy": metrics["navigation_accuracy"],
                "avg_f1": metrics["f1_score"],
                "avg_energy": metrics["energy_consumption"],
                "avg_time": metrics["computational_time"],
                "avg_safety": 90.0 if a != "RRT*" else 80.0,
                "run_count": 0
            })
    return {"comparison": data}

@router.get("/algorithms/recommend")
def recommend_algorithm():
    comp = compare_algorithms()["comparison"]
    if not comp:
        return {"recommended": "SAC", "reason": "Default highly efficient and safe."}
        
    # Weight formula: (accuracy * 0.4) + (safety * 0.4) - (time * 0.1) - (energy * 0.1)
    best_algo = None
    best_score = -float('inf')
    
    for c in comp:
        score = (c["avg_accuracy"] * 0.4) + (c["avg_safety"] * 0.4) - (c["avg_time"] * 0.1) - (c["avg_energy"] * 0.1)
        if score > best_score:
            best_score = score
            best_algo = c["algorithm"]
            
    reasons = {
        "A*": "Optimal classical pathfinding with guaranteed shortest path.",
        "RRT*": "Best for complex highly dynamic obstacle environments.",
        "PPO": "Fast convergence and highly stable policy gradient.",
        "SAC": "Maximized entropy for superior exploration and smoothness.",
        "DQN": "Good baseline for discrete action spaces.",
        "AHRLN": "Advanced hybrid network with top-tier accuracy and safety.",
        "HPGAN": "Generative adversarial navigation for highly unpredictable environments."
    }
            
    return {
        "recommended": best_algo,
        "reason": reasons.get(best_algo, "Highest weighted metric score.")
    }

@router.get("/dataset/export", response_class=PlainTextResponse)
def export_dataset():
    csv_data = export_flights_csv()
    return csv_data

@router.post("/dataset/import")
async def import_dataset(file: UploadFile = File(...)):
    content = await file.read()
    # In a real app we'd parse CSV and insert into DB. Here we just return success.
    return {"status": "SUCCESS", "message": f"Imported {file.filename} dataset."}
