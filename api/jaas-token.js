const crypto = require("crypto");

const SUPABASE_URL = "https://udidaucrhtyjqvjkjhxn.supabase.co";
const SUPABASE_KEY = "sb_publishable_IKL78b0PnoM1yZ5zYWwPdQ_m_AlKGg3";

function b64url(value) {
  return Buffer.from(value).toString("base64").replace(/=/g, "").replace(/\\+/g, "-").replace(/\\//g, "_");
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const configured = Boolean(process.env.JAAS_APP_ID && process.env.JAAS_KEY_ID && process.env.JAAS_PRIVATE_KEY);
    return res.status(200).json({ configured, provider: "JaaS" });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const authorization = req.headers.authorization || "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!accessToken) return res.status(401).json({ error: "Sign in to Smartschool first." });

  const appId = process.env.JAAS_APP_ID;
  const configuredKeyId = process.env.JAAS_KEY_ID;
  const privateKey = (process.env.JAAS_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  if (!appId || !configuredKeyId || !privateKey) {
    return res.status(503).json({ error: "Secure exam video is not configured yet. Add JAAS_APP_ID, JAAS_KEY_ID and JAAS_PRIVATE_KEY to the Smartschool Vercel project." });
  }

  try {
    const userResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + accessToken }
    });
    if (!userResponse.ok) return res.status(401).json({ error: "Your Smartschool session has expired. Sign in again." });
    const user = await userResponse.json();

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const attemptId = String(body.attemptId || "");
    const moderator = body.moderator === true;
    if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return res.status(400).json({ error: "A valid examination attempt is required." });

    const accessResponse = await fetch(SUPABASE_URL + "/rest/v1/rpc/get_exam_proctor_access", {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: "Bearer " + accessToken,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_attempt: attemptId, p_moderator: moderator })
    });
    const accessData = await accessResponse.json().catch(() => null);
    if (!accessResponse.ok || !Array.isArray(accessData) || !accessData[0]) {
      return res.status(403).json({ error: accessData?.message || accessData?.details || "You are not authorised to join this examination room." });
    }
    const access = accessData[0];
    const now = Math.floor(Date.now() / 1000);
    const keyId = configuredKeyId.startsWith(appId + "/") ? configuredKeyId : appId + "/" + configuredKeyId;
    const header = { alg: "RS256", typ: "JWT", kid: keyId };
    const payload = {
      aud: "jitsi",
      iss: "chat",
      sub: appId,
      room: access.room_name,
      nbf: now - 10,
      exp: now + 300,
      context: {
        user: {
          id: access.participant_id || user.id,
          name: access.participant_name || user.email || "Smartschool user",
          email: user.email || "",
          moderator: moderator ? "true" : "false"
        },
        features: { recording: false, livestreaming: false, transcription: false, "outbound-call": false }
      }
    };
    const signingInput = b64url(JSON.stringify(header)) + "." + b64url(JSON.stringify(payload));
    const signature = crypto.sign("RSA-SHA256", Buffer.from(signingInput), privateKey);
    const token = signingInput + "." + b64url(signature);
    return res.status(200).json({
      token,
      appId,
      roomName: appId + "/" + access.room_name,
      displayName: access.participant_name,
      moderator
    });
  } catch (error) {
    console.error("JaaS token creation failed:", error);
    return res.status(500).json({ error: "Could not prepare the secure exam room." });
  }
};
