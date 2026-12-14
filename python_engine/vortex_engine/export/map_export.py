
from pathlib import Path
import numpy as np


def export_point_cloud(
    points,
    filename="data/processed/vortex_map.ply"
):

    points = np.asarray(points, dtype=np.float32)

    if points.size == 0:
        print("No points available.")
        return False

    points = points.reshape(-1, 3)
    points = points[np.isfinite(points).all(axis=1)]

    if len(points) == 0:
        print("No valid points.")
        return False

    output_path = Path(filename)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with output_path.open("w", encoding="utf-8") as file:

        file.write("ply\n")
        file.write("format ascii 1.0\n")
        file.write(f"element vertex {len(points)}\n")
        file.write("property float x\n")
        file.write("property float y\n")
        file.write("property float z\n")
        file.write("end_header\n")

        for x, y, z in points:
            file.write(f"{x} {y} {z}\n")

    print(f"Exported: {output_path}")
    print(f"Points: {len(points)}")

    return True
