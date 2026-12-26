import { createServer } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { afterEach, expect, test } from "vitest";
import { WebSocket } from "ws";
import { createSeatWebSocket, readSeatWebSocketConfig } from "../src/modules/realtime/seat-websocket.js";

const webOrigin = "http://localhost:5173";
const showtimeId = "a0000000-0000-e000-0000-000000000001"; // Legacy catalog IDs use PostgreSQL UUID syntax.
const otherShowtimeId = randomUUID();
const route = `/ws/seats?showtimeId=${showtimeId}`;
const publicIds = new Set([showtimeId, otherShowtimeId]);
const clients = new Set();
let server;
let realtime;
let base;

async function start(options = {}) {
  const { enabled = true, ...overrides } = options;
  server = createServer((_, res) => res.writeHead(404).end());
  if (enabled) {
    realtime = createSeatWebSocket({ webOrigin, isPublicShowtime: (id) => publicIds.has(id), ...overrides });
    realtime.attach(server);
  }
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `ws://127.0.0.1:${server.address().port}`;
}

function client(path = route, options = { origin: webOrigin }) {
  const socket = new WebSocket(base + path, options);
  clients.add(socket);
  socket.on("error", () => {});
  return socket;
}

function status(socket) {
  return new Promise((resolve, reject) => {
    socket.once("unexpected-response", (_, response) => {
      response.resume();
      resolve(response.statusCode);
      socket.terminate();
    });
    socket.once("error", reject);
  });
}

afterEach(async () => {
  for (const socket of clients) socket.terminate();
  clients.clear();
  realtime?.close();
  realtime = undefined;
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
});

test("defaults to disabled and requires an exact configured frontend origin when enabled", () => {
  expect(readSeatWebSocketConfig({}, undefined)).toEqual({ enabled: false, maxConnections: 500 });
  expect(() => readSeatWebSocketConfig({ SEAT_WS_ENABLED: "true" }, undefined)).toThrow();
  expect(() => readSeatWebSocketConfig({ SEAT_WS_MAX_CONNECTIONS: "0" }, webOrigin)).toThrow();
});

test.each([
  ["/ws/other", { origin: webOrigin }, 404],
  ["/ws/seats", { origin: webOrigin }, 400],
  ["/ws/seats?showtimeId=bad", { origin: webOrigin }, 400],
  [`${route}&showtimeId=${showtimeId}`, { origin: webOrigin }, 400],
  [`${route}&token=fixture`, { origin: webOrigin }, 400],
  [route, { origin: webOrigin + ".invalid" }, 403],
  [route, {}, 403],
  [`/ws/seats?showtimeId=${randomUUID()}`, { origin: webOrigin }, 404],
])("rejects an invalid subscription to %s", async (path, options, code) => {
  await start();
  expect(await status(client(path, options))).toBe(code);
});

test("can run the HTTP server without seat upgrades", async () => {
  await start({ enabled: false });
  expect(await status(client())).toBe(404);
});

test("keeps other upgrade paths available to their own handler", async () => {
  await start();
  server.on("upgrade", (req, socket) => {
    if (req.url === "/other") socket.end("HTTP/1.1 418 Other\r\nContent-Length: 0\r\n\r\n");
  });
  expect(await status(client("/other"))).toBe(418);
});

test("limits pending and open connections and frees the slot after disconnect", async () => {
  let admit;
  const visibility = new Promise((resolve) => { admit = resolve; });
  await start({ maxConnections: 1, isPublicShowtime: () => visibility });
  const first = client();
  const open = once(first, "open");
  expect(await status(client())).toBe(503);
  admit(true);
  await open;
  expect(await status(client())).toBe(503);
  first.close();
  await once(first, "close");
  const replacement = client();
  await once(replacement, "open");
});

test("sends only the public invalidation event to every client in the requested room", async () => {
  await start();
  const first = client();
  const second = client(`/ws/seats?showtimeId=${showtimeId.toUpperCase()}`);
  const other = client(`/ws/seats?showtimeId=${otherShowtimeId}`);
  await Promise.all([first, second, other].map(socket => once(socket, "open")));
  const events = [first, second, other].map(socket => {
    const received = [];
    socket.on("message", (data) => received.push(JSON.parse(data)));
    return received;
  });
  const firstRoom = Promise.all([once(first, "message"), once(second, "message")]);
  await realtime.publishSeatUpdate(showtimeId);
  await firstRoom;
  const otherRoom = once(other, "message");
  await realtime.publishSeatUpdate(otherShowtimeId);
  await otherRoom;
  const update = { type: "seats.updated", showtimeId };
  expect(events).toEqual([[update], [update], [{ ...update, showtimeId: otherShowtimeId }]]);
  first.close();
  await once(first, "close");
  await expect(realtime.publishSeatUpdate(showtimeId)).resolves.toBeUndefined();
});

test("ignores broadcasts when a previously public showtime is no longer visible", async () => {
  let visible = true;
  await start({ isPublicShowtime: () => visible });
  const socket = client();
  await once(socket, "open");
  const events = [];
  socket.on("message", (event) => events.push(JSON.parse(event)));
  visible = false;
  await realtime.publishSeatUpdate(showtimeId);
  visible = true;
  const message = once(socket, "message");
  await realtime.publishSeatUpdate(showtimeId);
  await message;
  expect(events).toEqual([{ type: "seats.updated", showtimeId }]);
});

test.each([[20, 1008], [2048, 1009]])("closes on unsupported or oversized messages (%i bytes)", async (size, code) => {
  await start();
  const socket = client();
  await once(socket, "open");
  socket.send("x".repeat(size));
  expect((await once(socket, "close"))[0]).toBe(code);
  await expect(realtime.publishSeatUpdate(showtimeId)).resolves.toBeUndefined();
});

test("terminates heartbeat timeouts and closes healthy connections on shutdown", async () => {
  await start({ heartbeatMs: 35 });
  const dead = client(route, { origin: webOrigin, autoPong: false });
  const healthy = client();
  await Promise.all([once(dead, "open"), once(healthy, "open")]);
  expect((await once(dead, "close"))[0]).toBe(1006);
  expect(healthy.readyState).toBe(WebSocket.OPEN);
  const closed = once(healthy, "close");
  realtime.close();
  realtime.close();
  await closed;
  expect(await status(client())).toBe(404);
});
