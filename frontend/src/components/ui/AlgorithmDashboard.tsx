import { useDroneStore } from '../../store/useDroneStore';
import type { AlgorithmType } from '../../store/useDroneStore';
import { Network, Zap, Shield, Cpu, Brain, Navigation, LayoutList, Layers } from 'lucide-react';

const ALGORITHMS: { id: AlgorithmType, name: string, desc: string, icon: any, color: string }[] = [
  { id: 'A*', name: 'A* Search', desc: 'Classical heuristic pathfinding.', icon: Navigation, color: 'text-cyan-400' },
  { id: 'RRT*', name: 'RRT*', desc: 'Rapidly-exploring random tree for dynamic spaces.', icon: Network, color: 'text-orange-400' },
  { id: 'PPO', name: 'PPO RL', desc: 'Proximal Policy Optimization for fast convergence.', icon: Zap, color: 'text-yellow-400' },
  { id: 'SAC', name: 'Soft Actor-Critic', desc: 'Max entropy RL for robust exploration.', icon: Shield, color: 'text-emerald-400' },
  { id: 'DQN', name: 'Deep Q-Network', desc: 'Discrete action space baseline.', icon: LayoutList, color: 'text-blue-400' },
  { id: 'AHRLN', name: 'AHRLN Hybrid', desc: 'Advanced hybrid network.', icon: Layers, color: 'text-purple-400' },
  { id: 'HPGAN', name: 'HPGAN', desc: 'Generative adversarial navigation.', icon: Brain, color: 'text-pink-400' },
];

export function AlgorithmDashboard() {
  const { selectedAlgorithm, setSelectedAlgorithm, algorithmMetrics, status, hitlState } = useDroneStore();

  const isLocked = status === 'FLYING' && !hitlState.isManualOverride;

  return (
    <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col gap-4 bg-slate-950/40 backdrop-blur-xl w-96 pointer-events-auto">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold tracking-widest font-mono text-cyan-400 flex items-center gap-2">
          <Cpu className="w-4 h-4" />
          ALGORITHM MATRIX
        </h2>
        <span className="text-[10px] font-mono text-white/50">v2.4 (NEURAL)</span>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-[10px] font-bold tracking-widest text-white/40 uppercase font-mono">Select Core Engine</label>
        <div className="grid grid-cols-2 gap-2">
          {ALGORITHMS.map(algo => (
            <button
              key={algo.id}
              onClick={() => setSelectedAlgorithm(algo.id)}
              disabled={isLocked}
              className={`p-2 rounded-xl border text-left flex items-start gap-2 transition-all ${
                selectedAlgorithm === algo.id
                  ? 'border-cyan-400 bg-cyan-400/20 neon-glow cursor-default'
                  : isLocked
                    ? 'border-white/5 bg-white/2 opacity-50 cursor-not-allowed'
                    : 'border-white/10 bg-white/5 hover:bg-white/10 cursor-pointer'
              }`}
            >
              <algo.icon className={`w-4 h-4 mt-0.5 shrink-0 ${selectedAlgorithm === algo.id ? algo.color : 'text-white/40'}`} />
              <div className="flex flex-col">
                <span className={`text-[11px] font-bold font-mono ${selectedAlgorithm === algo.id ? 'text-white' : 'text-white/60'}`}>
                  {algo.name}
                </span>
                <span className="text-[8px] text-white/40 leading-tight mt-0.5">{algo.desc}</span>
              </div>
            </button>
          ))}
        </div>
        {isLocked && (
           <div className="text-[9px] text-orange-400 font-mono text-center">Locked during autonomous flight. Trigger Manual Override to switch.</div>
        )}
      </div>

      {algorithmMetrics && algorithmMetrics.navigation_accuracy !== undefined && (
        <div className="bg-white/5 border border-white/10 rounded-xl p-3 mt-2 flex flex-col gap-2">
          <label className="text-[10px] font-bold tracking-widest text-white/40 uppercase font-mono border-b border-white/10 pb-1">
            Real-Time {selectedAlgorithm} Metrics
          </label>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[10px] font-mono">
            <div className="flex justify-between">
              <span className="text-white/50">Accuracy</span>
              <span className="text-emerald-400 font-bold">{algorithmMetrics.navigation_accuracy.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">F1 Score</span>
              <span className="text-cyan-400 font-bold">{algorithmMetrics.f1_score.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">Energy/m</span>
              <span className="text-yellow-400 font-bold">{algorithmMetrics.energy_consumption.toFixed(2)} W</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">Comp. Time</span>
              <span className="text-purple-400 font-bold">{algorithmMetrics.computational_time.toFixed(1)} ms</span>
            </div>
            {algorithmMetrics.reward > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-white/50">Reward</span>
                  <span className="text-green-400 font-bold">{algorithmMetrics.reward.toFixed(1)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Loss</span>
                  <span className="text-red-400 font-bold">{algorithmMetrics.loss.toFixed(3)}</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
