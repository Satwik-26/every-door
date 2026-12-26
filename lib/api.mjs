// The desk's web API, used by the local server and by Vercel. Takes one request, returns [status, body, headers].
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" };

export async function api(desk, { method, path, headers, visitor, chunks }) {
  const staff = path.startsWith("/api/staff/"), cors = staff ? {} : CORS;
  if (method === "OPTIONS") return [204, "", cors];
  // Staff calls need this header, which another site's page can't send without CORS.
  if (staff && headers["x-desk"] !== "staff") return [403, "{}", {}];
  let raw = ""; for await (const c of chunks) { raw += c; if (raw.length > 8000) return [413, "{}", cors]; }
  let body; try { body = JSON.parse(raw || "{}") || {}; } catch { return [400, '{"error":"Bad request."}', cors]; }
  const route = {
    "POST /api/ask": () => desk.ask(body, visitor), "POST /api/answer": () => desk.answer(String(body.receipt || "")),
    "POST /api/staff/requests": () => desk.requests(String(body.room || "")), "POST /api/staff/decide": () => desk.decide(body),
  }[`${method} ${path}`];
  if (!route) return [404, "{}", cors];
  try { const [status, out] = await route(); return [status, JSON.stringify(out), cors]; }
  catch (e) { console.error(e.message); return [503, '{"error":"This desk can\'t take requests right now. Please call them."}', cors]; }
}
