const { sign } = require("node:crypto");

const SUPABASE_URL = "https://udidaucrhtyjqvjkjhxn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_IKL78b0PnoM1yZ5zYWwPdQ_m_AlKGg3";

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json(body);
}

function createJaasJwt({ appId, keyId, privateKey, room, userId, name, moderator }) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT", kid: keyId };
  const payload = {
    aud: "jitsi",
    iss: "chat",
    sub: appId,
    room,
    nbf: now - 10,
    exp: now + 300,
    context: {
      user: {
        id: userId,
        name: name || "Smartschool participant",
        moderator: moderator ? "true" : "false"
      },
      features: {
        recording: false,
        livestreaming: false,
        transcription: false,
        "outbound-call": false,
        "sip-outbound-call": false
      },
      room: { regex: false }
    }
  };
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const signingInput = encode(header) + "." + encode(payload);
  const signature = sign("RSA-SHA256", Buffer.from(signingInput), privateKey).toString("base64url");
  return signingInput + "." + signature;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  const auth = req.headers.authorization || "";
  const accessToken = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!accessToken) return send(res, 401, { error: "Sign in to Smartschool first." });

  const appId = process.env.JAAS_APP_ID;
  const keyId = process.env.JAAS_KEY_ID;
  const rawPrivateKey = process.env.JAAS_PRIVATE_KEY;
  if (!appId || !keyId || !rawPrivateKey) {
    return send(res, 503, { error: "Secure exam video is not configured on the server." });
  }

  try {
    const authResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + accessToken }
    });
    if (!authResponse.ok) return send(res, 401, { error: "Your Smartschool session is invalid or expired." });
    const authUser = await authResponse.json();

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const assessmentId = typeof body.assessmentId === "string" ? body.assessmentId : "";
    const attemptId = typeof body.attemptId === "string" ? body.attemptId : null;
    if (!assessmentId) return send(res, 400, { error: "An examination ID is required." });

    const accessResponse = await fetch(SUPABASE_URL + "/rest/v1/rpc/get_exam_proctor_access", {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + accessToken,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_assessment: assessmentId, p_attempt: attemptId })
    });
    const accessText = await accessResponse.text();
    if (!accessResponse.ok) {
      return send(res, 403, { error: "You are not authorized to enter this examination supervision room." });
    }
    const access = JSON.parse(accessText);
    if (!access || typeof access.room_name !== "string" || !access.room_name) {
      return send(res, 403, { error: "No authorized examination room was found." });
    }

    const privateKey = rawPrivateKey.replace(/\\n/g, "\n").trim();
    const jwt = createJaasJwt({
      appId,
      keyId,
      privateKey,
      room: access.room_name,
      userId: authUser.id,
      name: access.display_name,
      moderator: access.moderator === true
    });
    return send(res, 200, {
      jwt,
      roomName: access.room_name,
      moderator: access.moderator === true,
      expiresIn: 300
    });
  } catch (error) {
    console.error("JaaS token issue failed:", error?.message || error);
    return send(res, 500, { error: "Could not create a secure examination session." });
  }
};
