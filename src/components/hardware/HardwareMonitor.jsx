
import {
  useState,
  useEffect,
  useRef,
} from "react";

import {
  Cable,
  Unplug,
  Radio,
  Radar,
  Activity,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Wifi,
  Cpu,
  Server,
} from "lucide-react";

import {
  DeviceManager,
  DEVICE_TYPES,
  measurementToPoint,
} from "../../hardware/UniversalHardware";

export default function HardwareMonitor({
  onPointAdded,
  pointCount = 0,
  onClearScan,
}) {
  const managerRef = useRef(null);
  const mountedRef = useRef(true);

  const [deviceType, setDeviceType] = useState(
    DEVICE_TYPES.SERIAL
  );

  const [endpoint, setEndpoint] = useState(
    "ws://192.168.4.1:81"
  );

  const [baudRate, setBaudRate] = useState(115200);

  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const [status, setStatus] = useState(
    "Device not connected"
  );

  const [deviceName, setDeviceName] = useState("--");
  const [sensorName, setSensorName] = useState("--");

  const [angle, setAngle] = useState(45);
  const [distance, setDistance] = useState(null);
  const [valid, setValid] = useState(false);

  const [lastReading, setLastReading] = useState("--");

  if (!managerRef.current) {
    managerRef.current = new DeviceManager();
  }

  /* =====================================
     HANDLE UNIVERSAL MEASUREMENT
  ===================================== */

  const handleData = (data) => {
    if (!mountedRef.current || !data) return;

    if (data.type !== "measurement") return;

    setDeviceName(data.deviceId || "Unknown Device");
    setSensorName(data.sensor || "Unknown Sensor");

    setAngle(data.angleDeg);
    setDistance(data.distanceCm);
    setValid(data.valid);

    setLastReading(
      new Date(data.timestamp).toLocaleTimeString()
    );

    if (!data.valid) {
      setStatus("Invalid measurement");
      return;
    }

    const point = measurementToPoint(data);

    if (point) {
      onPointAdded?.(point);
      setStatus("Measurement received");
    }
  };

  /* =====================================
     CONNECT DEVICE
  ===================================== */

  const connectDevice = async () => {
    if (connecting || connected) return;

    try {
      setConnecting(true);
      setStatus("Connecting to device...");

      const callbacks = {
        onConnect: () => {
          if (!mountedRef.current) return;

          setConnected(true);
          setStatus("Device connected");
        },

        onDisconnect: () => {
          if (!mountedRef.current) return;

          setConnected(false);
          setStatus("Device disconnected");
        },

        onError: (error) => {
          if (!mountedRef.current) return;

          setStatus(
            error?.message || "Communication error"
          );
        },

        onStatus: (message) => {
          if (!mountedRef.current) return;

          setStatus(message);
        },

        onData: handleData,
      };

      const options =
        deviceType === DEVICE_TYPES.SERIAL
          ? { baudRate: Number(baudRate) }
          : { endpoint: endpoint.trim() };

      await managerRef.current.connect(
        deviceType,
        options,
        callbacks
      );

      if (!mountedRef.current) return;

      setConnected(true);
      setStatus("Connected. Checking device...");

      await managerRef.current.getAdapter()?.ping();

      if (mountedRef.current) {
        setStatus("Device ready");
      }
    } catch (error) {
      if (!mountedRef.current) return;

      setConnected(false);
      setStatus(error?.message || "Connection failed");
    } finally {
      if (mountedRef.current) {
        setConnecting(false);
      }
    }
  };

  /* =====================================
     DISCONNECT DEVICE
  ===================================== */

  const disconnectDevice = async () => {
    try {
      await managerRef.current.disconnect();
    } catch (error) {
      console.error("Disconnect error:", error);
    }

    if (!mountedRef.current) return;

    setConnected(false);
    setDistance(null);
    setValid(false);
    setStatus("Device disconnected");
  };

  /* =====================================
     SCANNER COMMANDS
  ===================================== */

  const setScanningAngle = async () => {
    const adapter = managerRef.current.getAdapter();

    if (!adapter || !connected) return;

    try {
      setStatus(`Setting angle to ${angle}°...`);
      await adapter.setAngle(angle);
    } catch (error) {
      setStatus(error.message);
    }
  };

  const scan = async () => {
    const adapter = managerRef.current.getAdapter();

    if (!adapter || !connected) return;

    try {
      setStatus("Taking measurement...");
      await adapter.scan();
    } catch (error) {
      setStatus(error.message);
    }
  };

  /* =====================================
     CLEANUP
  ===================================== */

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      managerRef.current?.disconnect().catch(
        console.error
      );
    };
  }, []);

  /* =====================================
     DEVICE TYPE CONFIGURATION
  ===================================== */

  const handleDeviceTypeChange = (event) => {
    const type = event.target.value;

    setDeviceType(type);

    if (type === DEVICE_TYPES.ESP32_WIFI) {
      setEndpoint("ws://192.168.4.1:81");
    }

    if (type === DEVICE_TYPES.RASPBERRY_PI) {
      setEndpoint("ws://192.168.1.100:8765");
    }
  };

  /* =====================================
     UI
  ===================================== */

  return (
    <div style={styles.container}>

      <div style={styles.header}>
        <div>
          <h3 style={styles.title}>Device Manager</h3>

          <p style={styles.subtitle}>
            3DSPACE Universal Hardware Interface
          </p>
        </div>

        <Radio size={22} color="#438cf5" />
      </div>

      {/* DEVICE SELECTOR */}

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>
          SELECT HARDWARE
        </h4>

        <select
          value={deviceType}
          onChange={handleDeviceTypeChange}
          disabled={connected || connecting}
          style={styles.select}
        >
          <option value={DEVICE_TYPES.SERIAL}>
            Arduino / USB Serial
          </option>

          <option value={DEVICE_TYPES.ESP32_WIFI}>
            ESP32 / Wi-Fi
          </option>

          <option value={DEVICE_TYPES.RASPBERRY_PI}>
            Raspberry Pi / Wi-Fi
          </option>
        </select>

        {deviceType === DEVICE_TYPES.SERIAL && (
          <>
            <label style={styles.fieldLabel}>
              Baud Rate
            </label>

            <select
              value={baudRate}
              onChange={(event) =>
                setBaudRate(Number(event.target.value))
              }
              disabled={connected || connecting}
              style={styles.select}
            >
              <option value={9600}>9600</option>
              <option value={19200}>19200</option>
              <option value={38400}>38400</option>
              <option value={57600}>57600</option>
              <option value={115200}>115200</option>
              <option value={230400}>230400</option>
            </select>
          </>
        )}

        {deviceType !== DEVICE_TYPES.SERIAL && (
          <>
            <label style={styles.fieldLabel}>
              WebSocket Address
            </label>

            <input
              value={endpoint}
              onChange={(event) =>
                setEndpoint(event.target.value)
              }
              disabled={connected || connecting}
              placeholder="ws://192.168.4.1:81"
              style={styles.input}
            />

            <p style={styles.helper}>
              Enter the WebSocket endpoint running on your device.
            </p>
          </>
        )}
      </div>

      {/* CONNECTION */}

      <div style={styles.statusBox}>
        <div style={styles.statusHeader}>
          {connected ? (
            <CheckCircle2 color="#43d39e" size={18} />
          ) : (
            <AlertCircle color="#f59e0b" size={18} />
          )}

          <span style={styles.statusText}>
            {status}
          </span>
        </div>

        {!connected ? (
          <button
            style={styles.connectButton}
            onClick={connectDevice}
            disabled={connecting}
          >
            {connecting ? (
              <RefreshCw size={16} />
            ) : deviceType === DEVICE_TYPES.SERIAL ? (
              <Cable size={16} />
            ) : (
              <Wifi size={16} />
            )}

            {connecting ? "Connecting..." : "Connect Device"}
          </button>
        ) : (
          <button
            style={styles.disconnectButton}
            onClick={disconnectDevice}
          >
            <Unplug size={16} />
            Disconnect
          </button>
        )}
      </div>

      {/* DEVICE INFORMATION */}

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>
          DEVICE INFORMATION
        </h4>

        <div style={styles.infoRow}>
          <span>Device</span>
          <strong>{deviceName}</strong>
        </div>

        <div style={styles.infoRow}>
          <span>Sensor</span>
          <strong>{sensorName}</strong>
        </div>

        <div style={styles.infoRow}>
          <span>Interface</span>
          <strong>
            {deviceType === DEVICE_TYPES.SERIAL
              ? "USB Serial"
              : "Wi-Fi WebSocket"}
          </strong>
        </div>

        <div style={styles.infoRow}>
          <span>Connection</span>
          <strong>
            {connected ? "Online" : "Offline"}
          </strong>
        </div>
      </div>

      {/* SCANNER */}

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>
          SCANNER CONTROL
        </h4>

        <div style={styles.angleDisplay}>
          <Radar size={20} color="#438cf5" />
          <span>Scanning Angle</span>
          <strong>{angle}°</strong>
        </div>

        <input
          type="range"
          min="0"
          max="180"
          step="1"
          value={angle}
          onChange={(event) =>
            setAngle(Number(event.target.value))
          }
          style={styles.slider}
          disabled={!connected}
        />

        <div style={styles.rangeLabels}>
          <span>0°</span>
          <span>90°</span>
          <span>180°</span>
        </div>

        <button
          style={styles.primaryButton}
          onClick={setScanningAngle}
          disabled={!connected}
        >
          <Radar size={16} />
          Set Angle
        </button>

        <button
          style={styles.secondaryButton}
          onClick={scan}
          disabled={!connected}
        >
          <RefreshCw size={15} />
          Scan Current Angle
        </button>
      </div>

      {/* LIVE DATA */}

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>
          LIVE SENSOR DATA
        </h4>

        <div style={styles.distanceCard}>
          <Activity size={20} color="#438cf5" />

          <span style={styles.distanceLabel}>
            Distance Measurement
          </span>

          <div style={styles.distanceValue}>
            {distance !== null && valid
              ? distance.toFixed(2)
              : "--"}

            <small> cm</small>
          </div>

          <span
            style={{
              ...styles.validity,
              color: valid ? "#43d39e" : "#f59e0b",
            }}
          >
            {valid
              ? "Valid Measurement"
              : "No Valid Reading"}
          </span>
        </div>

        <div style={styles.infoRow}>
          <span>Current Angle</span>
          <strong>{angle}°</strong>
        </div>

        <div style={styles.infoRow}>
          <span>Last Reading</span>
          <strong>{lastReading}</strong>
        </div>
      </div>

      {/* SCAN DATA */}

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>
          SCAN DATA
        </h4>

        <div style={styles.infoRow}>
          <span>Total Scan Points</span>
          <strong>{pointCount}</strong>
        </div>

        <button
          style={styles.clearButton}
          onClick={onClearScan}
          disabled={pointCount === 0}
        >
          <Trash2 size={15} />
          Clear Scan
        </button>
      </div>

      <div style={styles.footer}>
        3DSPACE Universal Communication Layer · V1
      </div>
    </div>
  );
}

