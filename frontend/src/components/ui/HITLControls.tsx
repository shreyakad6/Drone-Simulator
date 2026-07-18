import { useDroneStore } from '../../store/useDroneStore';
import { Pause, Play, Hand, AlertOctagon, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';

export function HITLControls() {
  const { status, hitlState, setHitlState, setStatus } = useDroneStore();

  if (status === 'IDLE' || status === 'PLANNING' || status === 'COMPLETED' || status === 'ABORTED') {
    return null;
  }

  const togglePause = () => {
    setHitlState({ isPaused: !hitlState.isPaused });
  };

  const toggleOverride = () => {
    setHitlState({ isManualOverride: !hitlState.isManualOverride });
  };

  const triggerRTL = () => {
    setHitlState({ isRTL: true });
    // In a real scenario, this would compute path to startCoords
  };

  const emergencyStop = () => {
    setStatus('ABORTED');
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel p-3 rounded-2xl border border-white/10 flex gap-2 bg-slate-950/60 backdrop-blur-xl pointer-events-auto shadow-2xl"
    >
      <div className="flex items-center gap-2 px-2 border-r border-white/10 mr-1">
        <div className={`w-2 h-2 rounded-full ${hitlState.isManualOverride ? 'bg-orange-500 animate-pulse' : 'bg-cyan-500'}`} />
        <span className="text-[10px] font-bold tracking-widest font-mono text-white/50 uppercase">
          {hitlState.isManualOverride ? "MANUAL" : "AUTO"}
        </span>
      </div>

      <button
        onClick={togglePause}
        className={`p-2.5 rounded-xl border flex items-center gap-1.5 font-mono text-[10px] font-bold transition-all ${
          hitlState.isPaused
            ? 'border-yellow-400 bg-yellow-400/20 text-yellow-300 neon-glow'
            : 'border-white/10 glass-button text-white/70 hover:text-white'
        }`}
      >
        {hitlState.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
        {hitlState.isPaused ? "RESUME" : "PAUSE"}
      </button>

      <button
        onClick={toggleOverride}
        className={`p-2.5 rounded-xl border flex items-center gap-1.5 font-mono text-[10px] font-bold transition-all ${
          hitlState.isManualOverride
            ? 'border-orange-400 bg-orange-400/20 text-orange-300 neon-glow'
            : 'border-white/10 glass-button text-white/70 hover:text-white'
        }`}
      >
        <Hand className="w-4 h-4" />
        OVERRIDE
      </button>

      <button
        onClick={triggerRTL}
        disabled={hitlState.isRTL}
        className={`p-2.5 rounded-xl border flex items-center gap-1.5 font-mono text-[10px] font-bold transition-all ${
          hitlState.isRTL
            ? 'border-cyan-400 bg-cyan-400/20 text-cyan-300 neon-glow cursor-not-allowed'
            : 'border-white/10 glass-button text-white/70 hover:text-white'
        }`}
      >
        <RotateCcw className="w-4 h-4" />
        RTL
      </button>

      <button
        onClick={emergencyStop}
        className="p-2.5 rounded-xl border border-red-500/50 bg-red-950/40 text-red-400 hover:bg-red-950/80 hover:text-red-300 font-mono text-[10px] font-bold transition-all flex items-center gap-1.5"
      >
        <AlertOctagon className="w-4 h-4" />
        E-STOP
      </button>
    </motion.div>
  );
}
