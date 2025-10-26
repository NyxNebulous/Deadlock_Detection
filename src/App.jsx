import React, { useState, useEffect, useCallback } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Play, Pause, RotateCcw, Settings, Activity, Clock, Database, AlertTriangle, Zap } from 'lucide-react';
import { TransactionManager } from './utils/transactionManager';
import { AdjacencyListWFG, AdjacencyMatrixWFG, HashMapSetsWFG } from './utils/wfgDataStructures';
import GraphVisualization from './components/GraphVisualization';

export default function App() {
  const [isRunning, setIsRunning] = useState(false);
  const [speed, setSpeed] = useState(500);
  const [numTransactions, setNumTransactions] = useState(6);
  const [numResources, setNumResources] = useState(4);
  const [showSettings, setShowSettings] = useState(false);

  const [managers, setManagers] = useState(null);
  const [states, setStates] = useState({
    adjacencyList: null,
    adjacencyMatrix: null,
    hashMapSets: null,
  });
  const [performanceHistory, setPerformanceHistory] = useState([]);
  const [deadlocks, setDeadlocks] = useState([]);

  const initializeManagers = useCallback(() => {
    const transactions = Array.from({ length: numTransactions }, (_, i) => ({
      id: `T${i + 1}`,
    }));
    const resources = Array.from({ length: numResources }, (_, i) => ({
      id: `R${i + 1}`,
    }));

    const txNodes = transactions.map(t => t.id);

    const newManagers = {
      adjacencyList: new TransactionManager(new AdjacencyListWFG(), transactions, resources),
      adjacencyMatrix: new TransactionManager(new AdjacencyMatrixWFG(txNodes), transactions, resources),
      hashMapSets: new TransactionManager(new HashMapSetsWFG(), transactions, resources),
    };

    setManagers(newManagers);
    updateStates(newManagers);
    setPerformanceHistory([]);
    setDeadlocks([]);
  }, [numTransactions, numResources]);

  useEffect(() => {
    initializeManagers();
  }, [initializeManagers]);

  const updateStates = useCallback((mgrs) => {
    const newStates = {};
    for (const [type, manager] of Object.entries(mgrs)) {
      newStates[type] = manager.getState();
    }
    setStates(newStates);
  }, []);

  const generateRandomOperation = useCallback((manager) => {
    const state = manager.getState();
    const activeTxs = state.transactions.filter(tx =>
      tx.status === 'active' || tx.status === 'waiting'
    );
    if (activeTxs.length === 0) return null;

    const tx = activeTxs[Math.floor(Math.random() * activeTxs.length)];
    const action = Math.random() > 0.6 && tx.heldLocks.length > 0 ? 'release' : 'acquire';

    let resId;
    if (action === 'release') {
      resId = tx.heldLocks[Math.floor(Math.random() * tx.heldLocks.length)];
    } else {
      resId = state.resources[Math.floor(Math.random() * state.resources.length)].id;
    }

    return { txId: tx.id, resId, action };
  }, []);

  const simulationStep = useCallback(() => {
    if (!managers) return;

    const operation = generateRandomOperation(managers.adjacencyList);
    if (!operation) return;

    for (const manager of Object.values(managers)) {
      if (operation.action === 'acquire') {
        manager.acquireLock(operation.txId, operation.resId);
      } else {
        manager.releaseLock(operation.txId, operation.resId);
      }
    }

    const detectionResults = {};
    for (const [type, manager] of Object.entries(managers)) {
      const result = manager.detectDeadlock();
      detectionResults[type] = result;
    }

    setDeadlocks(detectionResults.adjacencyList.cycles);

    updateStates(managers);

    setPerformanceHistory(prev => {
      const newEntry = {
        timestamp: Date.now(),
        adjacencyList: managers.adjacencyList.getState().metrics.avgTime,
        adjacencyMatrix: managers.adjacencyMatrix.getState().metrics.avgTime,
        hashMapSets: managers.hashMapSets.getState().metrics.avgTime,
      };
      return [...prev.slice(-19), newEntry];
    });
  }, [managers, generateRandomOperation, updateStates]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(simulationStep, speed);
    return () => clearInterval(interval);
  }, [isRunning, speed, simulationStep]);

  const handleReset = () => {
    setIsRunning(false);
    initializeManagers();
  };

  const handleStart = () => {
    if (!managers) initializeManagers();
    setIsRunning(true);
  };

  const getNodeColors = (nodes, cycles) => {
    const colors = {};
    const deadlockedNodes = new Set();
    cycles.forEach(cycle => {
      cycle.forEach(node => deadlockedNodes.add(node));
    });
    nodes.forEach(node => {
      colors[node] = deadlockedNodes.has(node) ? 'red' : 'green';
    });
    return colors;
  };

  const activeState = states.adjacencyList;
  const nodeColors = activeState ? getNodeColors(
    activeState.transactions.map(t => t.id),
    deadlocks
  ) : {};

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white p-6">
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent">
              Wait-for Graph: Data Structure Comparison
            </h1>
            <p className="text-slate-400 mt-2">
              Real-time performance analysis of Adjacency List, Matrix, and HashMap implementations
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-2"
            >
              <Settings size={18} />
              Settings
            </button>
            <button
              onClick={handleReset}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-2"
            >
              <RotateCcw size={18} />
              Reset
            </button>
            <button
              onClick={() => isRunning ? setIsRunning(false) : handleStart()}
              className={`px-6 py-2 rounded-lg transition-all flex items-center gap-2 font-semibold ${isRunning
                ? 'bg-orange-600 hover:bg-orange-700'
                : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700'
                }`}
            >
              {isRunning ? <><Pause size={18} /> Pause</> : <><Play size={18} /> Start</>}
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700 mt-4">
            <h3 className="text-lg font-semibold mb-4">Simulation Settings</h3>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <label className="block text-sm text-slate-400 mb-2">Transactions</label>
                <input
                  type="number"
                  value={numTransactions}
                  onChange={(e) => setNumTransactions(Math.max(2, parseInt(e.target.value) || 2))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2"
                  min="2"
                  max="100"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-2">Resources</label>
                <input
                  type="number"
                  value={numResources}
                  onChange={(e) => setNumResources(Math.max(2, parseInt(e.target.value) || 2))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2"
                  min="2"
                  max="100"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-2">Speed (ms)</label>
                <input
                  type="number"
                  value={speed}
                  onChange={(e) => setSpeed(Math.max(100, parseInt(e.target.value) || 100))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2"
                  min="100"
                  max="2000"
                  step="100"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-6 border border-slate-700/50 shadow-2xl">
          <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-blue-400 mb-4 flex items-center">
            <Activity className="mr-3" size={24} />
            Live Wait-for Graph (Adjacency List)
          </h2>
          <div className="grid grid-cols-6 gap-4 min-h-[300px]">
            {activeState?.transactions.map((tx) => {
              const isDeadlock = nodeColors[tx.id] === 'red';
              const displayStatus = isDeadlock ? 'deadlock' : tx.status;
              const colors = {
                active: '#10b981',
                waiting: '#f59e0b',
                blocked: '#f97316',
                aborted: '#6b7280',
                deadlock: '#ef4444'
              };
              const color = colors[displayStatus];

              return (
                <div key={tx.id} className="flex flex-col items-center">
                  <div
                    className={`w-24 h-24 rounded-2xl flex flex-col items-center justify-center font-bold transition-all ${isDeadlock ? 'animate-pulse' : ''
                      }`}
                    style={{
                      background: `linear-gradient(135deg, ${color} 0%, ${color}dd 100%)`,
                      border: `2px solid ${isDeadlock ? '#ef4444' : 'rgba(255,255,255,0.2)'}`,
                      boxShadow: isDeadlock
                        ? `0 0 25px rgba(239, 68, 68, 0.5), 0 0 45px rgba(239, 68, 68, 0.3)`
                        : `0 4px 20px ${color}40`,
                    }}
                  >
                    <span className="text-lg">{tx.id}</span>
                    <span className="text-xs uppercase mt-1">{displayStatus}</span>
                  </div>
                  <div className="mt-2 text-center text-xs text-slate-400">
                    {tx.heldLocks.length > 0 && <div>Holds: {tx.heldLocks.join(', ')}</div>}
                    {tx.waitingFor && <div>Waits: {tx.waitingFor}</div>}
                  </div>
                </div>
              );
            })}
          </div>
          {deadlocks.length > 0 && (
            <div className="mt-4 p-4 bg-red-950/30 border border-red-800/50 rounded-lg">
              <div className="flex items-center gap-2 text-red-400 font-semibold mb-2">
                <AlertTriangle size={18} />
                Deadlock Detected!
              </div>
              <div className="text-sm text-red-300">
                {deadlocks.map((cycle, i) => (
                  <div key={i}>Cycle {i + 1}: {cycle.join(' → ')}</div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-6">
          {['adjacencyList', 'adjacencyMatrix', 'hashMapSets'].map((type) => {
            const state = states[type];
            const titles = {
              adjacencyList: 'Adjacency List',
              adjacencyMatrix: 'Adjacency Matrix',
              hashMapSets: 'HashMap of Sets'
            };
            const icons = {
              adjacencyList: '📋',
              adjacencyMatrix: '⊞',
              hashMapSets: '🗺️'
            };

            return (
              <div key={type} className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <span className="text-2xl">{icons[type]}</span>
                  {titles[type]}
                </h3>
                {state && (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 flex items-center gap-2">
                        <Activity size={16} />
                        Operations
                      </span>
                      <span className="font-mono font-bold text-blue-400">{state.metrics.operations}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 flex items-center gap-2">
                        <Clock size={16} />
                        Avg Time
                      </span>
                      <span className="font-mono font-bold text-emerald-400">
                        {state.metrics.avgTime.toFixed(4)} ms
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 flex items-center gap-2">
                        <Database size={16} />
                        Memory
                      </span>
                      <span className="font-mono font-bold text-purple-400">
                        {state.metrics.memoryUsage} B
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 flex items-center gap-2">
                        <Zap size={16} />
                        Conflicts
                      </span>
                      <span className="font-mono font-bold text-orange-400">{state.metrics.conflicts}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 flex items-center gap-2">
                        <AlertTriangle size={16} />
                        Deadlocks
                      </span>
                      <span className="font-mono font-bold text-red-400">{state.metrics.deadlocksDetected}</span>
                    </div>
                    <div className="mt-4 pt-4 border-t border-slate-700">
                      <div className="text-xs text-slate-500 text-center">
                        {state.wfgEdges.length} edges in graph
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Performance Comparison Charts */}
        <div className="grid grid-cols-2 gap-6">
          {/* Average Time Comparison */}
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Clock className="text-emerald-400" size={20} />
              Average Operation Time
            </h3>
            {performanceHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={performanceHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis
                    dataKey="timestamp"
                    stroke="#64748b"
                    tick={false}
                    label={{ value: 'Time', position: 'insideBottom', offset: -5, fill: '#64748b' }}
                  />
                  <YAxis
                    stroke="#64748b"
                    label={{ value: 'ms', angle: -90, position: 'insideLeft', fill: '#64748b' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '8px'
                    }}
                    formatter={(value) => `${Number(value).toFixed(4)} ms`}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="adjacencyList"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    name="Adjacency List"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="adjacencyMatrix"
                    stroke="#a855f7"
                    strokeWidth={2}
                    name="Adjacency Matrix"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="hashMapSets"
                    stroke="#10b981"
                    strokeWidth={2}
                    name="HashMap Sets"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-slate-500">
                Start simulation to see performance trends
              </div>
            )}
          </div>

          {/* Memory Usage Comparison */}
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Database className="text-purple-400" size={20} />
              Memory Usage Comparison
            </h3>
            {states.adjacencyList && states.adjacencyMatrix && states.hashMapSets ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={[
                  {
                    name: 'Adj List',
                    memory: states.adjacencyList.metrics.memoryUsage,
                    fill: '#3b82f6'
                  },
                  {
                    name: 'Adj Matrix',
                    memory: states.adjacencyMatrix.metrics.memoryUsage,
                    fill: '#a855f7'
                  },
                  {
                    name: 'HashMap Sets',
                    memory: states.hashMapSets.metrics.memoryUsage,
                    fill: '#10b981'
                  }
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis
                    dataKey="name"
                    stroke="#64748b"
                  />
                  <YAxis
                    stroke="#64748b"
                    label={{ value: 'Bytes', angle: -90, position: 'insideLeft', fill: '#64748b' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      border: '1px solid #334155',
                      borderRadius: '8px'
                    }}
                    formatter={(value) => `${value} bytes`}
                  />
                  <Bar dataKey="memory" fill="#8884d8" radius={[8, 8, 0, 0]}>
                    {[
                      { fill: '#3b82f6' },
                      { fill: '#a855f7' },
                      { fill: '#10b981' }
                    ].map((entry, index) => (
                      <rect key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-slate-500">
                Initializing data structures...
              </div>
            )}
          </div>
        </div>

        {/* Performance Summary */}
        {states.adjacencyList && states.adjacencyMatrix && states.hashMapSets && (
          <div className="bg-gradient-to-r from-slate-800/50 via-slate-800/70 to-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Zap className="text-yellow-400" size={20} />
              Performance Analysis
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-slate-900/50 rounded-lg p-4">
                <div className="text-sm text-slate-400 mb-2">Fastest Avg Time</div>
                <div className="text-2xl font-bold text-emerald-400">
                  {(() => {
                    const times = [
                      { name: 'Adjacency List', time: states.adjacencyList.metrics.avgTime },
                      { name: 'Adjacency Matrix', time: states.adjacencyMatrix.metrics.avgTime },
                      { name: 'HashMap Sets', time: states.hashMapSets.metrics.avgTime }
                    ];
                    const fastest = times.reduce((min, curr) => curr.time < min.time ? curr : min);
                    return fastest.name;
                  })()}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {(() => {
                    const times = [
                      { name: 'Adjacency List', time: states.adjacencyList.metrics.avgTime },
                      { name: 'Adjacency Matrix', time: states.adjacencyMatrix.metrics.avgTime },
                      { name: 'HashMap Sets', time: states.hashMapSets.metrics.avgTime }
                    ];
                    const fastest = times.reduce((min, curr) => curr.time < min.time ? curr : min);
                    return `${fastest.time.toFixed(4)} ms`;
                  })()}
                </div>
              </div>
              <div className="bg-slate-900/50 rounded-lg p-4">
                <div className="text-sm text-slate-400 mb-2">Most Memory Efficient</div>
                <div className="text-2xl font-bold text-purple-400">
                  {(() => {
                    const memory = [
                      { name: 'Adjacency List', mem: states.adjacencyList.metrics.memoryUsage },
                      { name: 'Adjacency Matrix', mem: states.adjacencyMatrix.metrics.memoryUsage },
                      { name: 'HashMap Sets', mem: states.hashMapSets.metrics.memoryUsage }
                    ];
                    const best = memory.reduce((min, curr) => curr.mem < min.mem ? curr : min);
                    return best.name;
                  })()}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {(() => {
                    const memory = [
                      { name: 'Adjacency List', mem: states.adjacencyList.metrics.memoryUsage },
                      { name: 'Adjacency Matrix', mem: states.adjacencyMatrix.metrics.memoryUsage },
                      { name: 'HashMap Sets', mem: states.hashMapSets.metrics.memoryUsage }
                    ];
                    const best = memory.reduce((min, curr) => curr.mem < min.mem ? curr : min);
                    return `${best.mem} bytes`;
                  })()}
                </div>
              </div>
              <div className="bg-slate-900/50 rounded-lg p-4">
                <div className="text-sm text-slate-400 mb-2">Total Operations</div>
                <div className="text-2xl font-bold text-blue-400">
                  {states.adjacencyList.metrics.operations}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Across all structures
                </div>
              </div>
            </div>
            <div className="mt-4 p-4 bg-slate-900/30 rounded-lg border border-slate-700/50">
              <p className="text-sm text-slate-300">
                <span className="font-semibold text-emerald-400">Insight:</span> HashMap of Sets typically offers O(1)
                edge operations with low memory overhead. Adjacency List provides O(1) insertions with moderate memory.
                Adjacency Matrix guarantees O(1) edge lookups but uses O(V²) space, making it less efficient for sparse graphs.
              </p>
            </div>
          </div>
        )}
        {/* <div className="min-h-[300px]">
          {activeState ? (
            <GraphVisualization
              transactions={activeState.transactions || []}
              wfgEdges={activeState.wfgEdges || []}
              deadlocks={deadlocks}
            />
          ) : (
            <div className="h-[300px] flex items-center justify-center text-slate-500">
              Initializing visualization...
            </div>
          )}
        </div> */}

        {/* Footer */}
        <div className="text-center text-slate-500 text-sm py-4">
          <p>DSA Project: Wait-for Graph Implementation Comparison</p>
          <p className="mt-1">Real-time performance tracking with {numTransactions} transactions and {numResources} resources</p>
        </div>
      </div>
    </div>
  );
}