
/* =========================================
   3DSPACE UNIVERSAL HARDWARE CORE
   Protocol + Device Manager + Adapters
========================================= */

export const DEVICE_TYPES = {
  SERIAL: "serial",
  ESP32_WIFI: "esp32_wifi",
  RASPBERRY_PI: "raspberry_pi",
};

/* =========================================
   UNIVERSAL DATA PROTOCOL
========================================= */

export function normalizeMeasurement(raw) {
  if (!raw) return null;

  let data = raw;

  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }

  if (typeof data !== "object") return null;

  // Ignore ready/status messages
  if (data.status || data.type === "status") {
    return {
      type: "status",
      status: data.status || data.message || "Device status",
      deviceId: data.device_id || data.deviceId || "Unknown",
    };
  }

  const angle = Number(
    data.angle_deg ?? data.angle
  );

  let distanceMeters;

  if (data.distance_m !== undefined) {
    distanceMeters = Number(data.distance_m);
  } else if (data.distance_cm !== undefined) {
    distanceMeters = Number(data.distance_cm) / 100;
  } else if (data.distance !== undefined) {
    const unit = data.distance_unit || "cm";

    distanceMeters =
      unit === "m"
        ? Number(data.distance)
        : Number(data.distance) / 100;
  } else {
    return null;
  }

  const valid =
    data.valid === true &&
    Number.isFinite(angle) &&
    Number.isFinite(distanceMeters) &&
    angle >= 0 &&
    angle <= 360 &&
    distanceMeters > 0;

  return {
    type: "measurement",
    version: Number(data.version || 1),
    deviceId:
      data.device_id ||
      data.deviceId ||
      "Unknown Device",
    sensor:
      data.sensor ||
      data.sensor_type ||
      "Unknown Sensor",
    angleDeg: angle,
    distanceM: distanceMeters,
    distanceCm: distanceMeters * 100,
    valid,
    timestamp: data.timestamp || Date.now(),
    raw: data,
  };
}

/* =========================================
   UNIVERSAL COMMAND FORMAT
========================================= */

export function encodeCommand(command, payload = {}) {
  return JSON.stringify({
    type: "command",
    version: 1,
    command,
    ...payload,
  }) + "\n";
}

/* =========================================
   COORDINATE CONVERTER
========================================= */

export function measurementToPoint(measurement) {
  if (!measurement || !measurement.valid) {
    return null;
  }

  const angleRad =
    (measurement.angleDeg * Math.PI) / 180;

  const radius = measurement.distanceM;

  return {
    x: radius * Math.sin(angleRad),
    y: 0.025,
    z: radius * Math.cos(angleRad),

    angle: measurement.angleDeg,
    distance: measurement.distanceCm,
    distanceMeters: radius,

    sensor: measurement.sensor,
    deviceId: measurement.deviceId,

    timestamp: measurement.timestamp,
  };
}

/* =========================================
   BASE ADAPTER
========================================= */

class BaseAdapter {
  constructor(options = {}) {
    this.options = options;
    this.callbacks = {};
    this.connected = false;
  }

  emit(name, value) {
    this.callbacks[name]?.(value);
  }

  handleMessage(message) {
    const normalized = normalizeMeasurement(message);

    if (!normalized) return;

    if (normalized.type === "status") {
      this.emit("onStatus", normalized.status);
      return;
    }

    this.emit("onData", normalized);
  }
}

/* =========================================
   USB SERIAL ADAPTER
   Arduino / ESP32 USB
========================================= */

export class UniversalSerialAdapter extends BaseAdapter {
  constructor(options = {}) {
    super(options);

    this.port = null;
    this.reader = null;
    this.writer = null;
    this.reading = false;
    this.textBuffer = "";
  }

  static isSupported() {
    return typeof navigator !== "undefined" &&
      "serial" in navigator;
  }

  async connect(callbacks = {}) {
    if (!UniversalSerialAdapter.isSupported()) {
      throw new Error(
        "Web Serial is not supported. Use Chrome or Edge."
      );
    }

    this.callbacks = callbacks;

    this.port = await navigator.serial.requestPort();

    await this.port.open({
      baudRate: this.options.baudRate || 115200,
    });

    this.connected = true;
    this.reading = true;

    this.writer = this.port.writable.getWriter();

    this.emit("onConnect");

    this.readLoop();

    return true;
  }

