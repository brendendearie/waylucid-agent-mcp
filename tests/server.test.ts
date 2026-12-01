import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
/** Vite's default hot-reload port. In middleware mode it is opened on every interface unless hot reload is attached to a server. */
const VITE_HMR_PORT = 24678;

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

function accepts(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.setTimeout(1000, () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

/** Sends a hot-reload WebSocket upgrade by hand and returns the status line. */
function upgrade(port: number, headers: string[]): Promise<string> {
  return new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    let data = "";
    const finish = (line: string) => {
      socket.destroy();
      resolve(line);
    };
    socket.setTimeout(3000, () => finish(data.split("\r\n")[0] || "no response"));
    socket.once("connect", () =>
      socket.write(
        [
          "GET / HTTP/1.1",
          ...headers,
          "Connection: Upgrade",
          "Upgrade: websocket",
          "Sec-WebSocket-Version: 13",
          "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==",
          "Sec-WebSocket-Protocol: vite-hmr",
          "",
          "",
        ].join("\r\n"),
      ),
    );
    socket.on("data", (chunk) => {
      data += chunk.toString("latin1");
      if (data.includes("\r\n")) finish(data.split("\r\n")[0]!);
    });
    socket.once("error", (error) => resolve(error.message));
  });
}

describe("playground process", () => {
  let child: ChildProcess;
  let port: number;
  let hmrPortWasFree: boolean;

  beforeAll(async () => {
    hmrPortWasFree = !(await accepts(VITE_HMR_PORT));
    port = await freePort();
    child = spawn(process.execPath, [fileURLToPath(import.meta.resolve("tsx/cli")), "src/web/server.ts"], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
      stdio: ["ignore", "ignore", "pipe"],
    });
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("playground did not start")), 30_000);
      child.stderr!.setEncoding("utf8").on("data", (chunk: string) => {
        if (chunk.includes("waylucid local playground")) {
          clearTimeout(timer);
          resolve();
        }
      });
      child.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`playground exited with code ${code}`));
      });
    });
  }, 40_000);

  afterAll(() => {
    child?.kill();
  });

  it("serves the interface on the loopback port it was given", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain('<div id="root">');
  });

  it("does not open a second hot-reload socket beside the loopback listener", async ({ skip }) => {
    // Another Vite project already running on this machine would own the port and prove nothing about this one.
    if (!hmrPortWasFree) skip();
    expect(await accepts(VITE_HMR_PORT)).toBe(false);
  });

  it("refuses a hot-reload connection from a browser origin that does not hold the page token", async () => {
    const host = `Host: 127.0.0.1:${port}`;
    expect(await upgrade(port, [host, "Origin: https://attacker.example"])).toContain("400");
    expect(await upgrade(port, [host, `Origin: http://127.0.0.1:${port}`])).toContain("400");
  });

  it("refuses a hot-reload connection addressed to another host name", async () => {
    expect(await upgrade(port, ["Host: attacker.example"])).toContain("400");
  });
});
