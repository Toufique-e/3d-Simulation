
import math

from ..config import (
    LIDAR_FOV_DEG,
    LIDAR_ROWS,
    LIDAR_COLS
)


def project_scan(valid_scan):

    points = []

    for reading in valid_scan:

        row = reading["row"]
        col = reading["col"]

        dz = reading["distance_mm"] / 1000.0

        horizontal_angle = math.radians(
            ((col - 3.5) * LIDAR_FOV_DEG) / LIDAR_COLS
        )

        vertical_angle = math.radians(
            ((row - 3.5) * LIDAR_FOV_DEG) / LIDAR_ROWS
        )

        x = dz * math.tan(horizontal_angle)
        y = dz * math.tan(vertical_angle)
        z = dz

        points.append({
            "x": x,
            "y": y,
            "z": z
        })

    return points
