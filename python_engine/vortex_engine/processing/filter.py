
from ..config import VALID_TARGET_STATUSES


def filter_scan(scan):

    valid_readings = []

    for index in range(64):

        distance = scan.distances_mm[index]
        status = scan.target_status[index]

        if status not in VALID_TARGET_STATUSES:
            continue

        if not isinstance(distance, (int, float)):
            continue

        if distance <= 0:
            continue

        row = index // 8
        col = index % 8

        valid_readings.append({
            "row": row,
            "col": col,
            "distance_mm": float(distance),
            "status": status
        })

    return valid_readings
