
from dataclasses import dataclass
from typing import List, Tuple


@dataclass
class IMUData:
    yaw_deg: float
    pitch_deg: float
    roll_deg: float


@dataclass
class ScanData:
    timestamp_ms: int
    turret_angle_deg: float
    distances_mm: List[float]
    target_status: List[int]
    imu: IMUData
    world_position_m: Tuple[float, float, float]


@dataclass
class Point3D:
    x: float
    y: float
    z: float
