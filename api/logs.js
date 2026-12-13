// Protected Vercel Serverless Function: retrieves visitor logs.
// Required environment variables:
// SUPABASE_URL
// SUPABASE_SERVICE_ROLE_KEY
// VISITOR_LOG_ADMIN_TOKEN

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const expectedToken = process.env.VISITOR_LOG_ADMIN_TOKEN;
  if (!expectedToken) {
    return res.status(500).json({ error: "Admin access is not configured" });
  }

  const auth = req.headers.authorization || "";
  const suppliedToken = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!suppliedToken || suppliedToken.length !== expectedToken.length ||
      !require("crypto").timingSafeEqual(Buffer.from(suppliedToken), Buffer.from(expectedToken))) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Server is not configured" });
  }

  const parsedLimit = Number.parseInt(req.query.limit || "50", 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 50;

  try {
    const url = new URL(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/visitor_logs`);
    url.searchParams.set("select", "id,ip_address,user_agent,created_at");
    url.searchParams.set("order", "created_at.desc");
    url.searchParams.set("limit", String(limit));

    const response = await fetch(url, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`
      }
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("Supabase query failed:", response.status, detail);
      return res.status(502).json({ error: "Could not retrieve visitor logs" });
    }

    const logs = await response.json();
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).json({ count: logs.length, logs });
  } catch (error) {
    console.error("Visitor log retrieval error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};
