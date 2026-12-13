// Vercel Serverless Function: records a visitor's public IP.
// Required environment variables:
// SUPABASE_URL
// SUPABASE_SERVICE_ROLE_KEY
// SITE_URL (e.g. https://your-portfolio.vercel.app)

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Optional same-site Origin check. Configure SITE_URL in Vercel.
  const allowedOrigin = process.env.SITE_URL;
  const origin = req.headers.origin;
  if (allowedOrigin && origin && new URL(origin).origin !== new URL(allowedOrigin).origin) {
    return res.status(403).json({ error: "Origin not allowed" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Server is not configured" });
  }

  // Vercel supplies x-forwarded-for. Never accept an IP sent in the request body.
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded || "")
    .split(",")[0].trim();

  if (!ip || ip.length > 64) {
    return res.status(400).json({ error: "Could not determine visitor IP" });
  }

  const userAgent = String(req.headers["user-agent"] || "").slice(0, 500);

  try {
    const response = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/visitor_logs`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({ ip_address: ip, user_agent: userAgent })
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("Supabase insert failed:", response.status, detail);
      return res.status(502).json({ error: "Could not save visitor log" });
    }

    return res.status(201).json({ ok: true });
  } catch (error) {
    console.error("Visitor logging error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};
