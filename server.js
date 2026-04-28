/**
 * RAVEN Leads — Contractor Verification Webhook Server
 * Receives Vapi call-end events and emails Dom a formatted report
 */

require("dotenv").config();
const express = require("express");
const nodemailer = require("nodemailer");

const app = express();
app.use(express.json());

// ─── Config ───────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.VAPI_WEBHOOK_SECRET;
const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || "dominicchampagne6@gmail.com";
const SMTP_HOST = process.env.SMTP_HOST || "smtp.gmail.com";
const SMTP_PORT = parseInt(process.env.SMTP_PORT || "587");
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;

// ─── Send Email Alert ─────────────────────────────────────────────────────────

async function sendEmailAlert(data) {
  if (!SMTP_USER || !SMTP_PASS) {
    console.warn("[email] SMTP not configured — skipping email alert");
    return;
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  const assessmentEmoji = {
    PASS: "✅",
    "NEEDS REVIEW": "⚠️",
    FLAG: "🚨",
  }[data.overall_assessment] || "📋";

  const subject = `${assessmentEmoji} RAVEN Verification — ${data.overall_assessment} — ${data.full_name || data.caller_phone}`;

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a;">
      <div style="background:#0a0a0f;padding:20px 24px;border-radius:10px 10px 0 0;">
        <span style="color:#ffb627;font-weight:900;font-size:20px;">RAVEN</span>
        <span style="color:#888;font-size:13px;margin-left:12px;">Contractor Verification Report</span>
      </div>
      <div style="border:1px solid #e4e4e7;border-top:none;padding:28px;border-radius:0 0 10px 10px;">
        <div style="display:inline-block;padding:6px 14px;border-radius:99px;font-size:13px;font-weight:700;margin-bottom:20px;background:${
          data.overall_assessment === "PASS" ? "#dcfce7" :
          data.overall_assessment === "FLAG" ? "#fee2e2" : "#fef9c3"
        };color:${
          data.overall_assessment === "PASS" ? "#15803d" :
          data.overall_assessment === "FLAG" ? "#b91c1c" : "#854d0e"
        };">${assessmentEmoji} ${data.overall_assessment}</div>

        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:8px 0;color:#666;width:160px;">Timestamp</td><td style="padding:8px 0;font-weight:500;">${data.timestamp}</td></tr>
          <tr style="background:#f9f9f9;"><td style="padding:8px 6px;color:#666;">Phone</td><td style="padding:8px 6px;font-weight:500;">${data.caller_phone}</td></tr>
          <tr><td style="padding:8px 0;color:#666;">Consent</td><td style="padding:8px 0;font-weight:500;">${data.consent_given}</td></tr>
          <tr style="background:#f9f9f9;"><td style="padding:8px 6px;color:#666;">Full Name</td><td style="padding:8px 6px;font-weight:500;">${data.full_name || "—"}</td></tr>
          <tr><td style="padding:8px 0;color:#666;">Business</td><td style="padding:8px 0;font-weight:500;">${data.business_name || "—"}</td></tr>
          <tr style="background:#f9f9f9;"><td style="padding:8px 6px;color:#666;">Trade</td><td style="padding:8px 6px;font-weight:500;">${data.trade || "—"}</td></tr>
          <tr><td style="padding:8px 0;color:#666;">License State(s)</td><td style="padding:8px 0;font-weight:500;">${data.license_states || "—"}</td></tr>
          <tr style="background:#f9f9f9;"><td style="padding:8px 6px;color:#666;">License Number</td><td style="padding:8px 6px;font-weight:500;">${data.license_number || "—"}</td></tr>
          <tr><td style="padding:8px 0;color:#666;">Service Area</td><td style="padding:8px 0;font-weight:500;">${data.service_area || "—"}</td></tr>
        </table>

        ${data.business_description ? `
          <div style="margin-top:16px;">
            <div style="color:#666;font-size:13px;margin-bottom:6px;">Business Description</div>
            <div style="background:#f4f4f5;border-radius:6px;padding:12px;font-size:14px;">${data.business_description}</div>
          </div>` : ""}

        ${data.flags && data.flags !== "NONE" ? `
          <div style="margin-top:16px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:14px;">
            <div style="color:#c2410c;font-size:13px;font-weight:700;margin-bottom:4px;">⚠️ Flags Noted</div>
            <div style="font-size:14px;color:#7c2d12;">${data.flags}</div>
          </div>` : ""}

        <div style="margin-top:20px;display:flex;gap:12px;flex-wrap:wrap;">
          ${data.transcript_url ? `<a href="${data.transcript_url}" style="background:#0a0a0f;color:#ffb627;padding:8px 16px;border-radius:6px;font-size:13px;font-weight:700;text-decoration:none;">View Transcript</a>` : ""}
          ${data.recording_url ? `<a href="${data.recording_url}" style="background:#f4f4f5;color:#111;padding:8px 16px;border-radius:6px;font-size:13px;font-weight:700;text-decoration:none;">Play Recording</a>` : ""}
        </div>

        <div style="margin-top:24px;font-size:12px;color:#999;border-top:1px solid #e4e4e7;padding-top:16px;">
          Call ID: ${data.call_id} · RAVEN Leads LLC · ravenleads.net
        </div>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"RAVEN Verify" <${SMTP_USER}>`,
    to: NOTIFY_EMAIL,
    subject,
    html,
  });

  console.log(`[email] Alert sent for call ${data.call_id}`);
}

// ─── Verify Vapi Webhook Signature ────────────────────────────────────────────

function verifySignature(req) {
  if (!WEBHOOK_SECRET) return true;
  const sig = req.headers["x-vapi-secret"];
  return sig === WEBHOOK_SECRET;
}

// ─── Webhook Handler ──────────────────────────────────────────────────────────

app.post("/webhook/vapi", async (req, res) => {
  if (!verifySignature(req)) {
    console.warn("[webhook] Invalid signature — rejected");
    return res.status(401).json({ error: "Unauthorized" });
  }

  const event = req.body;
  console.log(`[webhook] Received event: ${event.message?.type}`);

  if (event.message?.type !== "end-of-call-report") {
    return res.json({ received: true, skipped: true });
  }

  const call = event.message.call;
  const analysis = event.message.analysis;
  const artifact = event.message.artifact;

  try {
    const structured = analysis?.structuredData || {};

    const data = {
      timestamp: new Date().toISOString(),
      call_id: call?.id || "unknown",
      caller_phone: call?.customer?.number || structured.caller_phone || "unknown",
      consent_given: structured.consent_given || "unknown",
      full_name: structured.full_name || "",
      business_name: structured.business_name || "",
      trade: structured.trade || "",
      license_states: structured.license_states || "",
      license_number: structured.license_number || "",
      service_area: structured.service_area || "",
      business_description: structured.business_description || "",
      flags: structured.flags || "NONE",
      overall_assessment: structured.overall_assessment || "NEEDS REVIEW",
      transcript_url: artifact?.transcript || "",
      recording_url: artifact?.recordingUrl || "",
    };

    await sendEmailAlert(data);
    res.json({ success: true });
  } catch (err) {
    console.error("[webhook] Processing error:", err);
    res.status(500).json({ error: "Internal error" });
  }
});

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "raven-verify", timestamp: new Date().toISOString() });
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[server] RAVEN Verify listening on port ${PORT}`);
});
