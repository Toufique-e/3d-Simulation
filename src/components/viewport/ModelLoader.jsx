
import { useEffect, useState, useRef } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Box3, Vector3 } from "three";

export default function ModelLoader({ file, onSelect }) {
  const [model, setModel] = useState(null);
  const [error, setError] = useState("");
  const selectedRef = useRef(null);

  useEffect(() => {
    if (!file) return;

    const loader = new GLTFLoader();
    const fileURL = URL.createObjectURL(file);

    setModel(null);
    setError("");

    loader.load(
      fileURL,
      (gltf) => {
        console.log("GLB LOADED SUCCESSFULLY");

        const scene = gltf.scene;
        const box = new Box3().setFromObject(scene);
        const center = new Vector3();

        box.getCenter(center);
        scene.position.sub(center);

        setModel(scene);
        URL.revokeObjectURL(fileURL);
      },
      undefined,
      (err) => {
        console.error("GLB LOADING ERROR:", err);
        setError("Unable to load this 3D model.");
        URL.revokeObjectURL(fileURL);
      }
    );

    return () => {
      URL.revokeObjectURL(fileURL);
    };
  }, [file]);

  useEffect(() => {
    return () => {
      const previous = selectedRef.current;

      if (previous) {
        previous.object.material = previous.originalMaterial;
      }
    };
  }, []);

  if (error || !model) return null;

  return (
    <primitive
      object={model}
      onClick={(event) => {
        event.stopPropagation();

        const clickedObject = event.object;

        if (!clickedObject.material) return;

        // Restore previous selection
        const previous = selectedRef.current;

        if (previous) {
          previous.object.material = previous.originalMaterial;
        }

        // Clicking the same object again deselects it
        if (previous?.object === clickedObject) {
          selectedRef.current = null;

          if (onSelect) onSelect(null);
          return;
        }

        // Save original material
        const originalMaterial = clickedObject.material;

        // Create highlighted material
        const highlightedMaterial = Array.isArray(originalMaterial)
          ? originalMaterial.map((material) => {
              const clone = material.clone();
              if (clone.color) clone.color.set("#00ff88");
              return clone;
            })
          : originalMaterial.clone();

        if (!Array.isArray(highlightedMaterial)) {
          if (highlightedMaterial.color) {
            highlightedMaterial.color.set("#00ff88");
          }
        }

        clickedObject.material = highlightedMaterial;

        selectedRef.current = {
          object: clickedObject,
          originalMaterial,
        };

        if (onSelect) onSelect(clickedObject);

        console.log("Selected and Highlighted:", clickedObject.name || clickedObject.type);
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
      }}
    />
  );
}
