import { useEffect, useState } from 'react';
import { useDroneStore } from '../../store/useDroneStore';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  
} from 'recharts';
import { Download, X, Award, Activity,  } from 'lucide-react';
import { motion } from 'framer-motion';

export function AlgorithmComparison({ onClose }: { onClose: () => void }) {
  const { comparisonData, fetchComparisonData } = useDroneStore();
  const [recommendation, setRecommendation] = useState<{recommended: string, reason: string} | null>(null);

  useEffect(() => {
    fetchComparisonData();
    
    // Fetch recommendation
    fetch("http://localhost:8000/api/algorithms/recommend")
      .then(r => r.json())
      .then(d => setRecommendation(d))
      .catch(e => console.log(e));
  }, []);

  const handleExportCSV = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/dataset/export");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `drone_missions_${new Date().getTime()}.csv`;
      a.click();
    } catch (e) {
      console.log("Export failed", e);
    }
  };

  const radarData = comparisonData.map(d => ({
    subject: d.algorithm,
    Accuracy: d.avg_accuracy,
    F1: d.avg_f1,
    Safety: d.avg_safety,
    Efficiency: 100 - (d.avg_energy / 3), // Normalize
    Speed: 100 - (d.avg_time / 2) // Normalize
  }));

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-4 z-50 glass-panel rounded-3xl border border-white/10 bg-slate-950/90 backdrop-blur-3xl overflow-hidden flex flex-col font-mono pointer-events-auto"
    >
      <div className="flex justify-between items-center p-6 border-b border-white/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400 flex items-center gap-3">
            <Activity className="text-cyan-400 w-6 h-6" />
            Algorithm Analytics Dashboard
          </h1>
          <p className="text-xs text-white/50 mt-1">Compare navigation heuristics, RL models, and generative policies</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleExportCSV} className="px-4 py-2 rounded-xl glass-button border border-white/10 text-xs font-bold text-white flex items-center gap-2 hover:bg-white/10">
            <Download className="w-4 h-4" /> Export CSV Dataset
          </button>
          <button onClick={onClose} className="p-2 rounded-xl border border-white/10 hover:bg-white/10 text-white/70 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
        
        {/* Recommendation Header */}
        {recommendation && (
          <div className="bg-gradient-to-r from-emerald-900/40 to-cyan-900/40 border border-emerald-500/30 rounded-2xl p-6 flex items-center gap-6 shadow-[0_0_30px_rgba(16,185,129,0.1)]">
            <div className="bg-emerald-500/20 p-4 rounded-2xl border border-emerald-500/50">
              <Award className="w-10 h-10 text-emerald-400" />
            </div>
            <div>
              <div className="text-[10px] tracking-widest text-emerald-400/80 uppercase font-bold mb-1">AI Recommendation Engine</div>
              <div className="text-xl font-bold text-white mb-1">Optimal Algorithm: <span className="text-emerald-400">{recommendation.recommended}</span></div>
              <div className="text-xs text-white/60">{recommendation.reason}</div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-6 h-[400px]">
          {/* Radar Chart */}
          <div className="bg-black/40 border border-white/5 rounded-2xl p-4 flex flex-col">
            <h3 className="text-xs font-bold text-white/50 uppercase tracking-widest mb-4">Multivariate Performance</h3>
            <div className="flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                  <PolarGrid stroke="rgba(255,255,255,0.1)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar name="A*" dataKey="Accuracy" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.1} />
                  <Radar name="PPO" dataKey="Safety" stroke="#facc15" fill="#facc15" fillOpacity={0.1} />
                  <Radar name="SAC" dataKey="F1" stroke="#34d399" fill="#34d399" fillOpacity={0.1} />
                  <Tooltip contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bar Chart */}
          <div className="bg-black/40 border border-white/5 rounded-2xl p-4 flex flex-col">
            <h3 className="text-xs font-bold text-white/50 uppercase tracking-widest mb-4">Accuracy vs F1 Score</h3>
            <div className="flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="algorithm" stroke="rgba(255,255,255,0.2)" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} />
                  <YAxis stroke="rgba(255,255,255,0.2)" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} domain={[80, 100]} />
                  <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                  <Bar dataKey="avg_accuracy" name="Accuracy (%)" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="avg_f1" name="F1 Score" fill="#c084fc" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-black/40 border border-white/5 rounded-2xl overflow-hidden mt-4">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-white/5 border-b border-white/10 text-white/50 font-bold tracking-widest">
              <tr>
                <th className="p-4">ALGORITHM</th>
                <th className="p-4">ACCURACY</th>
                <th className="p-4">F1 SCORE</th>
                <th className="p-4">COMP. TIME</th>
                <th className="p-4">ENERGY/M</th>
                <th className="p-4">SAFETY</th>
                <th className="p-4">RUNS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white/80">
              {comparisonData.map((d, i) => (
                <tr key={i} className="hover:bg-white/2 transition-colors">
                  <td className="p-4 font-bold text-cyan-400">{d.algorithm}</td>
                  <td className="p-4">{d.avg_accuracy.toFixed(2)}%</td>
                  <td className="p-4">{d.avg_f1.toFixed(2)}</td>
                  <td className="p-4 text-purple-400">{d.avg_time.toFixed(1)}ms</td>
                  <td className="p-4 text-yellow-400">{d.avg_energy.toFixed(2)}W</td>
                  <td className="p-4 text-emerald-400">{d.avg_safety.toFixed(1)}</td>
                  <td className="p-4">{d.run_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>
    </motion.div>
  );
}
