// Optional, in-memory UI fixture server. NOT Auth/Users business implementation.
// No JWT verification, DB, email, bcrypt, or evidence of real authorization.
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

export function createAccountFormFixtures() {
  const spec = JSON.parse(readFileSync(new URL("../contracts/openapi.core.json", import.meta.url), "utf8"));
  const hash = value => createHash("sha256").update(value).digest("hex");
  const users = new Map();
  const sessions = new Map();
  const cinemaId = "00000000-0000-4000-8000-000000000003";
  const customer = spec.paths["/auth/login"].post.responses[200].content["application/json"].example.data.user;
  for (const role of ["customer", "staff", "manager", "admin"]) {
    const dto = { ...customer, id: randomUUID(), email: `${role}@example.test`, fullName: `Mock ${role}`, role, cinemaId: role === "customer" ? null : cinemaId };
    users.set(dto.email, { dto, digest: hash("demo-pass-123") });
  }
  const staff = users.get("staff@example.test");
  users.set("unverified@example.test", { dto: { ...customer, id: randomUUID(), email: "unverified@example.test", role: "customer", emailVerified: false }, digest: staff.digest });
  users.set("locked@example.test", { dto: { ...staff.dto, id: randomUUID(), email: "locked@example.test", disabled: true }, digest: staff.digest });
  function send(res, status, data) {
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ success: true, statusCode: status, message: "Mock fixture", data }));
  }
  function fail(res, status, code) {
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ success: false, statusCode: status, message: "Mock fixture error", error: { code, details: [] }, requestId: "mock-n5" }));
  }
  const supported = new Set(["POST /auth/login", "POST /auth/logout", "POST /auth/refresh", "GET /me", "PUT /me", "POST /admin/users", "PUT /me/password"]);
  return async (req, res, path) => {
    const resetId = /^\/admin\/users\/([^/]+)\/password$/.exec(path)?.[1];
    if (!supported.has(`${req.method} ${path}`) && !(req.method === "PUT" && resetId)) return false;
    let body = {};
    if (!["GET", "HEAD"].includes(req.method)) {
      let content = "";
      for await (const chunk of req) {
        content += chunk;
        if (content.length > 100000) { fail(res, 413, "BODY_TOO_LARGE"); return true; }
      }
      try { body = content ? JSON.parse(content) : {}; } catch { fail(res, 400, "INVALID_JSON"); return true; }
    }
    const sessionId = /(?:^|;\s*)mock_session=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
    const session = sessions.get(sessionId);
    const actor = session && users.get(session);
    if (path === "/auth/login") {
      const user = users.get(body.email);
      if (!user || typeof body.password !== "string" || user.digest !== hash(body.password)) { fail(res, 401, "INVALID_CREDENTIALS"); return true; }
      if (user.dto.disabled || (user.dto.role === "customer" && !user.dto.emailVerified)) {
        fail(res, 403, "ACCOUNT_NOT_ACTIVE"); return true;
      }
      const id = randomUUID(); sessions.set(id, user.dto.email);
      res.setHeader("Set-Cookie", `mock_session=${id}; Path=/api/v1; HttpOnly; SameSite=Lax`);
      send(res, 200, { accessToken: "mock_access_token", expiresIn: 900, user: user.dto });
    } else if (path === "/auth/logout") {
      sessions.delete(sessionId);
      res.setHeader("Set-Cookie", "mock_session=; Path=/api/v1; Max-Age=0; HttpOnly; SameSite=Lax");
      send(res, 200, { loggedOut: true });
    } else if (!actor) fail(res, 401, "UNAUTHENTICATED");
    else if (path === "/auth/refresh") send(res, 200, { accessToken: "mock_access_token", expiresIn: 900 });
    else if (path === "/me" && req.method === "GET") send(res, 200, actor.dto);
    else if (path === "/me" && req.method === "PUT") {
      actor.dto.fullName = body.fullName; actor.dto.phone = body.phone; send(res, 200, actor.dto);
    } else if (path === "/admin/users") {
      if (actor.dto.role !== "admin") fail(res, 403, "FORBIDDEN");
      else if (users.has(body.email)) fail(res, 409, "CONFLICT");
      else if (!["staff", "manager"].includes(body.role) || typeof body.password !== "string" || body.password.length < 8 || Buffer.byteLength(body.password) > 72) fail(res, 422, "VALIDATION_ERROR");
      else {
        const dto = { ...customer, id: randomUUID(), fullName: body.fullName, email: body.email, phone: null, role: body.role, cinemaId: body.cinemaId, emailVerified: false, disabled: false };
        users.set(dto.email, { dto, digest: hash(body.password) }); send(res, 201, dto);
      }
    } else {
      const target = resetId ? [...users.values()].find(user => user.dto.id === resetId) : actor;
      if (resetId && (actor.dto.role !== "admin" || (target && !["staff", "manager"].includes(target.dto.role)))) fail(res, 403, "FORBIDDEN");
      else if (!target) fail(res, 404, "NOT_FOUND");
      else if (!resetId && (typeof body.currentPassword !== "string" || actor.digest !== hash(body.currentPassword))) fail(res, 401, "INVALID_CREDENTIALS");
      else if (typeof body.newPassword !== "string" || body.newPassword.length < 8 || Buffer.byteLength(body.newPassword) > 72) fail(res, 422, "VALIDATION_ERROR");
      else {
        target.digest = hash(body.newPassword);
        for (const [id, email] of sessions) if (email === target.dto.email) sessions.delete(id);
        if (!resetId) res.setHeader("Set-Cookie", "mock_session=; Path=/api/v1; Max-Age=0; HttpOnly; SameSite=Lax");
        send(res, 200, { updated: true });
      }
    }
    return true;
  };
}
