/* ==========================================================================
   RailQ Obstacle Awareness Integration Interface
   Provides clean modular interface for future ultrasonic / camera / CV backend.
   NEVER claims real obstacle detection without an active sensor/CV stream.
   ========================================================================== */
(function (global) {
  'use strict';

  class ObstacleAwarenessInterface {
    constructor() {
      this.connected = false;
      this.sensorType = 'None connected';
      this.lastTelemetry = null;
      this.listeners = [];
    }

    getStatus() {
      return {
        connected: this.connected,
        sensorType: this.sensorType,
        capability: 'Camera / Ultrasonic / Depth CV Interface Ready',
        honestNotice: 'No physical obstacle sensor or computer-vision backend is connected. Live obstacle detection is inactive.',
        lastTelemetry: this.lastTelemetry
      };
    }

    async probeBackendSensor() {
      try {
        const data = await global.RailQAPI.fetchObstacleTelemetry();
        if (data && data.sensor_connected) {
          this.connected = true;
          this.sensorType = data.sensor_type || 'FastAPI Vision Stream';
          this.lastTelemetry = data;
        } else {
          this.connected = false;
        }
      } catch (_) {
        this.connected = false;
      }
      this.emit();
      return this.getStatus();
    }

    subscribe(fn) {
      this.listeners.push(fn);
    }

    emit() {
      const status = this.getStatus();
      for (const fn of this.listeners) fn(status);
    }
  }

  global.RailQObstacles = new ObstacleAwarenessInterface();
})(window);
