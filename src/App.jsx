
import { useState, useRef, useCallback, useMemo } from "react";
import {
  Box, Upload, Layers3, Move3D, Rotate3D,
  Maximize, MousePointer2, Grid3X3, ChevronDown,
  Download, Cpu, Trash2, Radar, Activity, Database,
  Terminal, Map, Eye, ChevronRight, ScanLine, SlidersHorizontal
} from "lucide-react";

import Viewport3D from "./components/viewport/Viewport3D";
import HardwareMonitor from "./components/hardware/HardwareMonitor";
import WorkspaceSidebar from "./components/workspace/WorkspaceSidebar";
import { exportScanGLB } from "./hardware/ScanExporter";
import "./App.css";

function App() {
  const [activeTool, setActiveTool] = useState("select");
  const [projectName, setProjectName] = useState("Untitled Project");
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedObject, setSelectedObject] = useState(null);
  const [activeRightTab, setActiveRightTab] = useState("inspector");
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState("3d");
  const [bottomTab, setBottomTab] = useState("console");
  const [scanPoints, setScanPoints] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [, setTransformRevision] = useState(0);
  const [gridVisible, setGridVisible] = useState(true);
  const [selectedSidebarItem, setSelectedSidebarItem] = useState("scene");

  const fileInputRef = useRef(null);
  const projectInputRef = useRef(null);

  const refreshTransform = useCallback(() => {
    setTransformRevision((revision) => revision + 1);
  }, []);

  const addScanPoint = useCallback((point) => {
    setScanPoints((previous) => {
      const newPoint = {
        ...point,
        id: point.id ?? (
          globalThis.crypto?.randomUUID?.() ??
          `${Date.now()}-${Math.random()}`
        ),
        rotation: point.rotation ?? [0, 0, 0],
        scale: point.scale ?? [1, 1, 1],
      };

      return [...previous, newPoint].slice(-5000);
    });
  }, []);

  const clearScanPoints = useCallback(() => {
    setScanPoints([]);
    setSelectedObject(null);
  }, []);

  const updatePointTransform = useCallback((pointId, transform) => {
    if (!pointId) return;

    setScanPoints((previous) =>
      previous.map((point) => {
        if (point.id !== pointId) return point;

        return {
          ...point,
          x: transform.position[0],
          y: transform.position[1],
          z: transform.position[2],
          rotation: transform.rotation,
          scale: transform.scale,
          edited: true,
        };
      })
    );
  }, []);

  const updateSelectedPointCoordinate = (axis, rawValue) => {
    if (!selectedObject?.userData?.isScanPoint) return;

    const value = Number(rawValue);
    if (!Number.isFinite(value)) return;

    const pointId = selectedObject.userData.pointId;
    const axisIndex = { x: 0, y: 1, z: 2 }[axis];

    const position = selectedObject.position.toArray();
    position[axisIndex] = value;

    selectedObject.position[axis] = value;
    selectedObject.updateMatrixWorld(true);

    updatePointTransform(pointId, {
      position,
      rotation: selectedObject.rotation.toArray(),
      scale: selectedObject.scale.toArray(),
    });

    refreshTransform();
  };

  const deleteSelectedPoint = () => {
    if (!selectedObject?.userData?.isScanPoint) return;

    const pointId = selectedObject.userData.pointId;

    setScanPoints((previous) =>
      previous.filter((point) => point.id !== pointId)
    );

    setSelectedObject(null);
  };

  const handleExportGLB = async () => {
    if (!scanPoints.length) {
      window.alert("No scan data available. Scan something first.");
      return;
    }

    if (exporting) return;

    try {
      setExporting(true);
      await exportScanGLB(scanPoints);
    } catch (error) {
      console.error("GLB Export Error:", error);
      window.alert(
        "GLB export failed: " + (error.message || "Unknown error")
      );
    } finally {
      setExporting(false);
    }
  };

  const handleSaveProject = () => {
    const project = {
      format: "3DSPACE_PROJECT",
      version: 1,
      projectName,
      savedAt: new Date().toISOString(),
      scanPoints,
    };

    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(projectName || "3DSPACE_Project")
      .trim()
      .replace(/[^a-z0-9-_]+/gi, "_")}.3dspace.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadProject = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());

      if (
        parsed?.format !== "3DSPACE_PROJECT" ||
        !Array.isArray(parsed.scanPoints)
      ) {
        throw new Error("This is not a valid 3DSPACE project file.");
      }

      const validPoints = parsed.scanPoints.filter(
        (point) =>
          point &&
          Number.isFinite(Number(point.x)) &&
          Number.isFinite(Number(point.y)) &&
          Number.isFinite(Number(point.z))
      );

      setProjectName(
        typeof parsed.projectName === "string" && parsed.projectName.trim()
          ? parsed.projectName
          : "Untitled Project"
      );
      setScanPoints(validPoints.slice(-5000));
      setSelectedObject(null);
      setSelectedFile(null);
      setSelectedSidebarItem("scene");
    } catch (error) {
      window.alert(`Could not load project: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  };

  const handleFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedObject(null);
    setSelectedFile(file);
    event.target.value = "";
  };

  const updateTransform = (property, axis, rawValue) => {
    if (!selectedObject) return;

    const value = Number(rawValue);
    if (!Number.isFinite(value)) return;

    if (
      selectedObject.userData?.isScanPoint &&
      property === "position"
    ) {
      updateSelectedPointCoordinate(axis, value);
      return;
    }

    if (property === "rotation") {
      selectedObject.rotation[axis] = (value * Math.PI) / 180;
    } else {
      selectedObject[property][axis] = value;
    }

    selectedObject.updateMatrixWorld(true);
    refreshTransform();
  };

  const getTransformValue = (property, axis) => {
    if (!selectedObject) return "";

    const value = selectedObject[property][axis];

    if (property === "rotation") {
      return Number(((value * 180) / Math.PI).toFixed(2));
    }

    return Number(value.toFixed(3));
  };

  const renderTransformRow = (property, label) => (
    <div className="property-row" key={property}>
      <label>{label}</label>

      <div className="axis-inputs">
        {["x", "y", "z"].map((axis) => (
          <label className="axis-field" key={axis}>
            <span>{axis.toUpperCase()}</span>
            <input
              type="number"
              step={property === "rotation" ? "1" : "0.01"}
              value={getTransformValue(property, axis)}
              onChange={(event) =>
                updateTransform(property, axis, event.target.value)
              }
            />
          </label>
        ))}
      </div>
    </div>
  );

  const tools = [
    { id: "select", icon: MousePointer2, label: "Select" },
    { id: "move", icon: Move3D, label: "Move" },
    { id: "rotate", icon: Rotate3D, label: "Rotate" },
    { id: "scale", icon: Maximize, label: "Scale" },
  ];

  const selectedPoint =
    selectedObject?.userData?.isScanPoint === true;

  const latestPoint = scanPoints[scanPoints.length - 1];

  const scanBounds = useMemo(() => {
    if (!scanPoints.length) return null;

    const xs = scanPoints.map((p) => Number(p.x)).filter(Number.isFinite);
    const zs = scanPoints.map((p) => Number(p.z)).filter(Number.isFinite);

    if (!xs.length || !zs.length) return null;

    return {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minZ: Math.min(...zs),
      maxZ: Math.max(...zs),
    };
  }, [scanPoints]);

  return (
    <div className="app">
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        hidden
        onChange={handleFileUpload}
      />

      <input
        ref={projectInputRef}
        type="file"
        accept=".json,.3dspace.json"
        hidden
        onChange={handleLoadProject}
      />

      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Box size={19} strokeWidth={2.2} />
          </div>
          <span>3D<span className="brand-light">SPACE</span></span>
          <span className="brand-edition">STUDIO</span>
        </div>

        <div className="top-menu">
          <button onClick={() => projectInputRef.current?.click()}>File</button>
          <button onClick={() => setSelectedObject(null)}>Edit</button>
          <button onClick={() => setGridVisible((value) => !value)}>View</button>
          <button onClick={() => setActiveRightTab("hardware")}>Devices</button>
          <button onClick={() => window.alert("3DSPACE V1 — Universal Scanning & Mapping Studio")}>Help</button>
        </div>

        <div className="project-name">
          <span className="project-indicator" />
          <input
            aria-label="Project name"
            value={projectName}
            onChange={(event) => setProjectName(event.target.value)}
          />
          <ChevronDown size={14} />
        </div>

        <div className="top-actions">
          <button
            className="top-btn subtle"
            onClick={handleExportGLB}
            disabled={!scanPoints.length || exporting}
          >
            <Download size={15} />
            {exporting ? "Exporting…" : "Export"}
          </button>

          <button
            className="top-btn primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} />
            Import 3D
          </button>
        </div>
      </header>

      <div className="main-toolbar">
        <div className="toolbar-group">
          <span className="toolbar-caption">TOOLS</span>

          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                className={`tool-btn ${activeTool === tool.id ? "selected" : ""}`}
                onClick={() => setActiveTool(tool.id)}
                title={tool.label}
              >
                <Icon size={16} />
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        <div className="toolbar-group toolbar-right">
          <button
            className={`tool-btn ${gridVisible ? "selected-soft" : ""}`}
            onClick={() => setGridVisible((value) => !value)}
            title="Toggle grid"
          >
            <Grid3X3 size={16} />
            <span>Grid</span>
          </button>

          <span className="toolbar-divider" />

          <span className="coordinate-readout">
            WORLD <b>X 0.00</b><b>Y 0.00</b><b>Z 0.00</b>
          </span>
        </div>
      </div>

      <main className="workspace">
        <WorkspaceSidebar
          fileName={selectedFile?.name}
          scanPointCount={scanPoints.length}
          onImport={() => fileInputRef.current?.click()}
          onClearScan={clearScanPoints}
          onOpenDevices={() => setActiveRightTab("hardware")}
          onSelectItem={(item) => {
            setSelectedSidebarItem(item);
            if (item === "devices") setActiveRightTab("hardware");
            if (item === "scan-points") setActiveRightTab("inspector");
          }}
          selectedItem={selectedSidebarItem}
          gridVisible={gridVisible}
          onToggleGrid={() => setGridVisible((value) => !value)}
          onSaveProject={handleSaveProject}
          onLoadProject={() => projectInputRef.current?.click()}
          onNewProject={() => {
            setProjectName("Untitled Project");
            setSelectedFile(null);
            setSelectedObject(null);
            setScanPoints([]);
            setSelectedSidebarItem("scene");
          }}
        />

        <section className="center-workspace">
          <div className="center-tabs">
            <div className="view-tabs">
              <button
                className={activeWorkspaceTab === "3d" ? "active" : ""}
                onClick={() => setActiveWorkspaceTab("3d")}
              >
                <Box size={14} />
                3D View
              </button>

              <button
                className={activeWorkspaceTab === "map" ? "active" : ""}
                onClick={() => setActiveWorkspaceTab("map")}
              >
                <Map size={14} />
                2D Map
              </button>
            </div>

            <div className="viewport-status">
              <span className="live-dot" />
              VIEWPORT
              <span className="status-separator">/</span>
              {activeWorkspaceTab === "3d" ? "PERSPECTIVE" : "TOP ORTHOGRAPHIC"}
            </div>

            <button className="icon-only" title="Viewport settings">
              <SlidersHorizontal size={15} />
            </button>
          </div>

          <div className="viewport-stage">
            {activeWorkspaceTab === "3d" ? (
              <Viewport3D
                file={selectedFile}
                activeTool={activeTool}
                selectedObject={selectedObject}
                onSelectObject={setSelectedObject}
                onTransformChange={refreshTransform}
                onPointTransform={updatePointTransform}
                scanPoints={scanPoints}
                gridVisible={gridVisible}
              />
            ) : (
              <div className="map-view">
                <div className="map-grid" />
                <div className="map-label top-left">TOP VIEW · XZ PROJECTION</div>

                {scanPoints.length ? (
                  <svg
                    className="map-points"
                    viewBox="0 0 600 440"
                    preserveAspectRatio="xMidYMid meet"
                  >
                    {scanPoints.map((point, index) => {
                      const minX = scanBounds?.minX ?? -1;
                      const maxX = scanBounds?.maxX ?? 1;
                      const minZ = scanBounds?.minZ ?? -1;
                      const maxZ = scanBounds?.maxZ ?? 1;

                      const x = 40 + (
                        (Number(point.x) - minX) /
                        Math.max(maxX - minX, 0.01)
                      ) * 520;

                      const y = 40 + (
                        (Number(point.z) - minZ) /
                        Math.max(maxZ - minZ, 0.01)
                      ) * 360;

                      return (
                        <circle
                          key={point.id ?? index}
                          cx={x}
                          cy={y}
                          r="3"
                          fill="#4ea1ff"
                          opacity=".85"
                        />
                      );
                    })}

                    <circle cx="300" cy="220" r="5" fill="#f6c453" />
                  </svg>
                ) : (
                  <div className="map-empty">
                    <Map size={32} />
                    <strong>No map data yet</strong>
                    <span>Connect a supported device and start scanning.</span>
                  </div>
                )}

                <div className="map-legend">
                  <span><i /> Scan points</span>
                  <span><i className="origin-dot" /> Origin</span>
                </div>
              </div>
            )}

            <div className="viewport-hud">
              <span>
                <Eye size={12} />
                {activeWorkspaceTab === "3d" ? "Perspective" : "Top View"}
              </span>
              <span>Points: {scanPoints.length.toLocaleString()}</span>
              <span>Units: m</span>
            </div>
          </div>

          <section className="bottom-dock">
            <div className="dock-tabs">
              <button
                className={bottomTab === "console" ? "active" : ""}
                onClick={() => setBottomTab("console")}
              >
                <Terminal size={13} /> Console
              </button>

              <button
                className={bottomTab === "data" ? "active" : ""}
                onClick={() => setBottomTab("data")}
              >
                <Database size={13} /> Scanner Data
              </button>

              <button
                className={bottomTab === "logs" ? "active" : ""}
                onClick={() => setBottomTab("logs")}
              >
                <Activity size={13} /> Logs
              </button>

              <span className="dock-spacer" />
              <span className="dock-summary">
                {scanPoints.length.toLocaleString()} POINTS
              </span>
            </div>

            <div className="dock-content">
              {bottomTab === "console" && (
                <>
                  <span className="console-time">[SYSTEM]</span>
                  3DSPACE workspace initialized.
                  <span className="console-muted">Ready for device connection.</span>
                </>
              )}

              {bottomTab === "data" && (
                <>
                  <span className="console-time">SCAN DATA</span>
                  {scanPoints.length} points collected.
                  {latestPoint
                    ? ` Latest: ${Number(latestPoint.distance).toFixed(2)} cm at ${latestPoint.angle}°`
                    : " No measurements received yet."}
                </>
              )}

              {bottomTab === "logs" && (
                <>
                  <span className="console-time">STATUS</span>
                  {latestPoint
                    ? `Last measurement received from ${latestPoint.deviceId || "connected device"}.`
                    : "No recent device events."}
                </>
              )}
            </div>
          </section>
        </section>

        <aside className="right-panel">
          <div className="right-tabs">
            <button
              className={activeRightTab === "inspector" ? "tab-active" : ""}
              onClick={() => setActiveRightTab("inspector")}
            >
              <SlidersHorizontal size={13} /> Inspector
            </button>

            <button
              className={activeRightTab === "hardware" ? "tab-active" : ""}
              onClick={() => setActiveRightTab("hardware")}
            >
              <Cpu size={13} /> Devices
            </button>
          </div>

          {activeRightTab === "inspector" ? (
            <div className="inspector-content">
              {selectedObject ? (
                <>
                  <div className="inspector-object">
                    <div className="inspector-object-icon">
                      <Box size={18} />
                    </div>
                    <div>
                      <strong>{selectedObject.name || selectedObject.type}</strong>
                      <span>{selectedPoint ? "Individual scan point" : "3D object"}</span>
                    </div>
                  </div>

                  <div className="inspector-section">
                    <div className="inspector-section-title">
                      TRANSFORM <span>WORLD SPACE</span>
                    </div>
                    {renderTransformRow("position", "Position")}
                    {renderTransformRow("rotation", "Rotation")}
                    {renderTransformRow("scale", "Scale")}
                  </div>

                  {selectedPoint && (
                    <div className="inspector-section">
                      <div className="inspector-section-title">POINT DETAILS</div>
                      <p className="muted-copy">
                        ID: {selectedObject.userData.pointId}
                      </p>
                      <button className="danger-action" onClick={deleteSelectedPoint}>
                        <Trash2 size={14} /> Delete selected point
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="inspector-empty">
                  <div className="empty-symbol"><Box size={22} /></div>
                  <strong>Nothing selected</strong>
                  <span>
                    Select an object or scan point in the viewport
                    to inspect its properties.
                  </span>
                </div>
              )}

              <div className="inspector-section scan-settings">
                <div className="inspector-section-title">SCAN OVERVIEW</div>

                <div className="metric-row">
                  <span>Total points</span>
                  <strong>{scanPoints.length.toLocaleString()}</strong>
                </div>

                <div className="metric-row">
                  <span>Latest distance</span>
                  <strong>
                    {latestPoint
                      ? `${Number(latestPoint.distance).toFixed(1)} cm`
                      : "—"}
                  </strong>
                </div>

                <div className="metric-row">
                  <span>Latest angle</span>
                  <strong>{latestPoint ? `${latestPoint.angle}°` : "—"}</strong>
                </div>

                <button
                  className="clear-scan-btn"
                  onClick={clearScanPoints}
                  disabled={!scanPoints.length}
                >
                  <Trash2 size={13} /> Clear scan data
                </button>
              </div>
            </div>
          ) : (
            <div className="hardware-content">
              <HardwareMonitor
                onPointAdded={addScanPoint}
                pointCount={scanPoints.length}
                onClearScan={clearScanPoints}
              />
            </div>
          )}
        </aside>
      </main>

      <footer className="statusbar">
        <span><span className="live-dot" /> Ready</span>
        <span>3DSPACE UNIVERSAL SCANNING & MAPPING</span>
        <span>V1 · {scanPoints.length.toLocaleString()} scan points</span>
      </footer>
    </div>
  );
}

export default App;
