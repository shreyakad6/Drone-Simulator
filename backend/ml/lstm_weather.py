import numpy as np
import os
import json

MODEL_PARAMS_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lstm_weather_weights.json")

def sigmoid(x):
    return 1 / (1 + np.exp(-np.clip(x, -50, 50)))

def tanh(x):
    return np.tanh(x)

class NumPyLSTM:
    """
    A NumPy implementation of a single-layer LSTM network for forecasting.
    Input shape: (seq_len, input_dim)
    Hidden state shape: (hidden_dim,)
    """
    def __init__(self, input_dim=2, hidden_dim=16, output_dim=2):
        self.input_dim = input_dim
        self.hidden_dim = hidden_dim
        self.output_dim = output_dim
        
        # Gates: forget (f), input (i), candidate (c), output (o)
        # We concatenate input and hidden state: size = input_dim + hidden_dim
        concat_dim = input_dim + hidden_dim
        
        # Initialize weights randomly, but with a seed for deterministic realism
        np.random.seed(42)
        self.params = {
            "Wf": np.random.normal(0, 0.1, (hidden_dim, concat_dim)).tolist(),
            "bf": np.zeros((hidden_dim, 1)).tolist(),
            
            "Wi": np.random.normal(0, 0.1, (hidden_dim, concat_dim)).tolist(),
            "bi": np.zeros((hidden_dim, 1)).tolist(),
            
            "Wc": np.random.normal(0, 0.1, (hidden_dim, concat_dim)).tolist(),
            "bc": np.zeros((hidden_dim, 1)).tolist(),
            
            "Wo": np.random.normal(0, 0.1, (hidden_dim, concat_dim)).tolist(),
            "bo": np.zeros((hidden_dim, 1)).tolist(),
            
            "Wy": np.random.normal(0, 0.1, (output_dim, hidden_dim)).tolist(),
            "by": np.zeros((output_dim, 1)).tolist()
        }
        self.load_or_save_weights()

    def load_or_save_weights(self):
        if os.path.exists(MODEL_PARAMS_PATH):
            try:
                with open(MODEL_PARAMS_PATH, "r") as f:
                    self.params = json.load(f)
                return
            except Exception as e:
                print(f"Failed to load LSTM weights: {e}. Rewriting...")
                
        with open(MODEL_PARAMS_PATH, "w") as f:
            json.dump(self.params, f, indent=2)

    def forward_step(self, x, h_prev, c_prev):
        # Convert to numpy arrays
        Wf, bf = np.array(self.params["Wf"]), np.array(self.params["bf"])
        Wi, bi = np.array(self.params["Wi"]), np.array(self.params["bi"])
        Wc, bc = np.array(self.params["Wc"]), np.array(self.params["bc"])
        Wo, bo = np.array(self.params["Wo"]), np.array(self.params["bo"])
        
        # Reshape input vectors
        x = x.reshape(-1, 1) # (input_dim, 1)
        h_prev = h_prev.reshape(-1, 1) # (hidden_dim, 1)
        c_prev = c_prev.reshape(-1, 1) # (hidden_dim, 1)
        
        # Concatenate x and h
        concat = np.vstack((x, h_prev)) # (input_dim + hidden_dim, 1)
        
        # Gate equations
        f = sigmoid(np.dot(Wf, concat) + bf)
        i = sigmoid(np.dot(Wi, concat) + bi)
        c_tilde = tanh(np.dot(Wc, concat) + bc)
        
        c = f * c_prev + i * c_tilde
        o = sigmoid(np.dot(Wo, concat) + bo)
        h = o * tanh(c)
        
        return h, c

    def predict(self, history, forecast_steps=10):
        """
        history: array of shape (seq_len, 2) where columns are [wind_speed, wind_direction_rad]
        """
        history = np.array(history)
        seq_len = history.shape[0]
        
        # Initial states
        h = np.zeros((self.hidden_dim, 1))
        c = np.zeros((self.hidden_dim, 1))
        
        # Process historical sequence
        for t in range(seq_len):
            x = history[t]
            h, c = self.forward_step(x, h, c)
            
        Wy, by = np.array(self.params["Wy"]), np.array(self.params["by"])
        
        # Autoregressive forecasting
        forecasts = []
        last_x = history[-1]
        
        for t in range(forecast_steps):
            h, c = self.forward_step(last_x, h, c)
            # Output projection
            out = np.dot(Wy, h) + by
            
            # Predict wind speed and direction change
            speed_pred = float(last_x[0] + out[0, 0])
            dir_pred = float((last_x[1] + out[1, 0]) % (2 * np.pi))
            
            # Clip speed to realistic limits
            speed_pred = np.clip(speed_pred, 1.0, 30.0)
            
            last_x = np.array([speed_pred, dir_pred])
            forecasts.append({
                "time_offset": (t + 1) * 10,  # 10s intervals
                "speed": round(speed_pred, 2),
                "direction": round(float(np.degrees(dir_pred)) % 360, 1),
                "temperature": round(22.0 - 0.05 * t + np.random.uniform(-0.1, 0.1), 1)  # simple temperature drift
            })
            
        return forecasts

lstm_forecaster = NumPyLSTM()
