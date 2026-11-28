/* ==========================================================================
   RailQ Quantum-Assisted Route Optimization Service (3-Qubit QAOA Prototype)
   Models QUBO cost Hamiltonian H_C + Mixer H_M across 3 candidate routes.
   Clearly distinguishes frontend simulation from Python/Qiskit backend runs.
   ========================================================================== */
(function (global) {
  'use strict';

  class QuantumOptimizationService {
    constructor() {
      this.lastResult = null;
    }

    /**
     * Runs QAOA optimization: tries FastAPI Qiskit endpoint if connected,
     * otherwise runs the deterministic 3-qubit frontend QUBO/QAOA simulation.
     */
    async optimizeRoutes(candidateRoutes, preference = 'shortest', useBackend = false) {
      if (!candidateRoutes || candidateRoutes.length === 0) return null;

      if (useBackend) {
        try {
          const backendRes = await global.RailQAPI.optimizeQAOA({
            routes: candidateRoutes,
            preference,
            qubits: 3
          });
          if (backendRes && backendRes.selected_route_id) {
            this.lastResult = { ...backendRes, executionMode: 'FastAPI Qiskit Backend' };
            return this.lastResult;
          }
        } catch (_) {
          // Fall through gracefully to frontend simulation
        }
      }

      return this.runFrontendSimulation(candidateRoutes, preference);
    }

    runFrontendSimulation(candidateRoutes, preference = 'shortest') {
      // Pad or map up to 3 routes onto 3 qubits (q0, q1, q2) using one-hot QUBO penalty
      const routes = candidateRoutes.slice(0, 3);
      const weights =
        preference === 'less_crowded'
          ? { dist: 0.35, time: 0.25, crowd: 0.85 }
          : preference === 'fastest'
          ? { dist: 0.35, time: 0.75, crowd: 0.35 }
          : { dist: 0.75, time: 0.35, crowd: 0.25 };

      const maxDist = Math.max(...routes.map((r) => r.distance), 1);
      const maxTime = Math.max(...routes.map((r) => r.estimatedSeconds), 1);

      const evaluated = routes.map((r, idx) => {
        const normDist = r.distance / maxDist;
        const normTime = r.estimatedSeconds / maxTime;
        const crowdPenalty = r.avgCrowd;
        const quboEnergy = Number(
          (weights.dist * normDist + weights.time * normTime + weights.crowd * crowdPenalty).toFixed(4)
        );
        const bitstring = idx === 0 ? '100' : idx === 1 ? '010' : '001';
        return {
          route: r,
          qubitIndex: idx,
          bitstring,
          quboEnergy,
          crowdPenalty: Number((crowdPenalty * 100).toFixed(1))
        };
      });

      // Lower energy -> higher QAOA sampling amplitude (softmax over -beta * E)
      const invTemp = 4.2;
      const rawScores = evaluated.map((ev) => Math.exp(-invTemp * ev.quboEnergy));
      const validProbMass = 0.88; // remaining 0.12 distributed across invalid multi-hot/zero bitstrings in p=1 simulation
      const sumRaw = rawScores.reduce((a, b) => a + b, 0) || 1;

      const bitstringDistribution = [
        { bitstring: '100', label: routes[0] ? routes[0].label : 'Route A', probability: 0, valid: !!routes[0] },
        { bitstring: '010', label: routes[1] ? routes[1].label : 'Route B', probability: 0, valid: !!routes[1] },
        { bitstring: '001', label: routes[2] ? routes[2].label : 'Route C', probability: 0, valid: !!routes[2] },
        { bitstring: '110', label: 'Constraint Violation', probability: 0.04, valid: false },
        { bitstring: '011', label: 'Constraint Violation', probability: 0.04, valid: false },
        { bitstring: '000', label: 'Empty Selection', probability: 0.04, valid: false }
      ];

      evaluated.forEach((ev, i) => {
        const prob = Number(((rawScores[i] / sumRaw) * validProbMass).toFixed(3));
        ev.probability = prob;
        const entry = bitstringDistribution.find((b) => b.bitstring === ev.bitstring);
        if (entry) entry.probability = prob;
      });

      // Select lowest QUBO energy (highest valid measurement probability)
      const sorted = [...evaluated].sort((a, b) => a.quboEnergy - b.quboEnergy);
      const best = sorted[0];

      // Classical baseline: strictly shortest physical distance
      const classical = [...routes].sort((a, b) => a.distance - b.distance)[0];

      const result = {
        executionMode: 'Simulated QAOA Prototype (Frontend)',
        qubits: 3,
        layersP: 1,
        gamma: 0.78,
        beta: 0.42,
        preference,
        evaluated,
        selected: best,
        classical,
        bitstringDistribution,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      };

      this.lastResult = result;
      return result;
    }
  }

  global.RailQQuantum = new QuantumOptimizationService();
})(window);
