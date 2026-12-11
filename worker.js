
const cors = {
  "Access-Control-Allow-Origin": "https://sorin-video.pages.dev",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Admin-Code"
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      if (request.method === "GET" && url.pathname === "/videos") {
        const result = await env.DB.prepare(
          "SELECT id, title, url, created_at FROM videos ORDER BY id DESC"
        ).all();
        return reply(result.results);
      }

      if (request.method === "POST" && url.pathname === "/videos") {
        if (!env.ADMIN_CODE ||
            request.headers.get("X-Admin-Code") !== env.ADMIN_CODE) {
          return reply({ error: "Cod administrator incorect" }, 401);
        }

        const body = await request.json();

        if (!body.title || !body.url ||
            !/^https:\/\//i.test(body.url)) {
          return reply({ error: "Titlu sau link invalid" }, 400);
        }

        const result = await env.DB.prepare(
          "INSERT INTO videos (title, url) VALUES (?, ?)"
        ).bind(body.title.trim(), body.url.trim()).run();

        return reply({ success: true, id: result.meta.last_row_id });
      }

      if (request.method === "DELETE" && url.pathname === "/videos") {
        if (!env.ADMIN_CODE ||
            request.headers.get("X-Admin-Code") !== env.ADMIN_CODE) {
          return reply({ error: "Cod administrator incorect" }, 401);
        }

        const id = Number(url.searchParams.get("id"));
        if (!Number.isInteger(id) || id < 1) {
          return reply({ error: "ID invalid" }, 400);
        }

        await env.DB.prepare(
          "DELETE FROM videos WHERE id = ?"
        ).bind(id).run();

        return reply({ success: true });
      }

      return reply({ error: "Not found" }, 404);
    } catch (error) {
      return reply({ error: "Eroare server" }, 500);
    }
  }
};
