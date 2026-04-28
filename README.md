# RAVEN Verify — Setup Guide

Automated contractor identity verification via inbound phone call.
**Stack:** Vapi (voice AI) → Node.js webhook server → Google Sheets + Email

---

## How It Works

1. Contractor calls your Vapi phone number
2. AI agent reads a privacy disclosure, gets consent, asks 7 verification questions
3. When call ends, Vapi fires a webhook to this server
4. Server logs the transcript + assessment to Google Sheets
5. Server emails you a formatted report at dominicchampagne6@gmail.com

---

## Step 1 — Vapi Setup

1. Create an account at [vapi.ai](https://vapi.ai)
2. Go to **Assistants → Create Assistant**
3. Copy the contents of `vapi-agent-config.json` into the assistant config
   - Or use the Vapi dashboard to paste the system prompt manually
4. Under **Phone Numbers**, buy an inbound number (US local ~$2/month)
5. Assign the assistant to that phone number
6. In the assistant's **Server URL** field, enter: `https://YOUR_DOMAIN/webhook/vapi`
7. Set a **Server URL Secret** and copy it — you'll use it as `VAPI_WEBHOOK_SECRET`

**Voice:** The config uses ElevenLabs voice `21m00Tcm4TlvDq8ikWAM` (Rachel — calm, professional).
You can swap this in the Vapi dashboard under Voice settings.

---

## Step 2 — Google Sheets Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (e.g. `raven-verify`)
3. Enable the **Google Sheets API**
4. Go to **IAM & Admin → Service Accounts → Create Service Account**
5. Name it `raven-verify`, grant it no roles (not needed)
6. Click the account → **Keys → Add Key → JSON** → download the file
7. From the JSON file, copy:
   - `client_email` → use as `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key` → use as `GOOGLE_PRIVATE_KEY`
8. Create a new Google Sheet named **"RAVEN Verifications"**
9. Share it with your service account email (Editor access)
10. Copy the Sheet ID from the URL → use as `GOOGLE_SHEET_ID`
    - URL: `https://docs.google.com/spreadsheets/d/THIS_IS_THE_ID/edit`

The server will auto-create the header row on first run.

---

## Step 3 — Email Setup (Gmail)

1. Go to your Google Account → **Security → 2-Step Verification** (enable if not on)
2. Then go to **App Passwords → Generate**
3. Name it `raven-verify`, copy the 16-char password
4. Use these SMTP settings:
   - `SMTP_HOST=smtp.gmail.com`
   - `SMTP_PORT=587`
   - `SMTP_USER=your_email@gmail.com`
   - `SMTP_PASS=your_16_char_app_password`

---

## Step 4 — Environment Variables

```bash
cp .env.example .env
# Fill in all values in .env
```

---

## Step 5 — Run the Server

```bash
npm install
npm start
```

For development with auto-reload:
```bash
npm run dev
```

---

## Step 6 — Deploy (Recommended: Railway)

1. Push this folder to a GitHub repo
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Add all env vars in Railway's Variables tab
4. Railway gives you a public URL — use that as your Vapi Server URL
5. Free tier is fine for low call volume

---

## File Structure

```
raven-verify/
├── server.js           # Main webhook server
├── package.json        # Dependencies
├── .env.example        # Env var template (copy to .env)
├── vapi-agent-config.json  # Vapi assistant config (paste into Vapi dashboard)
└── README.md           # This file
```

---

## Google Sheet Columns

| Column | Description |
|--------|-------------|
| Timestamp | ISO timestamp of call end |
| Call ID | Vapi internal call ID |
| Phone Number | Caller's phone |
| Consent | yes / no / declined |
| Full Name | Stated legal name |
| Business Name | Stated business |
| Trade | HVAC, plumbing, etc. |
| License State(s) | Stated states |
| License Number | Stated license # |
| Service Area | Stated city/region |
| Business Description | Summary of what they said |
| Flags | AI-noted concerns (or NONE) |
| Assessment | PASS / NEEDS REVIEW / FLAG |
| Transcript Link | Link to full transcript |
| Recording Link | Link to call recording |

---

## Troubleshooting

- **Webhook not firing:** Check Vapi dashboard → Logs → Server URL errors
- **Sheets not updating:** Verify service account has Editor access to the sheet
- **Email not sending:** Double-check Gmail App Password (not your regular password)
- **`GOOGLE_PRIVATE_KEY` error:** Make sure `\n` in the key are literal newlines in your .env
