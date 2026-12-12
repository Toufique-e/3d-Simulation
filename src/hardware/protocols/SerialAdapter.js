
export default class UniversalSerialAdapter {
  constructor(options = {}) {
    this.baudRate = options.baudRate || 115200;

    this.port = null;
    this.reader = null;
    this.writer = null;

    this.readTask = null;
    this.running = false;
    this.buffer = "";

    this.callbacks = {};
    this.encoder = new TextEncoder();
  }

  // Browser compatibility
  static isSupported() {
    return "serial" in navigator;
  }

  // Connect to USB serial device
  async connect(callbacks = {}) {
    if (!UniversalSerialAdapter.isSupported()) {
      throw new Error("Web Serial is not supported. Use Chrome or Edge.");
    }

    this.callbacks = callbacks;

    try {
      this.callbacks.onStatus?.("Waiting for device selection...");

      this.port = await navigator.serial.requestPort();

      await this.port.open({
        baudRate: this.baudRate,
      });

      this.writer = this.port.writable.getWriter();
      this.reader = this.port.readable.getReader();

      this.running = true;

      this.callbacks.onConnect?.();
      this.callbacks.onStatus?.("USB Serial connected");

      this.readTask = this.readLoop();

      return true;
    } catch (error) {
      this.callbacks.onError?.(error);
      throw error;
    }
  }

  // Read incoming serial data
  async readLoop() {
    try {
      while (this.running && this.reader) {
        const { value, done } = await this.reader.read();

        if (done) break;

        if (!value) continue;

        this.buffer += new TextDecoder().decode(value);

        let newlineIndex;

        while ((newlineIndex = this.buffer.indexOf("\n")) !== -1) {
          const line = this.buffer.slice(0, newlineIndex).trim();

          this.buffer = this.buffer.slice(newlineIndex + 1);

          if (line) {
            this.processLine(line);
          }
        }

        // Prevent an unlimited incomplete buffer
        if (this.buffer.length > 8192) {
          this.buffer = "";
          this.callbacks.onError?.(
            new Error("Serial message buffer exceeded limit")
          );
        }
      }
    } catch (error) {
      if (this.running) {
        this.callbacks.onError?.(error);
      }
    }
  }

  // Parse JSON or retain raw message
  processLine(line) {
    let data;

    try {
      data = JSON.parse(line);
    } catch {
      data = {
        protocol: "RAW",
        raw: line,
      };
    }

    this.callbacks.onData?.(data);
  }

  // Send plain text command
  async sendRaw(command) {
    if (!this.writer) {
      throw new Error("Device is not connected");
    }

    await this.writer.write(
      this.encoder.encode(`${command}\n`)
    );
  }

  // Send JSON command
  async sendJSON(command) {
    await this.sendRaw(JSON.stringify(command));
  }

  // Common protocol commands
  async ping() {
    await this.sendRaw("PING");
  }

  async setAngle(angle) {
    const value = Number(angle);

    if (!Number.isInteger(value) || value < 0 || value > 180) {
      throw new Error("Angle must be an integer between 0 and 180");
    }

    await this.sendRaw(`ANGLE:${value}`);
  }

  async scan() {
    await this.sendRaw("SCAN");
  }

  // Generic future-compatible configuration
  async configure(settings = {}) {
    await this.sendJSON({
      protocol: "3DSPACE",
      version: "1.0",
      command: "CONFIG",
      settings,
    });
  }

  async requestMeasurement() {
    await this.sendJSON({
      protocol: "3DSPACE",
      version: "1.0",
      command: "MEASURE",
    });
  }

  // Disconnect
  async disconnect() {
    this.running = false;

    try {
      if (this.reader) {
        await this.reader.cancel();
      }
    } catch {
      // Reader may already be closed
    }

    try {
      if (this.readTask) {
        await this.readTask;
      }
    } catch {
      // Read task may already be finished
    }

    try {
      this.reader?.releaseLock();
    } catch {}

    try {
      this.writer?.releaseLock();
    } catch {}

    try {
      await this.port?.close();
    } catch {}

    this.reader = null;
    this.writer = null;
    this.port = null;
    this.readTask = null;
    this.buffer = "";

    this.callbacks.onDisconnect?.();
    this.callbacks.onStatus?.("Device disconnected");
  }
}
