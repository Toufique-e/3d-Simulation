
import { useState } from "react";
import {
  Activity, Box, Cable, ChevronDown, ChevronRight, Cpu, FileBox,
  FolderOpen, Layers3, Plus, Radio, Radar, ScanLine, Search, Settings,
  Trash2, Upload, Wifi, X, Save, FolderUp, FilePlus2
} from "lucide-react";

export default function WorkspaceSidebar({
  fileName,
  scanPointCount = 0,
  onImport,
  onClearScan,
  onOpenDevices,
  onSelectItem,
  selectedItem = "scene",
  gridVisible = true,
  onToggleGrid,
  onSaveProject,
  onLoadProject,
  onNewProject,
}) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState({
    projects: true,
    scene: true,
    devices: true,
    sensors: true,
    assets: true,
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const query = search.trim().toLowerCase();

  const matches = (text) =>
    !query || text.toLowerCase().includes(query);

  const toggle = (key) =>
    setExpanded((current) => ({
      ...current,
      [key]: !current[key],
    }));

  const select = (id) => onSelectItem?.(id);

  const rowClass = (id) =>
    `workspace-tree-item ${selectedItem === id ? "active" : ""}`;

  const projectVisible =
    matches("project explorer") ||
    matches("scene") ||
    matches(fileName || "3D Objects") ||
    matches("scan points");

  const devicesVisible =
    matches("devices") ||
    matches("usb serial") ||
    matches("wi-fi devices") ||
    matches("network agent");

  const sensorsVisible =
    matches("sensors") ||
    matches("range sensor") ||
    matches("point cloud");

  const assetsVisible =
    matches("assets") ||
    matches("imported models") ||
    (fileName ? matches(fileName) : false);

  return (
    <aside className="left-panel workspace-sidebar">
      <div className="panel-heading">
        <span>WORKSPACE</span>

        <button
          type="button"
          className="sidebar-heading-button"
          title="Collapse all sections"
          onClick={() => {
            const allOpen = Object.values(expanded).some(Boolean);

            setExpanded({
              projects: !allOpen,
              scene: !allOpen,
              devices: !allOpen,
              sensors: !allOpen,
              assets: !allOpen,
            });
          }}
        >
          <ChevronDown size={15} />
        </button>
      </div>

      {/* WORKSPACE SEARCH */}
      <div className="search-box">
        <Search size={14} />

        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search workspace..."
          aria-label="Search workspace"
        />

        {search && (
          <button
            type="button"
            className="sidebar-clear-search"
            onClick={() => setSearch("")}
            aria-label="Clear search"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div className="workspace-sidebar-scroll">

        {/* PROJECT EXPLORER */}
        {projectVisible && (
          <section className="sidebar-section">
            <div className="section-title workspace-section-title">
              <button
                type="button"
                className="sidebar-section-toggle"
                onClick={() => toggle("projects")}
              >
                {expanded.projects
                  ? <ChevronDown size={13} />
                  : <ChevronRight size={13} />}

                <FolderOpen size={15} />
                <span>Project Explorer</span>
              </button>

              <div className="sidebar-add-wrap">
                <button
                  type="button"
                  className="sidebar-add-button"
                  title="Project actions"
                  onClick={() => setMenuOpen((value) => !value)}
                >
                  <Plus size={17} />
                </button>

                {menuOpen && (
                  <div className="sidebar-add-menu">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNewProject?.();
                      }}
                    >
                      <FilePlus2 size={14} />
                      New Project
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onImport?.();
                      }}
                    >
                      <Upload size={14} />
                      Import 3D Model
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSaveProject?.();
                      }}
                    >
                      <Save size={14} />
                      Save Project
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onLoadProject?.();
                      }}
                    >
                      <FolderUp size={14} />
                      Open Project
                    </button>

                    <button
                      type="button"
                      disabled={!scanPointCount}
                      onClick={() => {
                        setMenuOpen(false);
                        onClearScan?.();
                      }}
                    >
                      <Trash2 size={14} />
                      Clear Scan Points
                    </button>
                  </div>
                )}
              </div>
            </div>

            {expanded.projects && (
              <div className="sidebar-tree">
                <button
                  type="button"
                  className={rowClass("scene")}
                  onClick={() => {
                    toggle("scene");
                    select("scene");
                  }}
                >
                  {expanded.scene
                    ? <ChevronDown size={13} />
                    : <ChevronRight size={13} />}

                  <Layers3 size={15} />
                  <span>Scene</span>
                </button>

                {expanded.scene && (
                  <div className="sidebar-tree-children">
                    {fileName && matches(fileName) && (
                      <button
                        type="button"
                        className={rowClass("model")}
                        title={fileName}
                        onClick={() => select("model")}
                      >
                        <Box size={14} />
                        <span>{fileName}</span>
                      </button>
                    )}

                    {matches("Scan Points") && (
                      <button
                        type="button"
                        className={rowClass("scan-points")}
                        onClick={() => select("scan-points")}
                      >
                        <Radar size={14} />
                        <span>Scan Points</span>
                        <small>
                          {scanPointCount.toLocaleString()}
                        </small>
                      </button>
                    )}

                    {!fileName && scanPointCount === 0 && (
                      <div className="sidebar-empty-tree">
                        No objects in scene
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* DEVICES */}
        {devicesVisible && (
          <section className="sidebar-section">
            <div className="section-title workspace-section-title">
              <button
                type="button"
                className="sidebar-section-toggle"
                onClick={() => toggle("devices")}
              >
                {expanded.devices
                  ? <ChevronDown size={13} />
                  : <ChevronRight size={13} />}

                <Cpu size={15} />
                <span>Devices</span>
                <span className="section-tag">UNIVERSAL</span>
              </button>
            </div>

            {expanded.devices && (
              <div className="sidebar-tree">
                <button
                  type="button"
                  className={rowClass("usb")}
                  onClick={() => {
                    select("usb");
                    onOpenDevices?.();
                  }}
                >
                  <Cable size={14} />
                  <span>USB Serial</span>
                  <small>Manage</small>
                </button>

                <button
                  type="button"
                  className={rowClass("wifi")}
                  onClick={() => {
                    select("wifi");
                    onOpenDevices?.();
                  }}
                >
                  <Wifi size={14} />
                  <span>Wi-Fi Devices</span>
                  <small>Manage</small>
                </button>

                <button
                  type="button"
                  className={rowClass("network")}
                  onClick={() => {
                    select("network");
                    onOpenDevices?.();
                  }}
                >
                  <Radio size={14} />
                  <span>Network Agent</span>
                  <small>Manage</small>
                </button>
              </div>
            )}
          </section>
        )}

        {/* SENSORS */}
        {sensorsVisible && (
          <section className="sidebar-section">
            <div className="section-title workspace-section-title">
              <button
                type="button"
                className="sidebar-section-toggle"
                onClick={() => toggle("sensors")}
              >
                {expanded.sensors
                  ? <ChevronDown size={13} />
                  : <ChevronRight size={13} />}

                <Activity size={15} />
                <span>Sensors</span>
              </button>
            </div>

            {expanded.sensors && (
              <div className="sidebar-tree">
                <button
                  type="button"
                  className={rowClass("range-sensor")}
                  onClick={() => {
                    select("range-sensor");
                    onOpenDevices?.();
                  }}
                >
                  <Radar size={14} />
                  <span>Range Sensor</span>
                  <small>Input</small>
                </button>

                <button
                  type="button"
                  className={rowClass("point-cloud")}
                  onClick={() => select("scan-points")}
                >
                  <ScanLine size={14} />
                  <span>Point Cloud</span>
                  <small>
                    {scanPointCount.toLocaleString()} pts
                  </small>
                </button>
              </div>
            )}
          </section>
        )}

        {/* ASSETS */}
        {assetsVisible && (
          <section className="sidebar-section">
            <div className="section-title workspace-section-title">
              <button
                type="button"
                className="sidebar-section-toggle"
                onClick={() => toggle("assets")}
              >
                {expanded.assets
                  ? <ChevronDown size={13} />
                  : <ChevronRight size={13} />}

                <FileBox size={15} />
                <span>Assets</span>
              </button>
            </div>

            {expanded.assets && (
              <div className="sidebar-tree">
                <button
                  type="button"
                  className={rowClass("assets")}
                  onClick={() => {
                    select("assets");
                    onImport?.();
                  }}
                >
                  <Box size={14} />
                  <span>Import / Manage Models</span>
                </button>
              </div>
            )}
          </section>
        )}

        {query &&
          !projectVisible &&
          !devicesVisible &&
          !sensorsVisible &&
          !assetsVisible && (
            <div className="sidebar-no-results">
              No matching workspace items
            </div>
          )}
      </div>

      {/* SETTINGS */}
      <button
        type="button"
        className="sidebar-settings"
        onClick={() => setSettingsOpen(true)}
      >
        <Settings size={15} />
        Settings
      </button>

      {settingsOpen && (
        <div
          className="workspace-settings-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSettingsOpen(false);
            }
          }}
        >
          <div
            className="workspace-settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="workspace-settings-title"
          >
            <div className="workspace-settings-header">
              <strong id="workspace-settings-title">
                Workspace Settings
              </strong>

              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
              >
                <X size={17} />
              </button>
            </div>

            <label className="workspace-setting-row">
              <span>
                <strong>Viewport Grid</strong>
                <small>Show or hide the 3D reference grid</small>
              </span>

              <input
                type="checkbox"
                checked={gridVisible}
                onChange={() => onToggleGrid?.()}
              />
            </label>

            <div className="workspace-settings-footer">
              3DSPACE Workspace · V1
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
