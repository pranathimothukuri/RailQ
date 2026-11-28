/* ==========================================================================
   RailQ SVG Charts & Quantum Circuit Visualizer
   ========================================================================== */
(function (global) {
  'use strict';

  function renderQAOACircuit(containerEl, result) {
    if (!containerEl) return;
    const gamma = result ? result.gamma : 0.78;
    const beta = result ? result.beta : 0.42;

    containerEl.innerHTML = `
      <svg viewBox="0 0 760 220" style="width:100%;height:auto;display:block;" role="img" aria-label="3-Qubit QAOA Circuit Diagram">
        <rect width="760" height="220" rx="12" fill="#FAF2E6" stroke="#E7D8C5"></rect>

        <!-- Qubit Wires -->
        ${[0, 1, 2]
          .map((q) => {
            const y = 52 + q * 62;
            return `
              <text x="20" y="${y + 5}" fill="#493323" font-size="13" font-weight="800">|q${q}⟩ = |0⟩</text>
              <line x1="95" y1="${y}" x2="725" y2="${y}" stroke="#7F6755" stroke-width="2"></line>

              <!-- Hadamard H -->
              <rect x="120" y="${y - 18}" width="42" height="36" rx="7" fill="#3E291F"></rect>
              <text x="141" y="${y + 5}" text-anchor="middle" fill="#FFF9F0" font-size="14" font-weight="700">H</text>

              <!-- Cost Layer U_C(gamma) -->
              <rect x="210" y="${y - 18}" width="110" height="36" rx="7" fill="#E98232"></rect>
              <text x="265" y="${y + 5}" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="700">Rz(γ=${gamma})</text>

              <!-- Mixer Layer U_M(beta) -->
              <rect x="440" y="${y - 18}" width="110" height="36" rx="7" fill="#493323"></rect>
              <text x="495" y="${y + 5}" text-anchor="middle" fill="#FFF9F0" font-size="12" font-weight="700">Rx(2β=${(beta * 2).toFixed(2)})</text>

              <!-- Measurement -->
              <rect x="615" y="${y - 18}" width="64" height="36" rx="7" fill="#FFF9F0" stroke="#493323" stroke-width="2"></rect>
              <path d="M 632 ${y + 8} A 14 14 0 0 1 660 ${y + 8}" fill="none" stroke="#E98232" stroke-width="2.5"></path>
              <line x1="646" y1="${y + 8}" x2="657" y2="${y - 7}" stroke="#3E291F" stroke-width="2.2"></line>
            `;
          })
          .join('')}

        <!-- Entangling ZZ Couplers -->
        <line x1="365" y1="52" x2="365" y2="114" stroke="#E98232" stroke-width="2.5"></line>
        <circle cx="365" cy="52" r="6" fill="#E98232"></circle>
        <circle cx="365" cy="114" r="6" fill="#E98232"></circle>

        <line x1="395" y1="114" x2="395" y2="176" stroke="#E98232" stroke-width="2.5"></line>
        <circle cx="395" cy="114" r="6" fill="#E98232"></circle>
        <circle cx="395" cy="176" r="6" fill="#E98232"></circle>

        <text x="265" y="20" text-anchor="middle" fill="#B86220" font-size="11" font-weight="700">COST HAMILTONIAN Hc (QUBO)</text>
        <text x="495" y="20" text-anchor="middle" fill="#493323" font-size="11" font-weight="700">MIXER HAMILTONIAN Hm</text>
      </svg>
    `;
  }

  function renderBitstringChart(containerEl, distribution) {
    if (!containerEl || !distribution) return;
    containerEl.innerHTML = distribution
      .map((item) => {
        const pct = Math.round(item.probability * 100);
        const barColor = item.valid ? '#E98232' : '#B8A898';
        return `
          <div style="margin-bottom:0.65rem;">
            <div style="display:flex;justify-content:space-between;font-size:0.86rem;margin-bottom:0.2rem;">
              <span><strong class="mono">|${item.bitstring}⟩</strong> <span class="muted">(${item.label})</span></span>
              <strong>${pct}%</strong>
            </div>
            <div class="progress-track" style="height:10px;">
              <div style="width:${pct}%;height:100%;background:${barColor};border-radius:999px;transition:width 0.4s ease;"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderComparisonChart(containerEl, classical, quantumEval) {
    if (!containerEl || !classical || !quantumEval) return;
    const qRoute = quantumEval.route;
    const rows = [
      { metric: 'Distance (metres)', cVal: classical.distance, qVal: qRoute.distance, unit: 'm' },
      { metric: 'Walk Time (seconds)', cVal: classical.estimatedSeconds, qVal: qRoute.estimatedSeconds, unit: 's' },
      { metric: 'Crowd Index (%)', cVal: Math.round(classical.avgCrowd * 100), qVal: Math.round(qRoute.avgCrowd * 100), unit: '%' }
    ];

    containerEl.innerHTML = rows
      .map((r) => {
        const max = Math.max(r.cVal, r.qVal, 1);
        const cPct = Math.round((r.cVal / max) * 100);
        const qPct = Math.round((r.qVal / max) * 100);
        return `
          <div style="margin-bottom:1rem;">
            <div style="font-size:0.88rem;font-weight:700;margin-bottom:0.35rem;">${r.metric}</div>
            <div style="display:grid;gap:0.35rem;">
              <div style="display:flex;align-items:center;gap:0.6rem;">
                <span class="text-xs muted" style="width:92px;">Classical</span>
                <div class="progress-track" style="flex:1;height:10px;">
                  <div style="width:${cPct}%;height:100%;background:#493323;border-radius:999px;"></div>
                </div>
                <strong class="text-xs" style="width:46px;text-align:right;">${r.cVal}${r.unit}</strong>
              </div>
              <div style="display:flex;align-items:center;gap:0.6rem;">
                <span class="text-xs" style="width:92px;color:#E98232;font-weight:700;">QAOA</span>
                <div class="progress-track" style="flex:1;height:10px;">
                  <div style="width:${qPct}%;height:100%;background:#E98232;border-radius:999px;"></div>
                </div>
                <strong class="text-xs" style="width:46px;text-align:right;">${r.qVal}${r.unit}</strong>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  global.RailQCharts = {
    renderQAOACircuit,
    renderBitstringChart,
    renderComparisonChart
  };
})(window);
