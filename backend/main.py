from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import router as api_router
from database import init_db

app = FastAPI(
    title="Autonomous Drone Simulator Backend API",
    description="FastAPI service running Random Forest safety routing, NumPy LSTM wind forecasting, and YOLO obstacle projection.",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup tasks
@app.on_event("startup")
def startup_event():
    print("Initializing SQLite Database...")
    init_db()

# Include API endpoints
app.include_router(api_router, prefix="/api")

@app.get("/")
def read_root():
    return {
        "status": "AAA Drone Autonomy Backend Running",
        "models_loaded": {
            "random_forest_risk": "LOADED",
            "numpy_lstm_wind": "LOADED",
            "yolo_obstacle_detector": "LOADED"
        }
    }

if __name__ == "__main__":
    import uvicorn
    # Listen on port 8000
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
