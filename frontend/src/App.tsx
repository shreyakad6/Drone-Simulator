import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { KeyboardControls, Loader } from '@react-three/drei';
import { Scene } from './components/world/Scene';
import { Dashboard } from './components/ui/Dashboard';
import { MissionPanel } from './components/ui/MissionPanel';
import { useDroneStore } from './store/useDroneStore';
import { AnimatePresence, motion } from 'framer-motion';
import { 
  Sun, CloudRain, CloudFog, Snowflake, Clock, 
  Compass, Volume2, VolumeX, BarChart3
} from 'lucide-react';
import { lazy } from 'react';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AlgorithmDashboard } from './components/ui/AlgorithmDashboard';
import { HITLControls } from './components/ui/HITLControls';
import { useKeyboardShortcut } from './hooks/useKeyboardShortcut';

const AlgorithmComparison = lazy(() => import('./components/ui/AlgorithmComparison').then(module => ({ default: module.AlgorithmComparison })));
const MissionReport = lazy(() => import('./components/ui/MissionReport').then(module => ({ default: module.MissionReport })));


export default function App() {
  const { 
    status, 
    aiThinking, 
    weather, 
    setWeather, 
    timeOfDay, 
    setTimeOfDay,
    cameraMode,
    setCameraMode
  } = useDroneStore();

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showComparison, setShowComparison] = useState(false);
  const { hitlState } = useDroneStore();

  useKeyboardShortcut('Escape', () => {
    setShowComparison(false);
  });

  // Format hour values to HH:MM clock representation
  const formatTime = (t: number) => {
    const hours = Math.floor(t);
    const mins = Math.floor((t - hours) * 60);
    const label = t >= 6.0 && t < 18.0 ? 'Day' : 'Night';
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')} (${label})`;
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-black text-white relative">
      
      {/* 1. Canvas 3D Graphics container */}
      <div className={`absolute inset-0 z-0 ${hitlState.isManualOverride ? 'border-[3px] border-orange-500' : ''}`}>
        {hitlState.isManualOverride && (
           <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 text-orange-400 font-bold font-mono tracking-widest uppercase text-xl animate-pulse drop-shadow-lg">
             MANUAL OVERRIDE ACTIVE
           </div>
        )}
        <KeyboardControls
          map={[
            { name: 'forward', keys: ['ArrowUp', 'w', 'W'] },
            { name: 'backward', keys: ['ArrowDown', 's', 'S'] },
            { name: 'left', keys: ['ArrowLeft', 'a', 'A'] },
            { name: 'right', keys: ['ArrowRight', 'd', 'D'] },
            { name: 'up', keys: ['Space'] },
            { name: 'down', keys: ['Shift'] },
          ]}
        >
          <ErrorBoundary>
            <Canvas shadows camera={{ position: [50, 40, 50], fov: 60 }}>
              <Suspense fallback={null}>
                <Scene />
              </Suspense>
            </Canvas>
          </ErrorBoundary>
        </KeyboardControls>
      </div>

      {/* React Three Fiber default canvas loader */}
      <Loader />

      {/* 2. Glassmorphic HTML HUD Overlay */}
      <div className="absolute inset-0 z-10 pointer-events-none p-6 flex flex-col justify-between">
        
        {/* Top Header Bar */}
        <div className="flex justify-between items-start w-full">
          {/* Top Left: Title, Status Diagnostics */}
          <div className="pointer-events-auto flex flex-col gap-1">
            <h1 
              className="text-4xl font-extrabold tracking-tighter bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600 bg-clip-text text-transparent filter drop-shadow-[0_0_15px_rgba(6,182,212,0.4)]"
            >
              DRONEX SIM
            </h1>
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${
                status === 'FLYING' ? 'bg-green-400 animate-pulse' :
                status === 'AVOIDING' ? 'bg-orange-500 animate-bounce' :
                status === 'TAKEOFF' || status === 'LANDING' ? 'bg-yellow-400 animate-pulse' :
                'bg-slate-500'
              }`} />
              <span className="text-xs font-bold font-mono tracking-widest text-white/80 uppercase">
                {status} MODE
              </span>
            </div>
          </div>
          
          {/* Top Center: Environment controls (Weather, Day/Night) */}
          <div className="pointer-events-auto flex gap-4 items-center">
            
            {/* Weather selector panel */}
            <div className="glass-panel p-1.5 flex gap-1 rounded-2xl border border-white/10 bg-slate-950/20 backdrop-blur-xl">
              {[
                { id: 'CLEAR', icon: Sun, label: 'Clear' },
                { id: 'RAIN', icon: CloudRain, label: 'Rain' },
                { id: 'FOG', icon: CloudFog, label: 'Fog' },
                { id: 'SNOW', icon: Snowflake, label: 'Snow' }
              ].map(w => (
                <button
                  key={w.id}
                  onClick={() => setWeather(w.id as any)}
                  className={`p-2 rounded-xl text-white/70 hover:text-white transition-all ${
                    weather === w.id 
                      ? 'bg-cyan-500/25 border border-cyan-400/30 text-cyan-300 neon-glow' 
                      : 'border border-transparent hover:bg-white/5'
                  }`}
                  title={w.label}
                >
                  <w.icon className="w-4 h-4" />
                </button>
              ))}
            </div>

            {/* Time of Day slider */}
            <div className="glass-panel py-1.5 px-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/20 backdrop-blur-xl font-mono text-xs text-white/80">
              <Clock className="w-4 h-4 text-cyan-400 animate-spin-slow" />
              <div className="flex flex-col gap-0.5">
                <span className="text-[9px] text-white/40 uppercase">Time of Day</span>
                <div className="flex items-center gap-2">
                  <input 
                    type="range" 
                    min="0" 
                    max="24" 
                    step="0.1" 
                    value={timeOfDay} 
                    onChange={(e) => setTimeOfDay(parseFloat(e.target.value))}
                    className="w-24 accent-cyan-400 h-1 rounded-full cursor-pointer bg-white/10"
                  />
                  <span className="font-bold text-[10px] whitespace-nowrap">{formatTime(timeOfDay)}</span>
                </div>
              </div>
            </div>

            {/* Sound Toggler */}
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="glass-panel p-3.5 rounded-2xl border border-white/10 hover:bg-white/5 text-white/70 hover:text-white transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-white/30" />}
            </button>
            
            <button
              onClick={() => setShowComparison(true)}
              className="glass-panel p-3.5 rounded-2xl border border-white/10 hover:bg-white/5 text-cyan-400 hover:text-cyan-300 transition-colors flex items-center gap-2 font-mono text-xs font-bold"
            >
              <BarChart3 className="w-4 h-4" />
              ANALYTICS
            </button>
          </div>
          
          {/* Top Right: Telemetry Dashboard (PIP camera) */}
          <div className="pointer-events-auto">
            {(status !== 'IDLE' && status !== 'PLANNING' && status !== 'COMPLETED') && <Dashboard />}
          </div>
        </div>

        {/* Center Section: AI Thinking Loader overlay */}
        <AnimatePresence>
          {aiThinking && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            >
              <div className="glass-panel p-8 rounded-3xl flex flex-col items-center justify-center bg-slate-950/60 backdrop-blur-xl border border-cyan-500/25 shadow-2xl shadow-cyan-500/10">
                <div className="relative w-16 h-16 mb-4 flex items-center justify-center">
                  <div className="absolute w-full h-full border-4 border-t-cyan-400 border-r-cyan-400 border-b-transparent border-l-transparent rounded-full animate-spin" />
                  <Compass className="w-6 h-6 text-cyan-400 animate-pulse" />
                </div>
                <h2 className="text-sm font-bold font-mono text-cyan-400 tracking-widest uppercase">{aiThinking}</h2>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Section: Mission Planner / Camera Modes */}
        <div className="pointer-events-auto flex justify-between items-end w-full">
           
           {/* Left Bottom Panel: Planner and Algorithms */}
           <div className="flex gap-4 items-end pointer-events-none">
              {(status === 'IDLE' || status === 'PLANNING') && <div className="pointer-events-auto w-96"><MissionPanel /></div>}
              <div className="pointer-events-auto">
                 <AlgorithmDashboard />
              </div>
           </div>
           
           {/* Right Bottom Panel: Camera mode selector & HITL */}
           <div className="flex flex-col gap-2 items-end">
             <HITLControls />
             {status !== 'IDLE' && status !== 'PLANNING' && (
               <div className="glass-panel p-2 flex gap-1.5 rounded-2xl border border-white/10 bg-slate-950/30 backdrop-blur-xl items-center pointer-events-auto">
                 <span className="text-[9px] font-bold tracking-widest font-mono text-white/40 uppercase px-2">CAMERA VIEW</span>
                 {[
                   { id: 'ORBIT', label: 'Free' },
                   { id: 'FOLLOW', label: 'Follow' },
                   { id: 'FPV', label: 'FPV' },
                   { id: 'TOP', label: 'Top' },
                   { id: 'CINEMATIC', label: 'Cinema' }
                 ].map((c) => (
                   <button 
                    key={c.id}
                    onClick={() => setCameraMode(c.id as any)}
                    className={`px-3 py-1.5 text-[10px] font-bold tracking-wider rounded-xl transition-all font-mono uppercase ${
                      cameraMode === c.id 
                        ? 'bg-cyan-500/25 border border-cyan-400/30 text-cyan-300 neon-glow' 
                        : 'border border-transparent text-white/60 hover:text-white'
                    }`}
                   >
                     {c.label}
                   </button>
                 ))}
               </div>
             )}
           </div>
        </div>
      </div>
      
      {/* 3. Modal Layers */}
      <AnimatePresence>
        {showComparison && (
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center bg-black/50 z-50"><div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin"></div></div>}>
            <AlgorithmComparison onClose={() => setShowComparison(false)} />
          </Suspense>
        )}
      </AnimatePresence>

      {/* 4. Modal Layer: Post-Flight Summary Analytics Report */}
      <AnimatePresence>
        {status === 'COMPLETED' && (
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center bg-black/50 z-50"><div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin"></div></div>}>
            <MissionReport />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  );
}