  async readLoop() {
    if (!this.port?.readable) return;

    this.reader = this.port.readable.getReader();

    const decoder = new TextDecoder();

    try {
      while (this.reading) {
        const { value, done } = await this.reader.read();

        if (done) break;

        if (value) {
          this.textBuffer += decoder.decode(value, {
            stream: true,
          });

          const lines = this.textBuffer.split(/\r?\n/);

          this.textBuffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();

            if (trimmed) {
              this.handleMessage(trimmed);
            }
          }
        }
      }
    } catch (error) {
      if (this.reading) {
        this.emit("onError", error);
      }
    } finally {
      try {
        this.reader?.releaseLock();
      } catch {
        // Reader already released
      }

      this.reader = null;
    }
  }

  async send(command, payload = {}) {
    if (!this.writer) {
      throw new Error("Serial device is not connected");
    }

    const message = encodeCommand(command, payload);

    await this.writer.write(
      new TextEncoder().encode(message)
    );
  }

  async ping() {
    await this.send("ping");
  }

  async setAngle(angle) {
    await this.send("set_angle", {
      angle_deg: Number(angle),
    });
  }

  async scan() {
    await this.send("scan");
  }

  async disconnect() {
    this.reading = false;

    try {
      await this.reader?.cancel();
    } catch {
      // Reader may already be closed
    }

    try {
      this.reader?.releaseLock();
    } catch {
      // Already released
    }

    try {
      this.writer?.releaseLock();
    } catch {
      // Already released
    }

    this.reader = null;
    this.writer = null;

    try {
      await this.port?.close();
    } catch (error) {
      console.warn("Serial close:", error);
    }

    this.port = null;
    this.connected = false;

    this.emit("onDisconnect");
  }
}

/* =========================================
   WI-FI WEBSOCKET ADAPTER
   ESP32 / Raspberry Pi
========================================= */

export class WebSocketAdapter extends BaseAdapter {
  constructor(options = {}) {
    super(options);

    this.socket = null;
    this.endpoint = options.endpoint || "";
  }

  async connect(callbacks = {}) {
    this.callbacks = callbacks;

    if (!this.endpoint) {
      throw new Error("WebSocket address is required");
    }

    if (typeof WebSocket === "undefined") {
      throw new Error("WebSocket is not supported");
    }

    return new Promise((resolve, reject) => {
      const socket = new WebSocket(this.endpoint);

      this.socket = socket;

      socket.onopen = () => {
        this.connected = true;
        this.emit("onConnect");
        resolve(true);
      };

      socket.onmessage = (event) => {
        const messages = String(event.data).split(/\r?\n/);

        messages.forEach((message) => {
          if (message.trim()) {
            this.handleMessage(message.trim());
          }
        });
      };

      socket.onerror = () => {
        const error = new Error(
          "WebSocket connection failed"
        );

        this.emit("onError", error);
        reject(error);
      };

      socket.onclose = () => {
        this.connected = false;
        this.emit("onDisconnect");
      };
    });
  }

  async send(command, payload = {}) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("Wi-Fi device is not connected");
    }

    this.socket.send(
      encodeCommand(command, payload)
    );
  }

  async ping() {
    await this.send("ping");
  }

  async setAngle(angle) {
    await this.send("set_angle", {
      angle_deg: Number(angle),
    });
  }

  async scan() {
    await this.send("scan");
  }

  async disconnect() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }

    this.connected = false;
  }
}

/* =========================================
   DEVICE MANAGER
========================================= */

export class DeviceManager {
  constructor() {
    this.adapter = null;
    this.deviceType = null;
  }

  createAdapter(type, options = {}) {
    switch (type) {
      case DEVICE_TYPES.SERIAL:
        return new UniversalSerialAdapter(options);

      case DEVICE_TYPES.ESP32_WIFI:
      case DEVICE_TYPES.RASPBERRY_PI:
        return new WebSocketAdapter(options);

      default:
        throw new Error("Unsupported device type");
    }
  }

  async connect(type, options = {}, callbacks = {}) {
    if (this.adapter) {
      await this.disconnect();
    }

    const adapter = this.createAdapter(type, options);

    this.adapter = adapter;
    this.deviceType = type;

    try {
      await adapter.connect(callbacks);
      return adapter;
    } catch (error) {
      this.adapter = null;
      this.deviceType = null;
      throw error;
    }
  }

  async disconnect() {
    if (!this.adapter) return;

    const adapter = this.adapter;

    this.adapter = null;
    this.deviceType = null;

    await adapter.disconnect();
  }

  getAdapter() {
    return this.adapter;
  }

  isConnected() {
    return Boolean(this.adapter?.connected);
  }
}
