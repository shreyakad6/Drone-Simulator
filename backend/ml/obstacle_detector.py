import numpy as np

class YOLOObstacleDetector:
    def __init__(self):
        pass

    def project_to_camera(self, obj_pos, drone_pos, drone_rot):
        """
        Projects a 3D point in world space into the drone's FPV camera space.
        drone_pos: [x, y, z]
        drone_rot: [pitch, roll, yaw] in radians
        obj_pos: [x, y, z]
        Returns: (x_cam, y_cam, z_cam) in camera-relative coordinates.
        """
        # Translate relative to drone
        rel_pos = np.array(obj_pos) - np.array(drone_pos)
        
        # Rotations: yaw (Y-axis), pitch (X-axis), roll (Z-axis)
        # Construct rotation matrix for camera (looking forward +Z)
        pitch, roll, yaw = drone_rot
        
        # Yaw rotation (around Y)
        cy, sy = np.cos(yaw), np.sin(yaw)
        R_yaw = np.array([
            [cy, 0, -sy],
            [0, 1, 0],
            [sy, 0, cy]
        ])
        
        # Pitch rotation (around X)
        cp, sp = np.cos(pitch), np.sin(pitch)
        R_pitch = np.array([
            [1, 0, 0],
            [0, cp, sp],
            [0, -sp, cp]
        ])
        
        # Roll rotation (around Z)
        cr, sr = np.cos(roll), np.sin(roll)
        R_roll = np.array([
            [cr, sr, 0],
            [-sr, cr, 0],
            [0, 0, 1]
        ])
        
        # Combined rotation matrix: R = R_roll * R_pitch * R_yaw
        R = R_roll @ R_pitch @ R_yaw
        
        # Rotate the relative position vector
        cam_pos = R @ rel_pos
        return cam_pos

    def detect_obstacles(self, drone_pos, drone_rot, obstacles, weather="CLEAR", fov=60.0):
        """
        obstacles: list of dicts: [{"id": 1, "class": "BIRD", "position": [x, y, z], "size": [w, h, d]}]
        Returns: list of detections with bounding boxes [x1, y1, x2, y2] (0-100% of viewport)
        """
        detections = []
        fov_rad = np.radians(fov)
        aspect_ratio = 1.6 # 16:10 or 16:9 view

        for obs in obstacles:
            obj_pos = obs["position"]
            cam_pos = self.project_to_camera(obj_pos, drone_pos, drone_rot)
            
            # cam_pos[2] is distance forward.
            # In standard WebGL camera, looking forward is along -Z. Let's assume looking forward is +Z for simplicity in our math.
            # If Z is negative or close to 0, it is behind the camera.
            z_cam = cam_pos[2]
            if z_cam <= 0.5: 
                continue
                
            distance = np.linalg.norm(cam_pos)
            if distance > 150.0:  # Max detection range 150m
                continue
                
            # Compute screen projection: x / z and y / z
            # Angle check
            theta_x = np.arctan2(cam_pos[0], z_cam)
            theta_y = np.arctan2(cam_pos[1], z_cam)
            
            # Check if within FOV frustum
            if abs(theta_x) < (fov_rad / 2) and abs(theta_y) < ((fov_rad / aspect_ratio) / 2):
                # Calculate screen coordinates in percentage (0 to 100)
                # x goes -fov/2 to fov/2 mapping to 0 to 100
                screen_x = 50.0 + (theta_x / (fov_rad / 2)) * 50.0
                screen_y = 50.0 - (theta_y / ((fov_rad / aspect_ratio) / 2)) * 50.0 # invert Y for screen coords
                
                # Bounding box size shrinks with distance
                size_factor = 100.0 / max(1.0, distance)
                w_box = max(2.0, size_factor * obs.get("size", [2,2,2])[0])
                h_box = max(2.0, size_factor * obs.get("size", [2,2,2])[1])
                
                # Bounding box bounds (0 - 100%)
                x1 = float(np.clip(screen_x - w_box/2, 0, 100))
                y1 = float(np.clip(screen_y - h_box/2, 0, 100))
                x2 = float(np.clip(screen_x + w_box/2, 0, 100))
                y2 = float(np.clip(screen_y + h_box/2, 0, 100))
                
                # Confidence score decreases with distance and weather visibility degradation
                base_conf = 0.98 * np.exp(-distance / 120.0)
                
                # Weather degradation
                weather = weather.upper()
                if weather == "RAIN":
                    base_conf *= 0.82
                elif weather == "FOG":
                    base_conf *= 0.55
                elif weather == "SNOW":
                    base_conf *= 0.75
                    
                # Add small sensor noise
                confidence = float(np.clip(base_conf + np.random.normal(0, 0.02), 0.1, 0.99))
                
                if confidence > 0.35: # detection threshold
                    detections.append({
                        "id": obs["id"],
                        "class": obs["class"].upper(),
                        "confidence": round(confidence, 2),
                        "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                        "distance": round(distance, 1)
                    })
                    
        return detections

detector = YOLOObstacleDetector()
