/* ==========================================================================
   RailQ FastAPI Integration Layer
   Ready for Python FastAPI + NetworkX + Qiskit Aer backend.
   Does NOT fabricate live backend responses; falls back explicitly to
   frontend simulation when backend is unreachable.
   ========================================================================== */
(function (global) {
  'use strict';

  class RailQAPIClient {
    constructor(baseUrl = 'http://localhost:8000') {
      this.baseUrl = baseUrl;
      this.connected = false;
      this.lastError = null;
      this.mode = 'Frontend Simulation';
    }

    setBaseUrl(url) {
      this.baseUrl = (url || 'http://localhost:8000').replace(/\/+$/, '');
    }

    async request(path, options = {}, timeoutMs = 2200) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${this.baseUrl}${path}`, {
          headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
          ...options,
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        this.connected = true;
        this.lastError = null;
        this.mode = 'FastAPI Backend Connected';
        return await res.json();
      } catch (err) {
        clearTimeout(timer);
        this.connected = false;
        this.lastError = err.message || 'Backend unreachable';
        this.mode = 'Frontend Simulation';
        throw err;
      }
    }

    async checkHealth() {
      try {
        const data = await this.request('/health', { method: 'GET' }, 1500);
        return { ok: true, data };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    }

    async optimizeQAOA(payload) {
      // Expected FastAPI endpoint: POST /api/quantum/qaoa-optimize
      return this.request('/api/quantum/qaoa-optimize', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    }

    async fetchCandidateRoutes(payload) {
      // Expected FastAPI endpoint: POST /api/routes/candidates
      return this.request('/api/routes/candidates', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    }

    async resolveIndoorPosition(sensorPacket) {
      // Expected FastAPI endpoint: POST /api/positioning/resolve
      return this.request('/api/positioning/resolve', {
        method: 'POST',
        body: JSON.stringify(sensorPacket)
      });
    }

    async fetchObstacleTelemetry() {
      // Expected FastAPI endpoint: GET /api/obstacles/status
      return this.request('/api/obstacles/status', { method: 'GET' });
    }
  }

  global.RailQAPI = new RailQAPIClient();
})(window);
