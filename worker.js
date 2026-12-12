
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

async function ensureCategory(db) {
  const columns = await db.prepare("PRAGMA table_info(videos)").all();
  const exists = (columns.results || []).some(c => c.name === "category");

  if (!exists) {
    await db.prepare(
      "ALTER TABLE videos ADD COLUMN category TEXT NOT NULL DEFAULT 'Filme'"
    ).run();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const validPath = url.pathname === "/videos" ||
                      url.pathname === "/api/videos";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (!validPath) return reply({ error: "Not found" }, 404);

    try {
      await ensureCategory(env.DB);

      if (request.method === "GET") {
        const result = await env.DB.prepare(
          "SELECT id, title, url, category, created_at FROM videos ORDER BY id DESC"
        ).all();

        return reply(url.pathname === "/api/videos"
          ? { videos: result.results || [] }
          : result.results || []);
      }

      if (request.method === "POST") {
        if (!env.ADMIN_CODE ||
            request.headers.get("X-Admin-Code") !== env.ADMIN_CODE) {
          return reply({ error: "Cod administrator incorect" }, 401);
        }

        const body = await request.json();
        const title = String(body.title || "").trim();
        const videoUrl = String(body.url || "").trim();
        const category = String(body.category || "Filme").trim();

        if (!title || !/^https:\/\//i.test(videoUrl)) {
          return reply({ error: "Titlu sau link invalid" }, 400);
        }

        const result = await env.DB.prepare(
          "INSERT INTO videos (title, url, category) VALUES (?, ?, ?)"
        ).bind(title, videoUrl, category).run();

        return reply({ success: true, id: result.meta.last_row_id });
      }

      if (request.method === "DELETE") {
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

      return reply({ error: "Metodă neacceptată" }, 405);
    } catch (error) {
      return reply({ error: "Eroare server" }, 500);
    }
  }
};
