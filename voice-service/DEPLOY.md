# Deploy the voice service to a Contabo VPS

The voice service is a single Node process that holds long-lived WebSocket
connections (browser ↔ voice-service ↔ Deepgram + ElevenLabs). Vercel can't
host it — we run it on a small Linux VPS behind Caddy.

These instructions assume Ubuntu 24.04 LTS on Contabo (or any equivalent
VPS), a DNS A record `voice.intellarch.dev` pointing at the VPS IP, and a
checkout of this repo somewhere on disk.

---

## 1. SSH in

```bash
ssh root@your-vps-ip
# create a non-root user if you haven't already
adduser deploy
usermod -aG sudo deploy
```

Re-SSH as `deploy` for everything below.

## 2. Install Docker + Docker Compose plugin

```bash
sudo apt update
sudo apt install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | \
  sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
exec sg docker newgrp  # apply group without re-login
```

Verify: `docker compose version` should print `Docker Compose version v2.x`.

## 3. Install Caddy

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | \
  sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | \
  sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
sudo systemctl enable --now caddy
```

Caddy auto-handles HTTPS via Let's Encrypt and natively proxies WebSocket
upgrades — there's no extra config to enable them.

## 4. Clone repo + drop into `voice-service`

```bash
cd /opt
sudo mkdir voiceflow && sudo chown $USER:$USER voiceflow
cd voiceflow
git clone https://github.com/your-org/voiceflow.git .
cd voice-service
```

## 5. Create `.env`

```bash
cp .env.example .env
$EDITOR .env
```

Required values:

- `NEXT_API_URL` — public URL of the Next.js app (`https://voiceflow.intellarch.dev`).
- `VOICE_SERVICE_API_KEY` — long random string, **must match** the value set in the Next.js app's `.env`. Generate one: `openssl rand -base64 48`.
- `DEEPGRAM_API_KEY`, `ELEVENLABS_API_KEY`, `OPENROUTER_API_KEY` — vendor keys.

## 6. Build + start

```bash
docker compose up -d --build
docker compose logs -f voice-service
```

You should see `voice-service ready on 0.0.0.0:8080 (realtime: true)`.

## 7. Wire Caddy

Append the contents of `Caddyfile.example` to `/etc/caddy/Caddyfile`,
edited to your domain:

```bash
sudo $EDITOR /etc/caddy/Caddyfile
# paste the voice.intellarch.dev block, swap in your domain
sudo systemctl reload caddy
sudo journalctl -u caddy --since "2 min ago"   # check for cert issuance
```

## 8. Smoke test

```bash
curl https://voice.intellarch.dev/health
# → {"status":"ok","realtimeReady":true, ...}
```

Quick WebSocket check (requires `npx wscat`):

```bash
npx wscat -c "wss://voice.intellarch.dev/browser?agentSlug=YOUR_AGENT_SLUG"
# → { "type": "call_id", "callId": "..." }
# → { "type": "status", "state": "speaking" }
# → { "type": "transcript", "role": "assistant", "content": "Hi! ..." }
```

## 9. Wire the Next.js app

In your Vercel project (or the Next.js `.env`):

```dotenv
NEXT_PUBLIC_VOICE_SERVICE_WS_URL=wss://voice.intellarch.dev
VOICE_SERVICE_API_KEY=<same value as voice service .env>
```

Redeploy. `/talk/<slug>` should now connect to the voice service and stream
audio end-to-end.

---

## Updating

```bash
cd /opt/voiceflow
git pull
cd voice-service
docker compose up -d --build
```

## Logs & ops

```bash
docker compose logs -f voice-service       # tail
docker compose restart voice-service       # restart
docker compose ps                          # status
sudo journalctl -u caddy -f                # caddy logs
```

## Backups / disaster recovery

The voice service is stateless — all state (calls, transcripts, captures)
lives in MongoDB Atlas, written via the Next.js API. If the VPS dies, spin
up a new one, rerun this guide, and you're back online. No data loss.
