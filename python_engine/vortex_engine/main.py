
import json
import logging
import socket
import signal

from .config import HOST, PORT
from .processing.sensor_parser import parse_scan
from .processing.filter import filter_scan
from .mapping.projection import project_scan
from .mapping.transformations import transform_points
from .mapping.point_cloud import PointCloud
from .visualization.live_viewer import LiveViewer
from .export.map_export import export_point_cloud


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s"
)

logger = logging.getLogger("VORTEX")

running = True

cloud = PointCloud()
viewer = None


def shutdown_handler(signum, frame):
    global running
    running = False


signal.signal(signal.SIGINT, shutdown_handler)
signal.signal(signal.SIGTERM, shutdown_handler)


def process_packet(packet):

    if packet.get("type") != "scan":
        return

    scan = parse_scan(packet)

    valid_scan = filter_scan(scan)

    if not valid_scan:
        logger.warning("No valid LiDAR readings.")
        return

    sensor_points = project_scan(valid_scan)

    world_points = transform_points(sensor_points, scan)

    cloud.add_points(world_points)

    if viewer is not None:
        viewer.update(world_points, packet)

    logger.info(
        "Scan processed | Valid: %d | Total map points: %d",
        len(valid_scan),
        cloud.count()
    )


def receive_packets(connection):

    buffer = ""

    while running:

        data = connection.recv(4096)

        if not data:
            break

        buffer += data.decode("utf-8")

        while "\n" in buffer:

            line, buffer = buffer.split("\n", 1)

            if not line.strip():
                continue

            try:
                packet = json.loads(line)
                process_packet(packet)

            except (json.JSONDecodeError, ValueError, KeyError) as error:
                logger.error("Invalid packet: %s", error)

            except Exception:
                logger.exception("Processing failed.")


def main():

    global viewer

    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)

    try:
        server.bind((HOST, PORT))
        server.listen(1)
        server.settimeout(1.0)

        viewer = LiveViewer()

        logger.info("VORTEX Engine started.")
        logger.info("Listening on %s:%s", HOST, PORT)

        while running:

            try:
                connection, address = server.accept()

                logger.info("ESP32 connected: %s", address)

                with connection:
                    receive_packets(connection)

                logger.info("Connection closed.")

            except socket.timeout:
                continue

    except KeyboardInterrupt:
        logger.info("Stopping engine...")

    finally:

        server.close()

        if cloud.count() > 0:
            export_point_cloud(
                cloud.get_points(),
                "data/processed/vortex_map.ply"
            )

        if viewer is not None:
            viewer.close()

        logger.info("VORTEX Engine stopped.")


if __name__ == "__main__":
    main()
