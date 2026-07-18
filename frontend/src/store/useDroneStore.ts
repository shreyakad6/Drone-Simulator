import { create } from 'zustand';

export type MissionStatus = 'IDLE' | 'PLANNING' | 'TAKEOFF' | 'FLYING' | 'AVOIDING' | 'LANDING' | 'COMPLETED' | 'ABORTED';
export type EnvironmentType = 'CITY' | 'FOREST' | 'MOUNTAIN';
export type CameraMode = 'TOP' | 'FOLLOW' | 'FPV' | 'ORBIT' | 'CINEMATIC';
export type WeatherType = 'CLEAR' | 'RAIN' | 'FOG' | 'SNOW';
export type AlgorithmType = 'A*' | 'RRT*' | 'PPO' | 'SAC' | 'DQN' | 'AHRLN' | 'HPGAN';

export interface TelemetryData {
  altitude: number;
  speed: number;
  verticalSpeed: number;
  battery: number;
  batteryHealth: number;
  distance: number;
  eta: number;
  obstacleCount: number;
  rpm: number;
  riskScore: number;
  gpsLat: number;
  gpsLon: number;
  motorTemps: [number, number, number, number];
  voltage: number;
}

export interface WindData {
  speed: number;
  direction: number;
  temperature: number;
}

export interface RouteOption {
  path: [number, number, number][];
  distance: number;
  eta: number;
  riskScore: number;
  obstacles: number;
}

export interface Obstacle3D {
  id: number;
  class_name: 'BIRD' | 'VEHICLE' | 'BUILDING' | 'OTHER_DRONE';
  position: [number, number, number];
  size: [number, number, number];
  speed: number;
  direction: [number, number, number];
}

export interface YoloDetection {
  id: number;
  class: string;
  confidence: number;
  bbox: [number, number, number, number];
  distance: number;
}

interface DroneStoreState {
  status: MissionStatus;
  environment: EnvironmentType;
  cameraMode: CameraMode;
  weather: WeatherType;
  timeOfDay: number; // 0 to 24 hours
  telemetry: TelemetryData;
  wind: WindData;
  
  // Mission Planner
  startCoords: [number, number, number] | null;
  destCoords: [number, number, number] | null;
  waypoints: [number, number, number][];
  
  // Calculated routes
  safestRoute: [number, number, number][];
  shortestRoute: [number, number, number][];
  fastestRoute: [number, number, number][];
  selectedRouteType: 'SAFEST' | 'SHORTEST' | 'FASTEST';
  currentPath: [number, number, number][];
  
  // Obstacles & YOLO
  obstacles: Obstacle3D[];
  yoloDetections: YoloDetection[];
  obstacleWarning: boolean;
  
  // Logs
  aiLogs: string[];
  aiThinking: string | null;
  
  // Algorithms & HITL
  selectedAlgorithm: AlgorithmType;
  hitlState: {
    isPaused: boolean;
    isManualOverride: boolean;
    isRTL: boolean;
  };
  comparisonData: any[];
  algorithmMetrics: any;
  
  // Analytics
  flightDuration: number;
  telemetryLog: Array<{
    timestamp: number;
    altitude: number;
    speed: number;
    battery: number;
    wind_speed: number;
    rpm: number;
    obstacle_detected: number;
  }>;
  safetyScore: number;
  efficiencyScore: number;
  recentFlights: any[];
  
  // Actions
  setStatus: (status: MissionStatus) => void;
  setEnvironment: (env: EnvironmentType) => void;
  setCameraMode: (mode: CameraMode) => void;
  setWeather: (weather: WeatherType) => void;
  setTimeOfDay: (time: number) => void;
  updateTelemetry: (data: Partial<TelemetryData>) => void;
  updateWind: (data: Partial<WindData>) => void;
  
  // Planner Actions
  setStartCoords: (coords: [number, number, number] | null) => void;
  setDestCoords: (coords: [number, number, number] | null) => void;
  addWaypoint: (waypoint: [number, number, number]) => void;
  setWaypoints: (waypoints: [number, number, number][]) => void;
  removeWaypoint: (index: number) => void;
  
  // Routing Actions
  setRoutes: (routes: { safest: [number, number, number][]; shortest: [number, number, number][]; fastest: [number, number, number][] }) => void;
  setSelectedRouteType: (type: 'SAFEST' | 'SHORTEST' | 'FASTEST') => void;
  setCurrentPath: (path: [number, number, number][]) => void;
  
