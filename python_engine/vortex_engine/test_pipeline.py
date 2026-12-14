
from .models import IMUData, ScanData
from .processing.filter import filter_scan
from .mapping.projection import project_scan
from .mapping.transformations import transform_points
from .mapping.point_cloud import PointCloud
from .export.map_export import export_point_cloud


def main():

    distances = [2000] * 64
    statuses = [5] * 64

    scan = ScanData(
        timestamp_ms=1000,
        turret_angle_deg=0.0,
        distances_mm=distances,
        target_status=statuses,
        imu=IMUData(
            yaw_deg=0.0,
            pitch_deg=0.0,
            roll_deg=0.0
        ),
        world_position_m=(0.0, 0.0, 0.0)
    )

    valid_scan = filter_scan(scan)

    sensor_points = project_scan(valid_scan)

    world_points = transform_points(sensor_points, scan)

    cloud = PointCloud()
    cloud.add_points(world_points)

    print("\nVORTEX TEST SUCCESS!")
    print("Valid readings:", len(valid_scan))
    print("Generated points:", cloud.count())
    print("First point:", cloud.get_points()[0])

    export_point_cloud(
        cloud.get_points(),
        "data/processed/test_map.ply"
    )


if __name__ == "__main__":
    main()
