
import numpy as np

from ..config import MAX_POINTS


class PointCloud:

    def __init__(self):
        self.points = np.empty((0, 3), dtype=np.float32)

    def add_points(self, new_points):

        if not new_points:
            return

        array = np.array(
            [[p["x"], p["y"], p["z"]] for p in new_points],
            dtype=np.float32
        )

        self.points = np.vstack((self.points, array))

        if len(self.points) > MAX_POINTS:
            self.points = self.points[-MAX_POINTS:]

    def get_points(self):
        return self.points

    def count(self):
        return len(self.points)

    def clear(self):
        self.points = np.empty((0, 3), dtype=np.float32)
