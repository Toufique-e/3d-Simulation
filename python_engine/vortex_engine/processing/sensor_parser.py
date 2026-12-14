
from ..models import ScanData, IMUData


def parse_scan(packet):

    if packet.get("type") != "scan":
        raise ValueError("Invalid packet type")

    distances = packet.get("distance_mm")
    statuses = packet.get("target_status")

    if not isinstance(distances, list) or len(distances) != 64:
        raise ValueError("Expected exactly 64 distances")

    if not isinstance(statuses, list) or len(statuses) != 64:
        raise ValueError("Expected exactly 64 target statuses")

    imu_packet = packet.get("imu", {})

    imu = IMUData(
        yaw_deg=float(imu_packet["yaw_deg"]),
        pitch_deg=float(imu_packet["pitch_deg"]),
        roll_deg=float(imu_packet["roll_deg"])
    )

    position = packet.get("world_position_m", [0, 0, 0])

    if len(position) != 3:
        raise ValueError("world_position_m must contain 3 values")

    return ScanData(
        timestamp_ms=int(packet["timestamp_ms"]),
        turret_angle_deg=float(packet["turret_angle_deg"]),
        distances_mm=distances,
        target_status=statuses,
        imu=imu,
        world_position_m=tuple(float(v) for v in position)
    )
