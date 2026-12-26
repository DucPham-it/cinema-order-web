import { WebSocket, WebSocketServer } from "ws";
import { z } from "zod";

const path = "/ws/seats";
const uuid = z.guid();
const maxBufferedBytes = 64 * 1024;
const configSchema = z.object({
  SEAT_WS_ENABLED: z.enum(["true", "false"]).default("false"),
  SEAT_WS_MAX_CONNECTIONS: z.coerce.number().int().min(1).max(5000).default(500),
});

export function readSeatWebSocketConfig(env, webOrigin) {
  const config = configSchema.parse(env);
  const enabled = config.SEAT_WS_ENABLED === "true";
  if (enabled && !webOrigin) throw new Error("SEAT_WS_ENABLED requires WEB_ORIGIN");
  return { enabled, maxConnections: config.SEAT_WS_MAX_CONNECTIONS };
}

export function createSeatWebSocket({
  webOrigin,
  isPublicShowtime,
  maxConnections = 500,
  heartbeatMs = 30_000,
}) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  const rooms = new Map();
  const pending = new Set();
  const awaitingPong = new Set();
  let server;
  let heartbeat;
  let closed = false;

  function reject(socket, status) {
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.destroySoon();
  }

  async function upgrade(req, socket, head) {
    const rawPath = req.url?.split("?", 1)[0];
    if (rawPath !== path && server.listenerCount("upgrade") > 1) return;
    const onError = () => socket.destroy();
    socket.on("error", onError);
    socket.once("close", () => {
      pending.delete(socket);
      socket.off("error", onError);
    });
    if (rawPath !== path) return reject(socket, "404 Not Found");
    if (closed) return reject(socket, "503 Service Unavailable");

    const params = new URLSearchParams(req.url.slice(path.length + 1));
    const showtimeId = params.get("showtimeId");
    if (params.size !== 1 || !uuid.safeParse(showtimeId).success) {
      return reject(socket, "400 Bad Request");
    }
    if (!webOrigin || req.headers.origin !== webOrigin || req.headersDistinct.origin?.length !== 1) {
      return reject(socket, "403 Forbidden");
    }
    if (pending.size + wss.clients.size >= maxConnections) {
      return reject(socket, "503 Service Unavailable");
    }

    const roomId = showtimeId.toLowerCase();
    pending.add(socket);
    // Pause input while the public Catalog check is waiting on the database.
    socket.pause();
    try {
      const publicShowtime = await isPublicShowtime(roomId);
      if (closed || socket.destroyed) return;
      if (!publicShowtime) return reject(socket, "404 Not Found");
      wss.handleUpgrade(req, socket, head, (client) => {
        const room = rooms.get(roomId) ?? new Set();
        room.add(client);
        rooms.set(roomId, room);
        client.on("error", () => client.terminate());
        client.on("pong", () => awaitingPong.delete(client));
        client.on("message", () => client.close(1008, "Client messages are unsupported"));
        client.once("close", () => {
          awaitingPong.delete(client);
          room.delete(client);
          if (!room.size) rooms.delete(roomId);
        });
      });
    } catch {
      if (!closed && !socket.destroyed) reject(socket, "503 Service Unavailable");
    } finally {
      pending.delete(socket);
      if (!socket.destroyed) socket.resume();
    }
  }

  function attach(httpServer) {
    server = httpServer;
    server.on("upgrade", upgrade);
    heartbeat = setInterval(() => {
      for (const client of wss.clients) {
        if (awaitingPong.has(client) || client.bufferedAmount >= maxBufferedBytes) {
          client.terminate();
        } else if (client.readyState === WebSocket.OPEN) {
          awaitingPong.add(client);
          client.ping();
        }
      }
    }, heartbeatMs);
    heartbeat.unref();
  }

  async function publishSeatUpdate(showtimeId) {
    const roomId = showtimeId.toLowerCase();
    if (closed || !rooms.has(roomId)) return;
    if (!await isPublicShowtime(roomId) || closed) return;
    const payload = JSON.stringify({ type: "seats.updated", showtimeId: roomId });
    for (const client of rooms.get(roomId) ?? []) {
      if (client.readyState !== WebSocket.OPEN) continue;
      if (client.bufferedAmount >= maxBufferedBytes) {
        client.terminate();
        continue;
      }
      client.send(payload, (error) => {
        if (error) client.terminate();
      });
    }
  }

  function close() {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
    server?.off("upgrade", upgrade);
    for (const socket of pending) socket.destroy();
    for (const client of wss.clients) client.terminate();
    wss.close();
  }

  return { attach, publishSeatUpdate, close };
}
