import { useEffect, useState, useRef } from 'react';
import { useDroneStore } from '../../store/useDroneStore';
import { 
  ShieldAlert, Compass, Battery, Gauge, Wind, 
  MapPin, Eye, Activity, Cpu, RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function Dashboard() {
  const { 
    status, 
    telemetry, 
    wind, 
    weather,
    aiLogs, 
    yoloDetections, 
    obstacleWarning,
    cameraMode,
    setCameraMode,
    resetMission
  } = useDroneStore();

  const [forecast, setForecast] = useState<any[]>([]);
  const logContainerRef = useRef<HTMLDivElement>(null);

  // Fetch LSTM weather forecast on interval (every 10 seconds)
  useEffect(() => {
    const fetchForecast = async () => {
      try {
        const res = await fetch("http://localhost:8000/api/predict/wind");
        if (res.ok) {
          const data = await res.json();
          setForecast(data.future_wind || []);
        }
      } catch (e) {
        // Fallback forecast if backend is down
        const mockForecast = Array.from({ length: 5 }, (_, i) => ({
          time_offset: (i + 1) * 20,
          speed: wind.speed + Math.sin(i) * 1.5,
          direction: (wind.direction + i * 5) % 360,
          temperature: wind.temperature - i * 0.1
        }));
        setForecast(mockForecast);
      }
    };
    
    fetchForecast();
    const interval = setInterval(fetchForecast, 10000);
    return () => clearInterval(interval);
  }, [wind.speed, wind.direction, wind.temperature]);

  // Auto-scroll the AI terminal logs
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [aiLogs]);

  // Calculate mission progress percentage
  const progressPercent = useMemo(() => {
    if (status === 'IDLE' || status === 'PLANNING') return 0;
    if (status === 'COMPLETED') return 100;
    
    const logged = telemetry.distance;
    const total = 300.0; // simple max estimate
    return Math.max(0, Math.min(99, Math.round(((total - logged) / total) * 100)));
  }, [status, telemetry.distance]);

  return (
    <div className="flex flex-col gap-4 w-96 max-h-[85vh] overflow-y-auto pointer-events-auto select-none">
      
      {/* 1. Critical Obstacle Warning Alert */}
      <AnimatePresence>
        {obstacleWarning && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -20 }}
            className="bg-red-950/80 border border-red-500 text-red-200 p-4 rounded-2xl flex items-center gap-3 backdrop-blur-xl animate-pulse"
            style={{ boxShadow: '0 0 25px rgba(239, 68, 68, 0.4)' }}
          >
            <ShieldAlert className="w-8 h-8 text-red-400 shrink-0" />
            <div>
              <div className="text-sm font-bold tracking-wider uppercase font-mono">COLLISION THREAT DETECTED</div>
              <div className="text-xs text-red-300 font-mono mt-0.5">YOLO Auto-Evasion triggered. Ascending immediately.</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Primary Telemetry Dials Panel */}
      <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col gap-4 bg-slate-950/40 backdrop-blur-xl">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold tracking-widest font-mono text-cyan-400">HUD TELEMETRY</span>
          </div>
          <span className="text-[10px] font-mono text-white/40">SYS_VER 1.0.0</span>
        </div>

        {/* Grid of Telemetry values */}
        <div className="grid grid-cols-2 gap-3 text-white">
          {/* Altitude */}
          <div className="bg-white/5 border border-white/5 p-3 rounded-xl flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-white/50 font-mono uppercase">
              <span>Altitude</span>
              <Gauge className="w-3 h-3 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold font-mono tracking-tighter">
              {telemetry.altitude.toFixed(1)} <span className="text-xs font-normal text-white/50">m</span>
            </div>
            <div className="text-[9px] font-mono text-emerald-400 flex items-center gap-1">
              <span>V. Speed:</span>
              <span>{telemetry.verticalSpeed >= 0 ? '+' : ''}{telemetry.verticalSpeed.toFixed(1)} m/s</span>
            </div>
          </div>

          {/* Speed */}
          <div className="bg-white/5 border border-white/5 p-3 rounded-xl flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-white/50 font-mono uppercase">
              <span>Ground Speed</span>
              <Compass className="w-3 h-3 text-cyan-400" />
            </div>
            <div className="text-2xl font-bold font-mono tracking-tighter">
              {telemetry.speed.toFixed(1)} <span className="text-xs font-normal text-white/50">km/h</span>
            </div>
            <div className="text-[9px] font-mono text-cyan-400">
              Motor RPM: {telemetry.rpm}
            </div>
          </div>

          {/* Battery */}
          <div className="bg-white/5 border border-white/5 p-3 rounded-xl flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-white/50 font-mono uppercase">
              <span>Battery Cells</span>
              <Battery className="w-3 h-3 text-orange-400" />
            </div>
            <div className="text-2xl font-bold font-mono tracking-tighter flex items-baseline gap-1">
              <span className={telemetry.battery < 25 ? 'text-red-400 animate-pulse' : 'text-white'}>
                {telemetry.battery.toFixed(1)}%
              </span>
            </div>
            <div className="text-[9px] font-mono text-white/40 flex justify-between">
              <span>Volts: {telemetry.voltage}V</span>
              <span>Health: {telemetry.batteryHealth}%</span>
            </div>
          </div>

          {/* Environmental Winds */}
          <div className="bg-white/5 border border-white/5 p-3 rounded-xl flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-white/50 font-mono uppercase">
              <span>Local Wind</span>
              <Wind className="w-3 h-3 text-purple-400" />
            </div>
            <div className="text-2xl font-bold font-mono tracking-tighter">
              {wind.speed.toFixed(1)} <span className="text-xs font-normal text-white/50">m/s</span>
            </div>
            <div className="text-[9px] font-mono text-purple-400 flex justify-between">
              <span>Dir: {wind.direction.toFixed(0)}°</span>
              <span>Temp: {wind.temperature.toFixed(1)}°C</span>
            </div>
          </div>
        </div>

        {/* GPS coordinates & distance bar */}
        <div className="bg-white/5 border border-white/5 p-3 rounded-xl flex flex-col gap-2 text-white font-mono text-xs">
          <div className="flex justify-between text-[9px] text-white/50 uppercase">
            <span>GPS Satellite coordinates</span>
            <MapPin className="w-3 h-3 text-cyan-400" />
          </div>
          <div className="flex justify-between text-white/80 font-bold">
            <span>LAT: {telemetry.gpsLat.toFixed(5)}</span>
            <span>LON: {telemetry.gpsLon.toFixed(5)}</span>
          </div>
          {/* Progress bar */}
          <div className="space-y-1 mt-1">
            <div className="flex justify-between text-[9px] text-white/50">
              <span>Distance Left: {telemetry.distance.toFixed(1)} m</span>
              <span>ETA: {telemetry.eta} s ({progressPercent}%)</span>
            </div>
            <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-gradient-to-r from-cyan-400 to-emerald-400 h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. YOLOv8 FPV Camera HUD Overlay (PIP) */}
      <div className="glass-panel p-4 rounded-2xl border border-white/10 bg-slate-950/40 backdrop-blur-xl flex flex-col gap-2">
        <div className="flex justify-between items-center text-xs text-cyan-400 font-bold tracking-widest font-mono">
          <span className="flex items-center gap-1">
            <Eye className="w-4 h-4 text-cyan-400" />
            YOLOv8 FPV CAMERA FEED
          </span>
          <span className="px-2 py-0.5 rounded bg-cyan-950/60 text-[9px] text-cyan-300 border border-cyan-500/30 animate-pulse">
            LIVE ML DETECT
          </span>
        </div>

        {/* The screen container */}
        <div className="w-full aspect-[16/10] bg-zinc-950 border border-white/10 rounded-xl relative overflow-hidden flex items-center justify-center">
          
          {/* Camera Static lines overlay */}
          <div className="absolute inset-0 bg-scanlines pointer-events-none opacity-20" />
          
          {/* Camera Crosshairs */}
          <div className="absolute w-8 h-8 border border-cyan-400/20 rounded-full pointer-events-none" />
          <div className="absolute w-12 h-[1px] bg-cyan-400/20 pointer-events-none" />
          <div className="absolute h-12 w-[1px] bg-cyan-400/20 pointer-events-none" />
          
          {/* Render camera views */}
          {cameraMode === 'FPV' ? (
            <div className="w-full h-full flex flex-col justify-between p-3 select-none pointer-events-none font-mono">
              <div className="text-[10px] text-white/50 flex justify-between">
                <span>ISO 400</span>
                <span>4K 60FPS</span>
              </div>
              <div className="text-[9px] text-cyan-400/80 self-center">GIMBAL STABILIZED ACTIVE</div>
              <div className="text-[10px] text-white/50 flex justify-between">
                <span>ZOOM: 1.0X</span>
                <span>PITCH: -12°</span>
              </div>
            </div>
          ) : (
            <div className="text-center p-6 text-white/30 text-xs font-mono select-none">
              <button 
                onClick={() => setCameraMode('FPV')}
                className="mt-2 px-3 py-1.5 rounded-lg border border-cyan-500/20 bg-cyan-950/20 hover:bg-cyan-950/40 text-cyan-300 font-bold transition-all text-[11px] pointer-events-auto"
              >
                SWITCH TO FPV CAMERA VIEW
              </button>
            </div>
          )}

          {/* YOLO Bounding Boxes Overlay */}
          {cameraMode === 'FPV' && yoloDetections.map((det) => (
            <div 
              key={det.id}
              className="absolute border border-emerald-400 bg-emerald-500/10 text-emerald-300 font-mono text-[8px] font-bold p-0.5 select-none"
              style={{
                left: `${det.bbox[0]}%`,
                top: `${det.bbox[1]}%`,
                width: `${det.bbox[2] - det.bbox[0]}%`,
                height: `${det.bbox[3] - det.bbox[1]}%`,
                boxShadow: '0 0 10px rgba(16, 185, 129, 0.3)'
              }}
            >
              <div className="absolute bottom-full left-0 bg-emerald-600/90 text-white px-1 py-0.2 rounded-t text-[7px] whitespace-nowrap">
                {det.class} {Math.round(det.confidence * 100)}% ({det.distance}m)
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. LSTM Weather Forecast Card */}
      <div className="glass-panel p-4 rounded-2xl border border-white/10 bg-slate-950/40 backdrop-blur-xl flex flex-col gap-2">
        <div className="text-xs text-purple-400 font-bold tracking-widest font-mono flex items-center gap-1.5">
          <Cpu className="w-4 h-4" />
          LSTM WEATHER PREDICTOR FORECAST
        </div>
        <div className="grid grid-cols-5 gap-1.5 text-center mt-1">
          {forecast.slice(0, 5).map((f, i) => (
            <div key={i} className="bg-white/5 border border-white/5 p-1.5 rounded-lg font-mono text-[9px]">
              <div className="text-white/40">+{f.time_offset}s</div>
              <div className="text-purple-300 font-bold mt-0.5">{f.speed.toFixed(1)}m/s</div>
              <div className="text-white/50 mt-0.5">{f.temperature.toFixed(0)}°C</div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. AI Reasoning Terminal logs */}
      <div className="glass-panel p-4 rounded-2xl border border-white/10 bg-slate-950/40 backdrop-blur-xl flex flex-col gap-2">
        <div className="text-xs text-emerald-400 font-bold tracking-widest font-mono flex items-center justify-between">
          <span className="flex items-center gap-1">
            <Activity className="w-4 h-4 text-emerald-400" />
            AI DECISION ENGINE PROCESSOR LOGS
          </span>
          <span className="text-[9px] text-white/30">ID: THREAD_0</span>
        </div>
        
        <div 
          ref={logContainerRef}
          className="w-full h-32 overflow-y-auto bg-black/60 p-2.5 rounded-xl border border-white/5 font-mono text-[9px] text-emerald-300/90 flex flex-col gap-1.5 leading-relaxed scrollbar-thin"
        >
          {aiLogs.map((log, i) => (
            <div key={i} className="border-b border-white/2">{log}</div>
          ))}
        </div>
      </div>

      {/* 6. Mission abort buttons */}
      <div className="flex gap-2">
        <button 
          onClick={resetMission}
          className="flex-1 p-3 rounded-xl border border-white/10 glass-button text-xs font-bold font-mono tracking-widest flex items-center justify-center gap-2 hover:bg-white/10 text-white transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          RESET SIMULATION
        </button>
      </div>

    </div>
  );
}

// Quick inline useMemo definition
function useMemo(fn: () => any, deps: any[]) {
  const [val, setVal] = useState(fn);
  useEffect(() => {
    setVal(fn());
  }, deps);
  return val;
}
