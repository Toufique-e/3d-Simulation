
import math
import numpy as np

from ..config import (
    SENSOR_CANT_DEG,
    SENSOR_HEAD_RADIUS_M,
    LEVER_ARM_M
)


def rotation_matrix(yaw_deg, pitch_deg, roll_deg):

    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    roll = math.radians(roll_deg)

    rz = np.array([
        [math.cos(yaw), -math.sin(yaw), 0],
        [math.sin(yaw), math.cos(yaw), 0],
        [0, 0, 1]
    ])

    ry = np.array([
        [math.cos(pitch), 0, math.sin(pitch)],
        [0, 1, 0],
        [-math.sin(pitch), 0, math.cos(pitch)]
    ])

    rx = np.array([
        [1, 0, 0],
        [0, math.cos(roll), -math.sin(roll)],
        [0, math.sin(roll), math.cos(roll)]
    ])

    return rz @ ry @ rx


def transform_points(sensor_points, scan):

    alpha = math.radians(scan.turret_angle_deg)
    gamma = math.radians(SENSOR_CANT_DEG)

    er = np.array([
        0,
        math.sin(alpha),
        math.cos(alpha)
    ])

    et = np.array([
        0,
        math.cos(alpha),
        -math.sin(alpha)
    ])

    ex = np.array([1, 0, 0])

    b = math.sin(gamma) * ex + math.cos(gamma) * er
    h = math.cos(gamma) * ex - math.sin(gamma) * er
    v = et

    p_shaft = np.array(LEVER_ARM_M)

    rotation = rotation_matrix(
        scan.imu.yaw_deg,
        scan.imu.pitch_deg,
        scan.imu.roll_deg
    )

    world_position = np.array(scan.world_position_m)

    transformed = []

    for point in sensor_points:

        p_body = (
            p_shaft
            + SENSOR_HEAD_RADIUS_M * er
            + point["z"] * b
            + point["x"] * h
            + point["y"] * v
        )

        p_world = world_position + rotation @ p_body

        transformed.append({
            "x": float(p_world[0]),
            "y": float(p_world[1]),
            "z": float(p_world[2])
        })

    return transformed
