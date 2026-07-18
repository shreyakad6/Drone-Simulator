import { useDroneStore } from '../../store/useDroneStore';
import { 
  Award, Clock, AlertCircle, Fuel, 
  RotateCcw, Download, Printer, CheckCircle
} from 'lucide-react';
import { motion } from 'framer-motion';

export function MissionReport() {
  const { 
    telemetry, 
    flightDuration, 
    telemetryLog, 
    safetyScore, 
    efficiencyScore, 
    resetMission,
          } = useDroneStore();

  const totalObstacles = telemetryLog.filter(t => t.obstacle_detected > 0).length;
  
  // Calculate average speed
  const avgSpeed = telemetryLog.length > 0 
    ? telemetryLog.reduce((acc, t) => acc + t.speed, 0) / telemetryLog.length 
    : 0;

  // Export flight log as CSV
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Timestamp (s),Altitude (m),Speed (km/h),Battery (%),Wind Speed (m/s),Motor RPM,Obstacle Detected\n";
    
    telemetryLog.forEach(t => {
      csvContent += `${t.timestamp},${t.altitude.toFixed(2)},${t.speed.toFixed(2)},${t.battery.toFixed(2)},${t.wind_speed.toFixed(2)},${t.rpm},${t.obstacle_detected}\n`;
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `drone_flight_log_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Generate SVG Line chart path for telemetry logs
  const renderChartPath = (dataKey: 'altitude' | 'speed' | 'battery', maxVal: number) => {
    if (telemetryLog.length < 2) return "";
    
    const width = 300;
    const height = 80;
    const padding = 5;
    
    const pts = telemetryLog.map((t, idx) => {
      const x = padding + (idx / (telemetryLog.length - 1)) * (width - 2 * padding);
      const val = t[dataKey];
      // Invert Y coordinate since SVG 0 is top
      const y = height - padding - (val / maxVal) * (height - 2 * padding);
      return `${x},${y}`;
    });
    
    return `M ${pts.join(" L ")}`;
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 pointer-events-auto"
    >
      <div 
        className="glass-panel p-8 rounded-3xl w-full max-w-2xl bg-slate-950/80 border border-white/10 flex flex-col gap-6 text-white overflow-y-auto max-h-[90vh]"
        style={{ boxShadow: '0 0 40px rgba(0, 242, 255, 0.25)' }}
      >
        
        {/* Header */}
        <div className="flex items-center gap-4 border-b border-white/10 pb-4">
          <CheckCircle className="w-12 h-12 text-emerald-400 shrink-0" />
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Mission Report</h2>
            <p className="text-xs text-white/50 font-mono">Autonomous Drone Navigation Log Summary</p>
          </div>
          <div className="ml-auto text-right font-mono text-[10px] text-white/40">
            <div>FLIGHT_ID: {Math.random().toString(36).substring(2, 9).toUpperCase()}</div>
            <div>STATUS: SUCCESSFUL_LANDING</div>
          </div>
        </div>

        {/* Dynamic score dials */}
        <div className="grid grid-cols-2 gap-4">
          {/* Safety Score card */}
          <div className="bg-white/5 border border-white/5 p-4 rounded-2xl flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="32" cy="32" r="28" className="stroke-white/10 fill-none" strokeWidth="4" />
                <circle 
                  cx="32" cy="32" r="28" 
                  className="stroke-emerald-400 fill-none transition-all duration-1000" 
                  strokeWidth="4" 
                  strokeDasharray={`${2 * Math.PI * 28}`}
                  strokeDashoffset={`${2 * Math.PI * 28 * (1 - safetyScore / 100)}`}
                />
              </svg>
              <span className="absolute text-sm font-bold font-mono">{safetyScore}%</span>
            </div>
            <div>
              <div className="text-xs text-white/50 font-mono flex items-center gap-1 uppercase">
                <Award className="w-3.5 h-3.5 text-emerald-400" />
                Safety Rating
              </div>
              <p className="text-[10px] text-emerald-300 font-mono mt-1">
                {safetyScore >= 90 ? "Excellent hazard avoidance." : safetyScore >= 75 ? "Standard safety parameters met." : "Airspace risk warnings resolved."}
              </p>
            </div>
          </div>

          {/* Efficiency Score card */}
          <div className="bg-white/5 border border-white/5 p-4 rounded-2xl flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="32" cy="32" r="28" className="stroke-white/10 fill-none" strokeWidth="4" />
                <circle 
                  cx="32" cy="32" r="28" 
                  className="stroke-cyan-400 fill-none transition-all duration-1000" 
                  strokeWidth="4" 
                  strokeDasharray={`${2 * Math.PI * 28}`}
                  strokeDashoffset={`${2 * Math.PI * 28 * (1 - efficiencyScore / 100)}`}
                />
              </svg>
              <span className="absolute text-sm font-bold font-mono">{efficiencyScore}%</span>
            </div>
            <div>
              <div className="text-xs text-white/50 font-mono flex items-center gap-1 uppercase">
                <Fuel className="w-3.5 h-3.5 text-cyan-400" />
                Power Efficiency
              </div>
              <p className="text-[10px] text-cyan-300 font-mono mt-1">
                Optimized rotor torque control.
              </p>
            </div>
          </div>
        </div>

        {/* Key telemetry results */}
        <div className="grid grid-cols-4 gap-3 text-center">
          <div className="bg-white/3 p-3 rounded-xl border border-white/2">
            <div className="text-[9px] text-white/40 font-mono uppercase">Duration</div>
            <div className="text-lg font-bold font-mono mt-0.5 flex items-center justify-center gap-1">
              <Clock className="w-3.5 h-3.5 text-white/50" />
              {flightDuration.toFixed(0)} <span className="text-[10px] font-normal">s</span>
            </div>
          </div>
          <div className="bg-white/3 p-3 rounded-xl border border-white/2">
            <div className="text-[9px] text-white/40 font-mono uppercase">Avg Speed</div>
            <div className="text-lg font-bold font-mono mt-0.5">
              {avgSpeed.toFixed(1)} <span className="text-[10px] font-normal">km/h</span>
            </div>
          </div>
          <div className="bg-white/3 p-3 rounded-xl border border-white/2">
            <div className="text-[9px] text-white/40 font-mono uppercase">Evasions</div>
            <div className="text-lg font-bold font-mono mt-0.5 text-orange-300 flex items-center justify-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 text-orange-400" />
              {totalObstacles}
            </div>
          </div>
          <div className="bg-white/3 p-3 rounded-xl border border-white/2">
            <div className="text-[9px] text-white/40 font-mono uppercase">Battery Decay</div>
            <div className="text-lg font-bold font-mono mt-0.5 text-red-300">
              -{(100 - telemetry.battery).toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Telemetry Charts */}
        <div className="grid grid-cols-2 gap-4">
          {/* Altitude Profile */}
          <div className="bg-white/3 border border-white/5 p-4 rounded-xl flex flex-col gap-2">
            <span className="text-[10px] text-white/50 font-bold tracking-widest font-mono uppercase">Altitude Profile</span>
            <div className="w-full h-20 bg-black/40 border border-white/5 rounded-lg overflow-hidden relative">
              <svg className="w-full h-full">
                <path 
                  d={renderChartPath('altitude', 40.0)} 
                  fill="none" 
                  stroke="#10b981" 
                  strokeWidth="2" 
                />
              </svg>
              <div className="absolute top-1 right-2 text-[8px] font-mono text-white/30">MAX: 25.0m</div>
            </div>
          </div>

          {/* Speed Profile */}
          <div className="bg-white/3 border border-white/5 p-4 rounded-xl flex flex-col gap-2">
            <span className="text-[10px] text-white/50 font-bold tracking-widest font-mono uppercase">Speed Profile</span>
            <div className="w-full h-20 bg-black/40 border border-white/5 rounded-lg overflow-hidden relative">
              <svg className="w-full h-full">
                <path 
                  d={renderChartPath('speed', 60.0)} 
                  fill="none" 
                  stroke="#0ea5e9" 
                  strokeWidth="2" 
                />
              </svg>
              <div className="absolute top-1 right-2 text-[8px] font-mono text-white/30">MAX: 57.6km/h</div>
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-3 border-t border-white/10 pt-5 mt-2">
          <button 
            onClick={handleExportCSV}
            className="px-4 py-3 rounded-xl border border-white/15 hover:bg-white/5 transition-all text-xs font-bold font-mono tracking-widest flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-cyan-400" />
            EXPORT CSV DATA
          </button>
          
          <button 
            onClick={() => window.print()}
            className="px-4 py-3 rounded-xl border border-white/15 hover:bg-white/5 transition-all text-xs font-bold font-mono tracking-widest flex items-center gap-2"
          >
            <Printer className="w-4 h-4 text-purple-400" />
            PRINT PDF REPORT
          </button>

          <button 
            onClick={resetMission}
            className="ml-auto px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-cyan-300 text-black hover:scale-[1.02] transition-all text-xs font-bold font-mono tracking-widest flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            RESTART SIMULATOR
          </button>
        </div>

      </div>
    </motion.div>
  );
}
