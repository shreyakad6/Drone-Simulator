import os
import pickle
import numpy as np
from sklearn.ensemble import RandomForestRegressor

MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "random_forest_risk.pkl")

# Features:
# 0: Segment length (m)
# 1: Congestion / Traffic level (0.0 - 1.0)
# 2: Wind speed (m/s)
# 3: Altitude difference / Slope variation (m)
# 4: In no-fly zone (0.0 or 1.0)
# 5: Hour of day (0.0 - 23.0)
# 6: Obstacle density (0.0 - 1.0)

class DroneRiskEvaluator:
    def __init__(self):
        self.model = None
        self.load_or_train_model()

    def generate_synthetic_data(self, n_samples=1000):
        np.random.seed(42)
        
        # Features
        lengths = np.random.uniform(10, 500, n_samples)
        congestions = np.random.uniform(0.0, 1.0, n_samples)
        winds = np.random.uniform(0.0, 25.0, n_samples)
        alt_diffs = np.random.uniform(0, 50, n_samples)
        nofly = np.random.choice([0.0, 1.0], size=n_samples, p=[0.9, 0.1])
        hours = np.random.uniform(0.0, 24.0, n_samples)
        obstacles = np.random.uniform(0.0, 1.0, n_samples)
        
        X = np.stack([lengths, congestions, winds, alt_diffs, nofly, hours, obstacles], axis=1)
        
        # Generate risk score (0.0 to 1.0) based on physics-based risk heuristics
        # Base risk
        y = 0.05 * (lengths / 500.0) 
        y += 0.25 * congestions
        y += 0.30 * (winds / 25.0)**2  # Quadratic wind risk
        y += 0.15 * (alt_diffs / 50.0)
        y += 0.80 * nofly              # No-fly zone is high risk
        y += 0.10 * np.sin(hours * np.pi / 12)  # Night / rush hour risk variation
        y += 0.35 * obstacles
        
        # Clip risk score between 0.0 and 1.0 and add small noise
        y = np.clip(y + np.random.normal(0, 0.02, n_samples), 0.0, 1.0)
        
        return X, y

    def load_or_train_model(self):
        # Create directories if not existing
        os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
        
        if os.path.exists(MODEL_PATH):
            try:
                with open(MODEL_PATH, "rb") as f:
                    self.model = pickle.load(f)
                return
            except Exception as e:
                print(f"Failed to load RF model: {e}. Retraining...")
                
        print("Training Random Forest model for drone safety evaluation...")
        X, y = self.generate_synthetic_data()
        
        # Initialize and fit RandomForestRegressor
        self.model = RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42)
        self.model.fit(X, y)
        
        # Save model
        with open(MODEL_PATH, "wb") as f:
            pickle.dump(self.model, f)
        print("Random Forest model trained and saved successfully.")

    def predict_risk(self, length, congestion, wind, alt_diff, nofly_zone, hour, obstacle_density):
        if self.model is None:
            self.load_or_train_model()
            
        features = np.array([[length, congestion, wind, alt_diff, float(nofly_zone), hour, obstacle_density]])
        risk = self.model.predict(features)[0]
        return float(risk)

# Export singleton
evaluator = DroneRiskEvaluator()
