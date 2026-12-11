// Cloudflare Worker — принимает ответы с сайта и пересылает их в Telegram.
// Секреты задаются переменными окружения воркера:
//   TG_TOKEN — токен бота
//   TG_CHAT  — chat_id получателя
//   SITE_KEY — ключ, который присылает сайт
//
// Проверка в браузере: https://<адрес>/?key=КЛЮЧ&text=проверка

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    let text = "";
    let key = "";

    if (request.method === "GET") {
      text = url.searchParams.get("text") || "";
      key = url.searchParams.get("key") || "";
    } else {
      let body = {};
      try {
        body = await request.json();
      } catch (e) {}
      text = String(body.text || "");
      key = String(body.key || url.searchParams.get("key") || "");
    }

    if (!env.SITE_KEY || key !== env.SITE_KEY) {
      return json({ ok: false, error: "forbidden" }, 403);
    }
    if (!text.trim()) return json({ ok: false, error: "empty text" }, 400);

    if (text.length > 3500) text = text.slice(0, 3500) + "…";

    const tg = await fetch(
      `https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: env.TG_CHAT,
          text: text,
          disable_web_page_preview: true,
        }),
      }
    );

    const data = await tg.json().catch(() => ({}));
    return json(
      { ok: tg.ok && data.ok === true, error: data.description || null },
      tg.ok ? 200 : 502
    );
  },
};
