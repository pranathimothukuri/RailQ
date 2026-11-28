/* ==========================================================================
   RailQ Modular Positioning Service
   Supports:
     1. Browser Geolocation (with explicit user permission only)
     2. Indoor Positioning Interfaces: BLE Beacons, UWB Ranging, Wi-Fi RTT
     3. QR-Code Location Confirmation (prototype fallback)
     4. Explicit Simulated Demonstration Mode (never disguised as live GPS/BLE)
   ========================================================================== */
(function (global) {
  'use strict';

  const SOURCE_META = {
    gps: {
      id: 'gps',
      label: 'GPS-based (Browser Geolocation)',
      shortLabel: 'GPS-based',
      badgeClass: 'badge-info',
      isLiveHardware: true
    },
    ble: {
      id: 'ble',
      label: 'Indoor Beacon-based (BLE / UWB / Wi-Fi)',
      shortLabel: 'Indoor beacon-based',
      badgeClass: 'badge-success',
      isLiveHardware: true
    },
    qr: {
      id: 'qr',
      label: 'QR-confirmed Checkpoint',
      shortLabel: 'QR-confirmed',
      badgeClass: 'badge-orange',
      isLiveHardware: false
    },
    simulated: {
      id: 'simulated',
      label: 'Simulated Demonstration (Not Live Tracking)',
      shortLabel: 'Simulated demonstration',
      badgeClass: 'badge-warning',
      isLiveHardware: false
    }
  };

  class IndoorBeaconInterface {
    constructor(protocolName) {
      this.protocol = protocolName; // 'BLE' | 'UWB' | 'Wi-Fi'
      this.connected = false;
      this.statusMessage = `${protocolName} positioning interface ready (awaiting hardware/gateway stream).`;
    }

    isBrowserSupported() {
      if (this.protocol === 'BLE') return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
      return false; // UWB & Wi-Fi RTT require native bridge or FastAPI gateway
    }

    async scanOrConnect() {
      if (this.protocol === 'BLE' && this.isBrowserSupported()) {
        try {
          const device = await navigator.bluetooth.requestDevice({
            acceptAllDevices: true,
            optionalServices: ['battery_service']
          });
          this.connected = true;
          this.statusMessage = `Connected to BLE beacon: ${device.name || device.id}`;
          return { ok: true, deviceName: device.name || device.id };
        } catch (err) {
          this.connected = false;
          this.statusMessage = `BLE scan cancelled or unavailable (${err.message}).`;
          return { ok: false, error: err.message };
        }
      }
      this.statusMessage = `${this.protocol} hardware receiver not detected in standard browser sandbox; ready for FastAPI gateway integration.`;
      return { ok: false, error: this.statusMessage };
    }
  }

  class PositioningManager {
    constructor() {
      this.currentNodeId = 'main_entrance';
      this.source = 'simulated';
      this.locationConfirmed = false;
      this.gpsCoords = null;
      this.gpsWatchId = null;
      this.lastUpdated = null;
      this.statusDetail = 'Default starting point at Main Entrance (Simulated Demonstration).';
      this.listeners = [];

      this.adapters = {
        ble: new IndoorBeaconInterface('BLE'),
        uwb: new IndoorBeaconInterface('UWB'),
        wifi: new IndoorBeaconInterface('Wi-Fi')
      };
    }

    subscribe(fn) {
      this.listeners.push(fn);
    }

    emit() {
      const snapshot = this.getSnapshot();
      for (const fn of this.listeners) fn(snapshot);
    }

    getSnapshot() {
      const node = global.RailQStation.NODE_MAP[this.currentNodeId] || global.RailQStation.NODES[0];
      const meta = SOURCE_META[this.source] || SOURCE_META.simulated;
      return {
        nodeId: node.id,
        node,
        source: this.source,
        sourceMeta: meta,
        locationConfirmed: this.locationConfirmed,
        gpsCoords: this.gpsCoords,
        lastUpdated: this.lastUpdated,
        statusDetail: this.statusDetail,
        adapters: {
          ble: { supported: this.adapters.ble.isBrowserSupported(), status: this.adapters.ble.statusMessage },
          uwb: { supported: this.adapters.uwb.isBrowserSupported(), status: this.adapters.uwb.statusMessage },
          wifi: { supported: this.adapters.wifi.isBrowserSupported(), status: this.adapters.wifi.statusMessage }
        }
      };
    }

    setSimulatedLocation(nodeId, detail) {
      if (!global.RailQStation.NODE_MAP[nodeId]) return;
      this.stopGPSWatch();
      this.currentNodeId = nodeId;
      this.source = 'simulated';
      this.locationConfirmed = true;
      this.lastUpdated = new Date();
      this.statusDetail = detail || `DEMO MODE: Position set to ${global.RailQStation.NODE_MAP[nodeId].name}.`;
      this.emit();
    }

    confirmVoiceOrigin(nodeId, silent = false) {
      if (!global.RailQStation.NODE_MAP[nodeId]) return false;
      this.stopGPSWatch();
      this.currentNodeId = nodeId;
      this.source = 'simulated';
      this.locationConfirmed = true;
      this.lastUpdated = new Date();
      this.statusDetail = `DEMO MODE (Voice-confirmed origin): ${global.RailQStation.NODE_MAP[nodeId].name}.`;
      if (!silent) this.emit();
      return true;
    }

    confirmQRCheckpoint(qrInput) {
      const cleaned = (qrInput || '').trim().toUpperCase();
      const match = global.RailQStation.NODES.find(
        (n) => n.qrCode === cleaned || n.id.toUpperCase() === cleaned || n.name.toUpperCase() === cleaned
      );
      if (!match) {
        return { ok: false, error: 'Unrecognized station QR checkpoint code.' };
      }
      this.stopGPSWatch();
      this.currentNodeId = match.id;
      this.source = 'qr';
      this.locationConfirmed = true;
      this.lastUpdated = new Date();
      this.statusDetail = `Confirmed via QR checkpoint (${match.qrCode}) at ${match.name}.`;
      this.emit();
      return { ok: true, node: match };
    }

    requestBrowserGPS() {
      return new Promise((resolve) => {
        if (!('geolocation' in navigator)) {
          this.statusDetail = 'Browser Geolocation API is not supported on this device.';
          this.emit();
          resolve({ ok: false, error: this.statusDetail });
          return;
        }

        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude, accuracy } = pos.coords;
            this.gpsCoords = {
              lat: Number(latitude.toFixed(6)),
              lng: Number(longitude.toFixed(6)),
              accuracy: Math.round(accuracy)
            };
            this.source = 'gps';
            this.lastUpdated = new Date();
            // Do NOT fabricate indoor station movement from outdoor GPS; report actual coords transparently
            this.statusDetail = `Live browser GPS fix: ${this.gpsCoords.lat}, ${this.gpsCoords.lng} (±${this.gpsCoords.accuracy}m). Outdoor anchor mapped to nearest entrance (${global.RailQStation.NODE_MAP[this.currentNodeId].name}).`;
            this.emit();
            resolve({ ok: true, coords: this.gpsCoords });
          },
          (err) => {
            const reasons = {
              1: 'Location permission denied by user.',
              2: 'Position unavailable from device sensors.',
              3: 'Geolocation request timed out.'
            };
            this.statusDetail = reasons[err.code] || 'Geolocation unavailable.';
            this.emit();
            resolve({ ok: false, error: this.statusDetail });
          },
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
        );
      });
    }

    stopGPSWatch() {
      if (this.gpsWatchId !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(this.gpsWatchId);
        this.gpsWatchId = null;
      }
    }

    async triggerIndoorAdapter(protocolKey) {
      const adapter = this.adapters[protocolKey];
      if (!adapter) return { ok: false, error: 'Unknown indoor adapter' };
      const res = await adapter.scanOrConnect();
      if (res.ok) {
        this.source = 'ble';
        this.lastUpdated = new Date();
        this.statusDetail = adapter.statusMessage;
      } else {
        this.statusDetail = adapter.statusMessage;
      }
      this.emit();
      return res;
    }
  }

  global.RailQPositioning = new PositioningManager();
  global.RailQPositioningSources = SOURCE_META;
})(window);
