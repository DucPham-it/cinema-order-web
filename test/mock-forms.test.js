import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import request from "supertest";
import { createAccountFormFixtures } from "../scripts/mock-account-forms.mjs";

test("optional account form fixture supports create Staff, login and password reset without leaking password", async () => {
  const handler = createAccountFormFixtures();
  const app = createServer((req, res) => {
    handler(req, res, req.url.replace(/^\/api\/v1/, "")).then(handled => { if (!handled) res.writeHead(404).end(); }).catch(() => res.writeHead(500).end());
  });
  const admin = request.agent(app);
  for (const email of ["locked@example.test", "unverified@example.test"]) {
    const result = await admin.post("/api/v1/auth/login").send({ email, password: "demo-pass-123" }).expect(403);
    assert.equal(result.body.error.code, "ACCOUNT_NOT_ACTIVE");
    assert.equal(result.headers["set-cookie"], undefined);
  }
  await admin.post("/api/v1/auth/login").send({ email: "customer@example.test", password: "demo-pass-123" }).expect(200);
  await admin.post("/api/v1/auth/login").send({ email: "admin@example.test", password: "demo-pass-123" }).expect(200);
  const created = await admin.post("/api/v1/admin/users").send({ email: "new@example.test", fullName: "Mock staff", role: "staff", cinemaId: "00000000-0000-4000-8000-000000000003", password: "demo-staff-123" }).expect(201);
  assert.equal(created.body.data.role, "staff");
  assert.equal(created.body.data.emailVerified, false);
  assert.ok(!JSON.stringify(created.body).includes("demo-staff-123"));
  const staff = request.agent(app);
  await staff.post("/api/v1/auth/login").send({ email: "new@example.test", password: "demo-staff-123" }).expect(200);
  await staff.post("/api/v1/auth/refresh").send({}).expect(200);
  await staff.put("/api/v1/me/password").send({ currentPassword: "wrong", newPassword: "demo-new-123" }).expect(401);
  await admin.put(`/api/v1/admin/users/${created.body.data.id}/password`).send({ newPassword: "demo-new-123" }).expect(200);
  await admin.get("/api/v1/me").expect(200);
  await staff.post("/api/v1/auth/refresh").send({}).expect(401);
  await staff.post("/api/v1/auth/login").send({ email: "new@example.test", password: "demo-new-123" }).expect(200);
  await staff.put("/api/v1/me/password").send({ currentPassword: "demo-new-123", newPassword: "demo-next-123" }).expect(200);
  await staff.post("/api/v1/auth/refresh").send({}).expect(401);
});
