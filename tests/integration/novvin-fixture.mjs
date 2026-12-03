import { createServer } from "node:http";
import { randomBytes } from "node:crypto";

// Only loopback. All credentials and identities belong to this test fixture.
const sessions = new Set();
createServer(async (req, res) => {
  function reply(status, body, headers = {}) {
    res.writeHead(status, { "Content-Type": "application/json", ...headers });
    res.end(JSON.stringify(body));
  }
  if (req.method === "GET" && req.url === "/ready")
    return reply(200, { ok: true });
  if (
    req.headers.origin !== "http://127.0.0.1:3947" ||
    req.headers["x-novvin-web-session"] !== "web-v1"
  ) {
    return reply(403, { error: "UNTRUSTED_WEB_SESSION_REQUEST" });
  }
  if (req.method === "POST" && req.url === "/v1/auth/login") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (
      body.client !== "web" ||
      body.email !== "prueba@example.test" ||
      body.password !== "solo-para-pruebas"
    ) {
      return reply(401, { error: "INVALID_CREDENTIALS" });
    }
    if (body.totpCode !== "123456")
      return reply(401, { requiresTwoFactor: true });
    const cookie =
      "novvin-web-session=" + randomBytes(48).toString("base64url");
    sessions.add(cookie);
    return reply(
      200,
      {
        user: { id: "a7598d35-da35-43f1-8d18-75c355fae3ea" },
        accessToken: "token-social-simulado",
      },
      { "Set-Cookie": cookie + "; Path=/v1/auth/web-session; HttpOnly" },
    );
  }
  if (req.method === "DELETE" && req.url === "/v1/auth/web-session") {
    return reply(200, {
      ok: true,
      revoked: sessions.delete(req.headers.cookie),
    });
  }
  return reply(404, {});
}).listen(3948, "127.0.0.1");
