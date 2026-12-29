# AustraliaCash read-only statistics API

This small Node.js service exposes a deliberately limited JSON response for the public website. It binds to loopback only and calls AustraliaCash Core RPC locally. It does not expose arbitrary RPC methods.

## Install on the VPS

Use Node.js 18 or newer. The repository includes a guided installer that downloads the service files and prompts for the existing private RPC credentials without putting them in shell history:

```bash
curl -fsSL https://raw.githubusercontent.com/AustraliaCash/australiacash.github.io/website-redesign/stats-api/install.sh -o /tmp/install-aus-stats-api.sh
sudo bash /tmp/install-aus-stats-api.sh
```

The installer expects the existing VPS service account `oem` and RPC on `127.0.0.1:4466`. It does not alter `aus.conf` or expose Core RPC publicly. For manual installation, use the steps below.

Create a dedicated directory and copy `server.mjs`, `aus-stats-api.service`, and the environment template to the VPS:

```bash
sudo install -d -o oem -g users /opt/aus-stats-api
sudo install -o oem -g users server.mjs /opt/aus-stats-api/server.mjs
sudo install -o root -g root aus-stats-api.env.example /etc/aus-stats-api.env
sudo chmod 600 /etc/aus-stats-api.env
```

Edit `/etc/aus-stats-api.env` and set the actual RPC username/password from the node's existing private configuration. Do not reuse or publish credentials in GitHub. Confirm the Core RPC is bound to localhost and is not exposed publicly.

Install the service unit:

```bash
sudo install -o root -g root aus-stats-api.service /etc/systemd/system/aus-stats-api.service
sudo systemctl daemon-reload
sudo systemctl enable --now aus-stats-api
sudo systemctl status aus-stats-api --no-pager
```

Test locally:

```bash
curl -fsS http://127.0.0.1:8788/api/stats
```

## Nginx

Add this location to the existing HTTPS server block that serves the Electrum WSS endpoint. Do not create a second server block on the same listen address unless the existing vhost layout requires it.

```nginx
location = /api/stats {
    proxy_pass http://127.0.0.1:8788/api/stats;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
```

Then run `sudo nginx -t && sudo systemctl reload nginx` and test:

```bash
curl -fsS https://207.148.87.64/api/stats
```

The HTTPS certificate must include the IP address as a subject alternative name. The service allows the website origin `https://australiacash.github.io`; change `ALLOWED_ORIGIN` if the published origin changes.

## Data meaning

- `connections`: current Core P2P connection count.
- `circulatingSupply`: `gettxoutsetinfo.total_amount`, a cached UTXO-set total estimate. It is not a market cap or exchange supply figure, and may differ from a protocol-specific issued-supply calculation.
- `blocks` and `difficulty`: included for API consumers; the homepage reads tip height and difficulty directly from Electrum.

The UTXO-set query is intentionally cached for ten minutes because it can be expensive on a live node. Never expose the Core RPC port or credentials to browsers.
