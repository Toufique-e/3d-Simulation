
import {
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";

import * as THREE from "three";
import { Canvas } from "@react-three/fiber";

import {
  OrbitControls,
  Grid,
  GizmoHelper,
  GizmoViewport,
  TransformControls,
} from "@react-three/drei";

import {
  Home,
  Maximize,
  Focus,
} from "lucide-react";

import ModelLoader from "./ModelLoader";

// ======================================
// EDITABLE POINT CLOUD
// ======================================

function ScanPointCloud({ points = [], onSelect }) {
  return (
    <group name="3DSPACE Editable Scan Points">
      {points.map((point, index) => {
        const pointId = point.id ?? `legacy-point-${index}`;

        return (
          <mesh
            key={pointId}
            name={`Scan Point ${index + 1}`}
            position={[
              Number(point.x) || 0,
              Number(point.y) || 0,
              Number(point.z) || 0,
            ]}
            rotation={point.rotation || [0, 0, 0]}
            scale={point.scale || [1, 1, 1]}
            userData={{
              isScanPoint: true,
              pointId,
              pointIndex: index,
            }}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(event.object);
            }}
          >
            <sphereGeometry args={[0.035, 12, 12]} />

            <meshStandardMaterial
              color="#38bdf8"
              emissive="#075985"
              emissiveIntensity={0.25}
              roughness={0.4}
            />
          </mesh>
        );
      })}
    </group>
  );
}

// ======================================
// ORIGIN MARKER
// ======================================