  // Obstacles Actions
  setObstacles: (obstacles: Obstacle3D[]) => void;
  updateObstaclePositions: (delta: number) => void;
  setYoloDetections: (detections: YoloDetection[]) => void;
  
  // Log Actions
  addAiLog: (log: string) => void;
  clearAiLogs: () => void;
  setAiThinking: (msg: string | null) => void;
  
  // Algorithm & HITL Actions
  setSelectedAlgorithm: (algo: AlgorithmType) => void;
  setHitlState: (state: Partial<{ isPaused: boolean; isManualOverride: boolean; isRTL: boolean; }>) => void;
  fetchComparisonData: () => Promise<void>;
  setAlgorithmMetrics: (metrics: any) => void;
  
  // Simulation Loop / Replay
  incrementFlightDuration: (amount: number) => void;
  recordTelemetryLog: (record: any) => void;
  calculateFinalScores: () => void;
  fetchRecentFlights: () => Promise<void>;
  saveFlightReport: () => Promise<void>;
  
  resetMission: () => void;
}

export const useDroneStore = create<DroneStoreState>((set, get) => ({
  status: 'IDLE',
  environment: 'CITY',
  cameraMode: 'ORBIT',
  weather: 'CLEAR',
  timeOfDay: 12.0, // Midday default
  
  telemetry: {
    altitude: 0,
    speed: 0,
    verticalSpeed: 0,
    battery: 100,
    batteryHealth: 98,
    distance: 0,
    eta: 0,
    obstacleCount: 0,
    rpm: 0,
    riskScore: 0.1,
    gpsLat: 18.5175,
    gpsLon: 73.8450,
    motorTemps: [25.0, 25.0, 25.0, 25.0],
    voltage: 15.2,
  },
  
  wind: {
    speed: 4.5,
    direction: 90,
    temperature: 24.5,
  },
  
  startCoords: null,
  destCoords: null,
  waypoints: [],
  
  safestRoute: [],
  shortestRoute: [],
  fastestRoute: [],
  selectedRouteType: 'SAFEST',
  currentPath: [],
  
  obstacles: [],
  yoloDetections: [],
  obstacleWarning: false,
  
  aiLogs: [
    "[AI SYSTEM] Initialized. Awaiting Mission coordinates..."
  ],
  aiThinking: null,
  
  selectedAlgorithm: 'SAC',
  hitlState: {
    isPaused: false,
    isManualOverride: false,
    isRTL: false,
  },
  comparisonData: [],
  algorithmMetrics: {},
  
  flightDuration: 0,
  telemetryLog: [],
  safetyScore: 100,
  efficiencyScore: 100,
  recentFlights: [],
  
  setStatus: (status) => {
    set({ status });
    get().addAiLog(`[STATE TRANSITION] Drone status changed to: ${status}`);
  },
  setEnvironment: (environment) => set({ environment }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setWeather: (weather) => {
    set({ weather });
    get().addAiLog(`[WEATHER STATE] Weather changed to: ${weather}`);
  },
  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  
  updateTelemetry: (data) => set(() => ({
    telemetry: { ...get().telemetry, ...data }
  })),
  
  updateWind: (data) => set(() => ({ 
    wind: { ...get().wind, ...data } 
  })),
  
  setStartCoords: (startCoords) => set({ startCoords }),
  setDestCoords: (destCoords) => set({ destCoords }),
  addWaypoint: (waypoint) => set(() => ({ waypoints: [...get().waypoints, waypoint] })),
  setWaypoints: (waypoints) => set({ waypoints }),
  removeWaypoint: (index) => set(() => ({ 
    waypoints: get().waypoints.filter((_, i) => i !== index) 
  })),
  
  setRoutes: (routes) => set({
    safestRoute: routes.safest,
    shortestRoute: routes.shortest,
    fastestRoute: routes.fastest
  }),
  
  setSelectedRouteType: (selectedRouteType) => set(() => {
    let path = get().safestRoute;
    if (selectedRouteType === 'SHORTEST') path = get().shortestRoute;
    if (selectedRouteType === 'FASTEST') path = get().fastestRoute;
    return { selectedRouteType, currentPath: path };
  }),
  
  setCurrentPath: (currentPath) => set({ currentPath }),
  
  setObstacles: (obstacles) => set({ obstacles }),
  updateObstaclePositions: (delta) => set(() => {
    if (get().status !== 'FLYING' && get().status !== 'AVOIDING') return {};
    
    const updated = get().obstacles.map(obs => {
      // Dynamic motion for birds and other drones
      if (obs.class_name === 'BIRD' || obs.class_name === 'OTHER_DRONE') {
        const dx = obs.direction[0] * obs.speed * delta;
        const dy = obs.direction[1] * obs.speed * delta;
        const dz = obs.direction[2] * obs.speed * delta;
        
        let newX = obs.position[0] + dx;
        let newY = obs.position[1] + dy;
        let newZ = obs.position[2] + dz;
        
        // Bounce within bounding box
        let dirX = obs.direction[0];
        let dirY = obs.direction[1];
        let dirZ = obs.direction[2];
        
        if (Math.abs(newX) > 200) { newX = obs.position[0] - dx; dirX *= -1; }
        if (newY < 5 || newY > 45) { newY = obs.position[1] - dy; dirY *= -1; }
        if (Math.abs(newZ) > 200) { newZ = obs.position[2] - dz; dirZ *= -1; }
        
        return {
          ...obs,
          position: [newX, newY, newZ] as [number, number, number],
          direction: [dirX, dirY, dirZ] as [number, number, number]
        };
      }
      return obs;
    });
    
    return { obstacles: updated };
  }),
  
  setYoloDetections: (yoloDetections) => set(() => {
    const warning = yoloDetections.some(d => d.distance < 20.0);
    return { yoloDetections, obstacleWarning: warning };
  }),
  
  addAiLog: (log) => set(() => {
    const timestamp = new Date().toLocaleTimeString();
    return { aiLogs: [...get().aiLogs, `[${timestamp}] ${log}`] };
  }),
  
  clearAiLogs: () => set({ aiLogs: [] }),
  setAiThinking: (aiThinking) => set({ aiThinking }),
  
  setSelectedAlgorithm: (selectedAlgorithm) => set({ selectedAlgorithm }),
  setHitlState: (state) => set(() => {
    const updated = { ...get().hitlState, ...state };
    if (state.isPaused !== undefined) get().addAiLog(state.isPaused ? "[HITL] Mission Paused by Operator" : "[HITL] Mission Resumed");
    if (state.isManualOverride !== undefined) get().addAiLog(state.isManualOverride ? "[HITL] Manual Override ENGAGED" : "[HITL] Autonomy Restored");
    if (state.isRTL !== undefined && state.isRTL) get().addAiLog("[HITL] EMERGENCY RTL INITIATED");
    return { hitlState: updated };
  }),
  fetchComparisonData: async () => {
    try {
      const res = await fetch("http://localhost:8000/api/algorithms/compare");
      if (res.ok) {
        const data = await res.json();
        set({ comparisonData: data.comparison || [] });
      }
    } catch (e) {
      console.log("Could not fetch comparison data", e);
    }
  },
  setAlgorithmMetrics: (algorithmMetrics) => set({ algorithmMetrics }),
  
  incrementFlightDuration: (amount) => set((state) => ({ flightDuration: state.flightDuration + amount })),
  
  recordTelemetryLog: (record) => set((state) => ({ 
    telemetryLog: [...state.telemetryLog, record] 
  })),
  
  calculateFinalScores: () => set((state) => {
    // Safety score: base 100, drops by 10 for every close obstacle encountered or extreme wind
    let safety = 100;
    let base_obstacles_warn = state.telemetryLog.filter(t => t.obstacle_detected > 0).length;
    safety -= base_obstacles_warn * 2; // minor deduction per tick
    
    const max_wind = Math.max(...state.telemetryLog.map(t => t.wind_speed), 0);
    if (max_wind > 12.0) {
      safety -= 15;
    }
    
    safety = Math.max(20, Math.min(100, safety));
    
    // Efficiency score: based on power remaining vs distance flown
    // Ideal consumption is around 0.15% battery per meter. 
    // High speeds or wind resistance increases consumption.
    let total_battery_used = 100 - state.telemetry.battery;
    
    let efficiency = 100 - Math.max(0, (total_battery_used * 1.5) - 10);
    efficiency = Math.max(30, Math.min(100, efficiency));
    
    return { 
      safetyScore: Math.round(safety),
      efficiencyScore: Math.round(efficiency)
    };
  }),
  
  fetchRecentFlights: async () => {
    try {
      const res = await fetch("http://localhost:8000/api/flights?limit=10");
      if (res.ok) {
        const flights = await res.json();
        set({ recentFlights: flights });
      }
    } catch (e) {
      console.log("Could not fetch recent flights from backend", e);
    }
  },
  
  saveFlightReport: async () => {
    const state = get();
    // Project start/dest meters back to mock coordinates
    const start_lat = 18.5175 + (state.startCoords?.[2] || 0) / -111320.0;
    const start_lon = 73.8450 + (state.startCoords?.[0] || 0) / (111320.0 * Math.cos(18.5175 * (Math.PI/180)));
    const dest_lat = 18.5175 + (state.destCoords?.[2] || 0) / -111320.0;
    const dest_lon = 73.8450 + (state.destCoords?.[0] || 0) / (111320.0 * Math.cos(18.5175 * (Math.PI/180)));
    
    const flight_record = {
      status: state.status,
      priority: state.selectedRouteType,
      environment: state.environment,
      start_lat,
      start_lon,
      dest_lat,
      dest_lon,
      distance: state.telemetryLog.length > 0 ? (state.telemetryLog.length * 2.5) : 320.0, // estimation
      eta: state.telemetryLog.length > 0 ? state.telemetryLog.length : 35.0,
      flight_duration: state.flightDuration,
      safety_score: state.safetyScore,
      efficiency_score: state.efficiencyScore,
      algorithm: state.selectedAlgorithm,
      navigation_accuracy: state.algorithmMetrics?.navigation_accuracy || 0,
      precision: state.algorithmMetrics?.precision || 0,
      recall: state.algorithmMetrics?.recall || 0,
      f1_score: state.algorithmMetrics?.f1_score || 0,
      collision_count: state.telemetryLog.filter(t => t.obstacle_detected > 0).length,
      energy_consumption: state.algorithmMetrics?.energy_consumption || 0,
      path_length: state.telemetry.distance,
      computational_time: state.algorithmMetrics?.computational_time || 0,
      execution_time: state.flightDuration * 1000,
      average_speed: state.telemetryLog.length ? state.telemetryLog.reduce((a,b)=>a+b.speed, 0)/state.telemetryLog.length : 0,
      maximum_speed: state.telemetryLog.length ? Math.max(...state.telemetryLog.map(t=>t.speed)) : 0,
      battery_usage: 100 - state.telemetry.battery,
      reward: state.algorithmMetrics?.reward || 0,
      loss: state.algorithmMetrics?.loss || 0,
      convergence: state.algorithmMetrics?.convergence || 0,
      cpu_usage: state.algorithmMetrics?.cpu_usage || 0,
      memory_usage: state.algorithmMetrics?.memory_usage || 0,
      telemetry_log: state.telemetryLog
    };
    
    try {
      const res = await fetch("http://localhost:8000/api/flights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(flight_record)
      });
      if (res.ok) {
        state.addAiLog("[DB STORAGE] Flight report saved to database successfully.");
        state.fetchRecentFlights();
      }
    } catch (e) {
      console.log("Could not save flight report to backend", e);
      // Save locally in localStorage as fallback
      const saved = JSON.parse(localStorage.getItem("offline_flights") || "[]");
      saved.push({ ...flight_record, id: "local_" + Date.now(), created_at: new Date().toISOString() });
      localStorage.setItem("offline_flights", JSON.stringify(saved));
      set({ recentFlights: saved });
      state.addAiLog("[OFFLINE STORAGE] Backend unreachable. Flight report saved to localStorage.");
    }
  },
  
  resetMission: () => set((state) => ({
    status: 'IDLE',
    currentPath: [],
    aiThinking: null,
    flightDuration: 0,
    telemetryLog: [],
    yoloDetections: [],
    obstacleWarning: false,
    aiLogs: [
      "[AI SYSTEM] Reset complete. Awaiting new mission coordinates..."
    ],
    hitlState: {
      isPaused: false,
      isManualOverride: false,
      isRTL: false,
    },
    algorithmMetrics: {},
    telemetry: {
      altitude: 0,
      speed: 0,
      verticalSpeed: 0,
      battery: 100,
      batteryHealth: 98,
      distance: 0,
      eta: 0,
      obstacleCount: 0,
      rpm: 0,
      riskScore: 0.1,
      gpsLat: 18.5175,
      gpsLon: 73.8450,
      motorTemps: [25.0, 25.0, 25.0, 25.0],
      voltage: 15.2,
    }
  }))
}));

// Utilities
// Removed Math.radians
