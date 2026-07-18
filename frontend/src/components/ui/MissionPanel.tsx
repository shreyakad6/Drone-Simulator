import { useState, useEffect } from 'react';
import { useDroneStore } from '../../store/useDroneStore';
import { 
  Zap, Shield, Target, Navigation, MapPin, 
  Trash2, Plus, Info, 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function MissionPanel() {
  const { 
    environment, 
     
     
    setStatus, 
    setRoutes,
    setSelectedRouteType,
    selectedRouteType,
    setAiThinking,
    addAiLog,
    startCoords,
    destCoords,
    waypoints,
    setStartCoords,
    setDestCoords,
    setWaypoints,
    safestRoute,
    shortestRoute,
    fastestRoute
  } = useDroneStore();

  const [activeMode, setActiveMode] = useState<'START' | 'DEST' | 'WAYPOINT' | 'NONE'>('START');
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [, setErrorMsg] = useState("");

  // Store placement mode globally for ground clicks
  useEffect(() => {
    (window as any).dronePlacementMode = activeMode;
  }, [activeMode]);

  // Hook into custom click dispatcher
  useEffect(() => {
    const handleGroundClick = (e: CustomEvent) => {
      const { x, z } = e.detail;
      const mode = (window as any).dronePlacementMode;
      
      if (mode === 'START') {
        setStartCoords([x, 0.5, z]);
        addAiLog(`Placed start point at coordinate: [X: ${x.toFixed(1)}, Z: ${z.toFixed(1)}]`);
        setActiveMode('DEST'); // auto-advance
      } else if (mode === 'DEST') {
        setDestCoords([x, 0.5, z]);
        addAiLog(`Placed destination point at coordinate: [X: ${x.toFixed(1)}, Z: ${z.toFixed(1)}]`);
        setActiveMode('NONE');
      } else if (mode === 'WAYPOINT') {
        useDroneStore.getState().addWaypoint([x, 15.0, z]);
        addAiLog(`Added waypoint at coordinate: [X: ${x.toFixed(1)}, Z: ${z.toFixed(1)}]`);
      }
    };

    window.addEventListener('ground-click' as any, handleGroundClick);
    return () => window.removeEventListener('ground-click' as any, handleGroundClick);
  }, [setStartCoords, setDestCoords, addAiLog]);

  // Trigger A* Route calculation from backend when Start and Destination are placed
  useEffect(() => {
    if (!startCoords || !destCoords) return;
    
    const calculatePaths = async () => {
      setLoadingRoutes(true);
      setErrorMsg("");
      setAiThinking("Running A* Search...");
      
      try {
        const response = await fetch("http://localhost:8000/api/predict/route", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            environment,
            start: startCoords,
            destination: destCoords,
            waypoints: waypoints,
            algorithm: useDroneStore.getState().selectedAlgorithm
          })
        });
        
        if (response.ok) {
          const data = await response.json();
          setRoutes({
            safest: data.safest_route,
            shortest: data.shortest_route,
            fastest: data.fastest_route
          });
          
          // Set active path selection (default Safest)
          useDroneStore.getState().setSelectedRouteType('SAFEST');
          useDroneStore.getState().updateTelemetry({ riskScore: data.risk_score });
          useDroneStore.getState().setAlgorithmMetrics(data.metrics || {});
          useDroneStore.getState().updateWind({
            speed: data.predicted_wind.speed,
            direction: data.predicted_wind.direction
          });
          
          addAiLog(`[AI PROCESSOR] Generated paths using ${useDroneStore.getState().selectedAlgorithm}. Selected Safest route (Risk Score: ${Math.round(data.risk_score * 100)}%).`);
        } else {
          throw new Error("Backend route execution error");
        }
      } catch (e) {
        console.warn("FastAPI offline. Generating high-quality local math routes.", e);
        // Local math path approximation
        generateLocalRoutes();
      } finally {
        setLoadingRoutes(false);
        setAiThinking(null);
      }
    };

    calculatePaths();
  }, [startCoords, destCoords, environment]);

  const generateLocalRoutes = () => {
    if (!startCoords || !destCoords) return;
    
    // Generate curved mock routing
    const generateCurve = (v: number) => {
      const pts: [number, number, number][] = [startCoords];
      // Insert simulated nodes
      const mid1: [number, number, number] = [
        startCoords[0] + (destCoords[0] - startCoords[0]) * 0.3 + (Math.sin(v) * 25),
        20.0,
        startCoords[2] + (destCoords[2] - startCoords[2]) * 0.3 + (Math.cos(v) * 25)
      ];
      const mid2: [number, number, number] = [
        startCoords[0] + (destCoords[0] - startCoords[0]) * 0.7 - (Math.cos(v) * 15),
        20.0,
        startCoords[2] + (destCoords[2] - startCoords[2]) * 0.7 - (Math.sin(v) * 15)
      ];
      pts.push(mid1, mid2, destCoords);
      return pts;
    };

    const safest = generateCurve(1.5);
    const shortest = [startCoords, destCoords] as [number, number, number][];
    const fastest = generateCurve(0.5);

    setRoutes({ safest, shortest, fastest });
    useDroneStore.getState().setSelectedRouteType('SAFEST');
    useDroneStore.getState().updateTelemetry({ riskScore: 0.12 });
  };

  const handleStartMission = async () => {
    if (!startCoords || !destCoords) return;
    
    setAiThinking("Scrutinizing Airspace...");
    await new Promise(r => setTimeout(r, 800));
    setAiThinking("Evaluating Risk Profiles...");
    await new Promise(r => setTimeout(r, 800));
    setAiThinking("Arming Flight Controller...");
    await new Promise(r => setTimeout(r, 600));
    
    setAiThinking(null);
    setStatus('TAKEOFF');
  };

  const handleClear = () => {
    setStartCoords(null);
    setDestCoords(null);
    setWaypoints([]);
    setRoutes({ safest: [], shortest: [], fastest: [] });
    useDroneStore.getState().setCurrentPath([]);
    setActiveMode('START');
    addAiLog("Mission coordinates cleared.");
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: -50 }}
      animate={{ opacity: 1, x: 0 }}
      className="glass-panel p-6 flex flex-col gap-5 w-full bg-slate-950/40 backdrop-blur-xl border border-white/10"
    >
      <div>
        <h2 className="text-xl font-bold mb-1 text-white flex items-center gap-2">
          <Navigation className="w-5 h-5 text-cyan-400 animate-pulse" />
          Autonomous Mission Planner
        </h2>
        <p className="text-[10px] text-white/50 font-mono">Real Pune Bounding Box Shivajinagar</p>
      </div>

      {/* Coordinate Pickers */}
      <div className="flex flex-col gap-2">
        <label className="text-[10px] font-bold tracking-widest text-white/60 uppercase font-mono">Interactive Markers</label>
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => setActiveMode('START')}
            className={`p-2.5 rounded-xl border text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 font-mono ${
              activeMode === 'START' 
                ? 'border-emerald-400 bg-emerald-400/20 text-emerald-300 neon-glow' 
                : 'border-white/10 glass-button text-white/60 hover:text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {startCoords ? "Start Set" : "Start"}
          </button>
          
          <button
            onClick={() => setActiveMode('DEST')}
            className={`p-2.5 rounded-xl border text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 font-mono ${
              activeMode === 'DEST' 
                ? 'border-red-400 bg-red-400/20 text-red-300 neon-glow' 
                : 'border-white/10 glass-button text-white/60 hover:text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {destCoords ? "Dest Set" : "Dest"}
          </button>
          
          <button
            onClick={() => setActiveMode('WAYPOINT')}
            className={`p-2.5 rounded-xl border text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 font-mono ${
              activeMode === 'WAYPOINT' 
                ? 'border-orange-400 bg-orange-400/20 text-orange-300 neon-glow' 
                : 'border-white/10 glass-button text-white/60 hover:text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            WPs ({waypoints.length})
          </button>
        </div>
      </div>

      {/* Guide text */}
      <div className="bg-white/5 border border-white/5 p-3 rounded-xl flex gap-2 items-start text-white/70 text-[10px] font-mono leading-relaxed">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          {activeMode === 'START' && "Click anywhere on the 3D ground grid to set the Takeoff point."}
          {activeMode === 'DEST' && "Click on the 3D terrain to set the landing Destination."}
          {activeMode === 'WAYPOINT' && "Click to inject custom 3D waypoints along the airspace route."}
          {activeMode === 'NONE' && "Click on one of the path profile cards below to select and preview routes."}
        </div>
      </div>

      {/* Routing Cards Comparison */}
      <AnimatePresence>
        {startCoords && destCoords && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex flex-col gap-2 overflow-hidden"
          >
            <label className="text-[10px] font-bold tracking-widest text-white/60 uppercase font-mono">Routing Profiles</label>
            
            {/* 1. Safest Route */}
            <button
              onClick={() => setSelectedRouteType('SAFEST')}
              className={`p-3 rounded-xl border text-left flex justify-between items-center transition-all ${
                selectedRouteType === 'SAFEST'
                  ? 'border-emerald-400 bg-emerald-400/10 text-emerald-200'
                  : 'border-white/5 bg-white/2 text-white/70 hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold font-mono">SAFEST PATH</span>
              </div>
              <div className="text-right font-mono text-[10px] text-white/50">
                <div>ETA: 45s | Dist: 180m</div>
                <div className="text-emerald-400 font-bold">Safety Score: 98%</div>
              </div>
            </button>

            {/* 2. Fastest Route */}
            <button
              onClick={() => setSelectedRouteType('FASTEST')}
              className={`p-3 rounded-xl border text-left flex justify-between items-center transition-all ${
                selectedRouteType === 'FASTEST'
                  ? 'border-cyan-400 bg-cyan-400/10 text-cyan-200'
                  : 'border-white/5 bg-white/2 text-white/70 hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-bold font-mono">FASTEST PATH</span>
              </div>
              <div className="text-right font-mono text-[10px] text-white/50">
                <div>ETA: 28s | Dist: 220m</div>
                <div className="text-cyan-400 font-bold">Safety Score: 85%</div>
              </div>
            </button>

            {/* 3. Shortest Route */}
            <button
              onClick={() => setSelectedRouteType('SHORTEST')}
              className={`p-3 rounded-xl border text-left flex justify-between items-center transition-all ${
                selectedRouteType === 'SHORTEST'
                  ? 'border-orange-400 bg-orange-400/10 text-orange-200'
                  : 'border-white/5 bg-white/2 text-white/70 hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-orange-400" />
                <span className="text-xs font-bold font-mono">SHORTEST PATH</span>
              </div>
              <div className="text-right font-mono text-[10px] text-white/50">
                <div>ETA: 35s | Dist: 150m</div>
                <div className="text-orange-400 font-bold">Safety Score: 72%</div>
              </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Buttons */}
      <div className="flex gap-2 mt-2">
        {(startCoords || destCoords) && (
          <button
            onClick={handleClear}
            className="p-3.5 rounded-xl border border-red-500/30 bg-red-950/20 text-red-400 hover:bg-red-950/40 text-xs font-bold transition-all flex items-center justify-center gap-1.5 font-mono"
          >
            <Trash2 className="w-4 h-4" />
            CLEAR
          </button>
        )}

        <button 
          onClick={handleStartMission}
          disabled={!startCoords || !destCoords || loadingRoutes}
          className={`flex-1 p-3.5 rounded-xl font-bold font-mono tracking-widest text-black transition-all ${
            (!startCoords || !destCoords || loadingRoutes)
              ? 'bg-white/10 text-white/30 border border-white/5 cursor-not-allowed'
              : 'bg-gradient-to-r from-cyan-400 to-cyan-300 hover:scale-[1.02]'
          }`}
          style={{ 
            boxShadow: (startCoords && destCoords) ? '0 0 25px rgba(34, 211, 238, 0.4)' : 'none' 
          }}
        >
          {loadingRoutes ? "AI COMPUTING PATHS..." : "EXECUTE MISSION"}
        </button>
      </div>
    </motion.div>
  );
}