/* =========================================
   HARDWARE MONITOR STYLES
========================================= */

const styles = {
  container: {
    width: "100%",
    minHeight: "100%",
    padding: "14px",
    background: "#050505",
    color: "#dce5f2",
    fontFamily: "Inter, sans-serif",
    boxSizing: "border-box",
    overflowX: "hidden",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
  },

  title: {
    fontSize: "17px",
    margin: 0,
    fontWeight: 600,
  },

  subtitle: {
    fontSize: "10px",
    color: "#8292a8",
    marginTop: "5px",
  },

  section: {
    borderBottom: "1px solid #252525",
    paddingBottom: "18px",
    marginBottom: "18px",
  },

  sectionTitle: {
    fontSize: "10px",
    letterSpacing: "1px",
    color: "#8292a8",
    marginBottom: "14px",
  },

  fieldLabel: {
    display: "block",
    fontSize: "10px",
    color: "#94a3b8",
    margin: "12px 0 7px",
  },

  select: {
    width: "100%",
    padding: "10px",
    background: "#101010",
    color: "#dce5f2",
    border: "1px solid #303030",
    borderRadius: "6px",
    outline: "none",
    fontSize: "11px",
  },

  input: {
    width: "100%",
    padding: "10px",
    background: "#101010",
    color: "#dce5f2",
    border: "1px solid #303030",
    borderRadius: "6px",
    outline: "none",
    fontSize: "11px",
    boxSizing: "border-box",
  },

  helper: {
    color: "#718096",
    fontSize: "9px",
    lineHeight: 1.5,
  },

  statusBox: {
    background: "#090909",
    border: "1px solid #292929",
    borderRadius: "8px",
    padding: "12px",
    marginBottom: "20px",
  },

  statusHeader: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginBottom: "12px",
  },

  statusText: {
    fontSize: "11px",
    color: "#cbd5e1",
    overflowWrap: "anywhere",
  },

  connectButton: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "10px",
    background: "#1d4ed8",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  disconnectButton: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "10px",
    background: "#991b1b",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  infoRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    fontSize: "11px",
    marginBottom: "12px",
    color: "#94a3b8",
  },

  angleDisplay: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    fontSize: "12px",
  },

  slider: {
    display: "block",
    width: "100%",
    height: "24px",
    margin: "16px 0 5px",
    accentColor: "#438cf5",
  },

  rangeLabels: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: "10px",
    color: "#64748b",
    marginBottom: "14px",
  },

  primaryButton: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "10px",
    background: "#1d4ed8",
    color: "white",
    border: "none",
    borderRadius: "6px",
    marginBottom: "8px",
    cursor: "pointer",
  },

  secondaryButton: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "10px",
    background: "#151515",
    color: "#dce5f2",
    border: "1px solid #303030",
    borderRadius: "6px",
    cursor: "pointer",
  },

  distanceCard: {
    background: "#090909",
    border: "1px solid #292929",
    borderRadius: "8px",
    padding: "14px",
    marginBottom: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },

  distanceLabel: {
    fontSize: "11px",
    color: "#94a3b8",
  },

  distanceValue: {
    fontSize: "30px",
    fontWeight: 700,
    color: "#438cf5",
  },

  validity: {
    fontSize: "10px",
  },

  clearButton: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "9px",
    background: "#151515",
    color: "#dce5f2",
    border: "1px solid #303030",
    borderRadius: "6px",
    cursor: "pointer",
  },

  footer: {
    textAlign: "center",
    fontSize: "9px",
    color: "#526174",
    padding: "8px",
  },
};
