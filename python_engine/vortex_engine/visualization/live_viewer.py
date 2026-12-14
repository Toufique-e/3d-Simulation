
import matplotlib.pyplot as plt


class LiveViewer:

    def __init__(self):

        plt.ion()

        self.fig = plt.figure(figsize=(10, 7))
        self.ax = self.fig.add_subplot(111, projection="3d")

        self.ax.set_title("VORTEX - Live 3D Mapping")
        self.ax.set_xlabel("X (meters)")
        self.ax.set_ylabel("Y (meters)")
        self.ax.set_zlabel("Z (meters)")

        self.scatter = None

        plt.show(block=False)

    def update(self, points, packet=None):

        if not points:
            return

        x = [p["x"] for p in points]
        y = [p["y"] for p in points]
        z = [p["z"] for p in points]

        if self.scatter is not None:
            self.scatter.remove()

        self.scatter = self.ax.scatter(x, y, z, s=8)

        self.ax.set_title(
            f"VORTEX Live Mapping | {len(points)} points"
        )

        plt.draw()
        plt.pause(0.001)

    def close(self):
        plt.close(self.fig)