function OriginMarker() {
  return (
    <mesh
      position={[0, 0, 0]}
      renderOrder={10}
      raycast={() => null}
    >
      <sphereGeometry args={[0.012, 16, 16]} />

      <meshBasicMaterial
        color="#fbbf24"
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

// ======================================
// SCENE
// ======================================

function Scene({
  file,
  selectedObject,
  setSelectedObject,
  saveHistory,
  activeTool,
  onTransformChange,
  onTransformEnd,
  scanPoints,
  cameraActionsRef,
}) {
  const orbitRef = useRef(null);
  const initialCameraSaved = useRef(false);

  const transformMode = {
    move: "translate",
    rotate: "rotate",
    scale: "scale",
  }[activeTool];

  // ----------------------------------
  // CAMERA: HOME VIEW
  // ----------------------------------

  const homeView = useCallback(() => {
    const controls = orbitRef.current;
    if (!controls) return;

    controls.reset();
    controls.update();
  }, []);

  // ----------------------------------
  // CAMERA: FIT TO SCAN
  // ----------------------------------

  const fitToScan = useCallback(() => {
    const controls = orbitRef.current;
    if (!controls) return;

    const camera = controls.object;

    if (!scanPoints.length) {
      homeView();
      return;
    }

    const box = new THREE.Box3();

    scanPoints.forEach((point) => {
      const x = Number(point.x);
      const y = Number(point.y);
      const z = Number(point.z);

      if (
        Number.isFinite(x) &&
        Number.isFinite(y) &&
        Number.isFinite(z)
      ) {
        box.expandByPoint(new THREE.Vector3(x, y, z));
      }
    });

    if (box.isEmpty()) {
      homeView();
      return;
    }

    const sphere = box.getBoundingSphere(new THREE.Sphere());

    const center = sphere.center;
    const radius = Math.max(sphere.radius, 0.1);

    const direction = camera.position
      .clone()
      .sub(controls.target);

    if (direction.lengthSq() === 0) {
      direction.set(1, 0.8, 1);
    }

    direction.normalize();

    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(
      Math.tan(verticalFov / 2) * camera.aspect
    );

    const limitingFov = Math.min(verticalFov, horizontalFov);

    const distance =
      (radius / Math.sin(limitingFov / 2)) * 1.25;

    controls.target.copy(center);

    camera.position
      .copy(center)
      .add(direction.multiplyScalar(distance));

    camera.near = Math.max(distance / 10000, 0.001);
    camera.far = Math.max(distance * 100, 1000);

    camera.updateProjectionMatrix();
    controls.update();
  }, [scanPoints, homeView]);

  // ----------------------------------
  // CAMERA: FOCUS SELECTION
  // ----------------------------------

  const focusSelection = useCallback(() => {
    const controls = orbitRef.current;

    if (!controls || !selectedObject) return;

    selectedObject.updateWorldMatrix(true, true);

    const box = new THREE.Box3().setFromObject(selectedObject);
    const center = box.getCenter(new THREE.Vector3());

    const camera = controls.object;

    const direction = camera.position
      .clone()
      .sub(controls.target);

    if (direction.lengthSq() === 0) {
      direction.set(1, 0.8, 1);
    }

    direction.normalize();

    const sphere = box.getBoundingSphere(new THREE.Sphere());

    const radius = selectedObject.userData?.isScanPoint
      ? 0.035
      : Math.max(sphere.radius, 0.1);

    const distance = Math.max(radius * 4, 0.5);

    controls.target.copy(center);

    camera.position
      .copy(center)
      .add(direction.multiplyScalar(distance));

    camera.near = Math.max(distance / 10000, 0.001);
    camera.far = Math.max(distance * 100, 1000);

    camera.updateProjectionMatrix();
    controls.update();
  }, [selectedObject]);

  // ----------------------------------
  // REGISTER CAMERA ACTIONS
  // ----------------------------------

  useEffect(() => {
    cameraActionsRef.current = {
      home: homeView,
      fit: fitToScan,
      focus: focusSelection,
    };

    return () => {
      cameraActionsRef.current = {};
    };
  }, [
    cameraActionsRef,
    homeView,
    fitToScan,
    focusSelection,
  ]);

  // Save initial camera state once controls are ready.
  useEffect(() => {
    const controls = orbitRef.current;

    if (controls && !initialCameraSaved.current) {
      controls.saveState();
      initialCameraSaved.current = true;
    }
  });

  return (
    <>
      <color attach="background" args={["#0c111a"]} />

      {/* LIGHTING */}
      <ambientLight intensity={1.5} />

      <directionalLight
        position={[5, 8, 5]}
        intensity={2}
        castShadow
      />

      <directionalLight
        position={[-5, 3, -5]}
        intensity={0.5}
      />

      {/* GRID */}
      <Grid
        infiniteGrid
        cellSize={1}
        sectionSize={5}
        cellColor="#273448"
        sectionColor="#52647d"
        fadeDistance={40}
        position={[0, 0, 0]}
      />

      {/* IMPORTED MODEL */}
      {file && (
        <ModelLoader
          file={file}
          onSelect={setSelectedObject}
        />
      )}

      <OriginMarker />

      {/* EDITABLE SCAN POINTS */}
      <ScanPointCloud
        points={scanPoints}
        onSelect={setSelectedObject}
      />

      {/* TRANSFORM GIZMO */}
      {selectedObject && transformMode && (
        <TransformControls
          key={activeTool}
          object={selectedObject}
          mode={transformMode}
          size={0.9}
          space="world"
          showX
          showY
          showZ
          onMouseDown={() => {
            saveHistory(selectedObject);
          }}
          onObjectChange={() => {
            onTransformChange?.();
          }}
          onMouseUp={() => {
            onTransformEnd?.(selectedObject);
          }}
          onDraggingChanged={(event) => {
            if (orbitRef.current) {
              orbitRef.current.enabled = !event.value;
            }
          }}
        />
      )}

      {/* ORBIT CONTROLS */}
      <OrbitControls
        ref={orbitRef}
        makeDefault
        target={[0, 0.5, 0]}
        enableDamping
        dampingFactor={0.08}
        enablePan
        enableZoom
        enableRotate
        minDistance={0.001}
        maxDistance={1000}
        maxPolarAngle={Math.PI}
      />

      {/* XYZ GIZMO */}
      <GizmoHelper
        alignment="bottom-right"
        margin={[70, 70]}
      >
        <GizmoViewport
          axisColors={[
            "#ef4444",
            "#22c55e",
            "#3b82f6",
          ]}
          labelColor="white"
        />
      </GizmoHelper>
    </>
  );
}

// ======================================
// HISTORY
// ======================================

function createSnapshot(object) {
  return {
    object,
    position: object.position.toArray(),
    rotation: object.rotation.toArray(),
    scale: object.scale.toArray(),
  };
}

function restoreSnapshot(snapshot) {
  const object = snapshot.object;

  object.position.fromArray(snapshot.position);
  object.rotation.fromArray(snapshot.rotation);
  object.scale.fromArray(snapshot.scale);

  object.updateMatrixWorld(true);
}

// ======================================
// MAIN VIEWPORT
// ======================================

export default function Viewport3D({
  file,
  activeTool = "move",
  selectedObject,
  onSelectObject,
  onTransformChange,
  onPointTransform,
  scanPoints = [],
}) {
  const historyRef = useRef([]);
  const redoRef = useRef([]);
  const cameraActionsRef = useRef({});

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // SAVE HISTORY
  const saveHistory = useCallback((object) => {
    if (!object) return;

    historyRef.current.push(createSnapshot(object));

    if (historyRef.current.length > 50) {
      historyRef.current.shift();
    }

    redoRef.current = [];

    setCanUndo(true);
    setCanRedo(false);
  }, []);

  // COMMIT TRANSFORMED POINT
  const commitPointTransform = useCallback((object) => {
    if (!object?.userData?.isScanPoint) return;

    onPointTransform?.(
      object.userData.pointId,
      {
        position: object.position.toArray(),
        rotation: object.rotation.toArray(),
        scale: object.scale.toArray(),
      }
    );

    onTransformChange?.();
  }, [onPointTransform, onTransformChange]);

  // UNDO
  const undo = useCallback(() => {
    const previous = historyRef.current.pop();

    if (!previous) return;

    redoRef.current.push(createSnapshot(previous.object));

    restoreSnapshot(previous);

    commitPointTransform(previous.object);

    setCanUndo(historyRef.current.length > 0);
    setCanRedo(true);

    onTransformChange?.();
  }, [commitPointTransform, onTransformChange]);

  // REDO
  const redo = useCallback(() => {
    const next = redoRef.current.pop();

    if (!next) return;

    historyRef.current.push(createSnapshot(next.object));

    restoreSnapshot(next);

    commitPointTransform(next.object);

    setCanUndo(true);
    setCanRedo(redoRef.current.length > 0);

    onTransformChange?.();
  }, [commitPointTransform, onTransformChange]);

  // KEYBOARD SHORTCUTS
  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target;

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        return;
      }

      if (!(event.ctrlKey || event.metaKey)) return;

      const key = event.key.toLowerCase();

      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (
        key === "y" ||
        (key === "z" && event.shiftKey)
      ) {
        event.preventDefault();
        redo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [undo, redo]);

  // RESET HISTORY WHEN MODEL CHANGES
  useEffect(() => {
    historyRef.current = [];
    redoRef.current = [];

    setCanUndo(false);
    setCanRedo(false);

    onSelectObject?.(null);
  }, [file, onSelectObject]);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
        position: "relative",
        overflow: "hidden",
        background: "#0c111a",
      }}
    >
      {/* CAMERA NAVIGATION */}
      <div style={cameraToolbarStyle}>
        <button
          style={cameraButtonStyle}
          title="Restore initial camera view"
          onClick={() => cameraActionsRef.current.home?.()}
        >
          <Home size={15} />
          Home
        </button>

        <button
          style={cameraButtonStyle}
          title="Fit entire scan"
          onClick={() => cameraActionsRef.current.fit?.()}
        >
          <Maximize size={15} />
          Fit Scan
        </button>

        <button
          style={{
            ...cameraButtonStyle,
            opacity: selectedObject ? 1 : 0.45,
          }}
          disabled={!selectedObject}
          title="Focus selected object"
          onClick={() => cameraActionsRef.current.focus?.()}
        >
          <Focus size={15} />
          Focus
        </button>
      </div>

      {/* UNDO */}
      <button
        onClick={undo}
        disabled={!canUndo}
        title="Undo (Ctrl + Z)"
        style={{
          ...buttonStyle,
          left: "16px",
          background: canUndo ? "#26364b" : "#182231",
          color: canUndo ? "#ffffff" : "#718096",
        }}
      >
        ↶ Undo
      </button>

      {/* REDO */}
      <button
        onClick={redo}
        disabled={!canRedo}
        title="Redo (Ctrl + Y)"
        style={{
          ...buttonStyle,
          left: "112px",
          background: canRedo ? "#26364b" : "#182231",
          color: canRedo ? "#ffffff" : "#718096",
        }}
      >
        ↷ Redo
      </button>

      {/* CANVAS */}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [4, 3.5, 5],
          fov: 45,
          near: 0.001,
          far: 1000,
        }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 0.5, 0);
          camera.updateProjectionMatrix();
        }}
        onPointerMissed={() => {
          onSelectObject?.(null);
        }}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
        }}
      >
        <Scene
          file={file}
          selectedObject={selectedObject}
          setSelectedObject={onSelectObject}
          saveHistory={saveHistory}
          activeTool={activeTool}
          onTransformChange={onTransformChange}
          onTransformEnd={commitPointTransform}
          scanPoints={scanPoints}
          cameraActionsRef={cameraActionsRef}
        />
      </Canvas>
    </div>
  );
}

// ======================================
// STYLES
// ======================================

const buttonStyle = {
  position: "absolute",
  top: "58px",
  zIndex: 10,
  padding: "9px 14px",
  borderRadius: "7px",
  border: "1px solid #34445a",
  fontSize: "13px",
  fontWeight: 500,
  color: "#ffffff",
  cursor: "pointer",
  transition: "0.2s",
};

const cameraToolbarStyle = {
  position: "absolute",
  top: "16px",
  right: "16px",
  zIndex: 20,
  display: "flex",
  gap: "6px",
};

const cameraButtonStyle = {
  display: "flex",
  alignItems: "center",
  gap: "5px",
  padding: "8px 10px",
  background: "#1b293b",
  color: "#e2e8f0",
  border: "1px solid #34445a",
  borderRadius: "6px",
  fontSize: "12px",
  cursor: "pointer",
};
