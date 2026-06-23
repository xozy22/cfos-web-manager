# cFOS Web Manager

A web-based GUI for managing **cFOS (Container FortiOS)** through its REST API.
Out of the box cFOS can only be driven via CLI and API — this project adds a
graphical interface for day-to-day firewall configuration.

The UI is **schema-driven**: it reads the CMDB schema from cFOS
(`config ... ?action=schema`) and automatically generates lists, forms and input
fields for **every** configuration object — firewall policies, addresses,
services, security profiles, VPN, routing and system settings alike.

> [!IMPORTANT]
> **Disclaimer — not an official Fortinet product.**
> This is an independent, community-built project. It is **not** affiliated with,
> endorsed by, sponsored by, or supported by Fortinet, Inc. "Fortinet", "FortiOS",
> "FortiGate", "cFOS" and all related names, marks and logos are trademarks or
> registered trademarks of Fortinet, Inc., used here for identification purposes
> only. Use this software **at your own risk**.

![Dashboard (dark theme)](docs/screenshot-dashboard.png)
![Firewall policies](docs/screenshot-policies.png)
![Dashboard (light theme)](docs/screenshot-light.png)

---

## Features

- 🔐 **Connect via REST API key** (bearer token) — the key stays **server-side
  only** and is never exposed to the browser.
- 🗂️ **Manage multiple systems** — save any number of cFOS instances as profiles,
  connect with one click and switch between them live from the top-bar switcher.
  Profiles are persisted server-side (`server/data/connections.json`).
- 🧩 **Full coverage** of all CMDB objects across every section, generated
  automatically from the schema (table objects **and** single configurations).
- 🛡️ **Dedicated firewall-policy view** in the familiar dense FortiGate layout
  (source/destination/service, action, NAT, security profiles), plus an
  interface-pair grouping and a client-side **policy lookup** tool.
- ✏️ **Generic editor** with type-aware inputs: dropdowns, multi-selects,
  searchable reference pickers (`datasource`), IP/password fields, nested objects
  and member tables. Includes a type-aware address editor and an IPsec VPN wizard.
- 🔎 **Filter, create, edit, duplicate, delete, bulk actions** and a "where used?"
  reference check before deleting.
- 🌐 **Light & dark theme** and **English / German** UI, both switchable from the
  top bar and remembered across sessions.
- 🧪 **Demo mode** — try everything without a real device (host `demo`).

---

## Quick start (demo, no device needed)

```bash
npm install
npm run dev
```

Open <http://localhost:5173>, then on the login screen choose **"Load demo"** (or
enter `demo` as the host). The app simulates cFOS with sample data — no appliance
required.

---

## Run with Docker

The Express server also serves the built frontend, so the whole app runs in a
**single container** on port `4000`.

### Docker Compose (recommended)

```bash
docker compose up -d --build
```

Then open <http://localhost:4000>. Saved connection profiles are kept in the
named volume `cfos-data` and survive restarts.

### Plain Docker

```bash
docker build -t cfos-web-manager .
docker run -d -p 4000:4000 -v cfos-data:/app/server/data --name cfos-web-manager cfos-web-manager
```

### Optional: preconfigure a connection

Instead of logging in through the UI you can inject a connection via environment
variables (see `server/.env.example`):

| Variable          | Description                                       |
| ----------------- | ------------------------------------------------- |
| `PORT`            | Port the server listens on (default `4000`).      |
| `CFOS_HOST`       | cFOS host / IP for an auto-loaded default session. |
| `CFOS_API_KEY`    | REST API key for that host.                        |
| `CFOS_VERIFY_TLS` | `true` to enforce TLS verification (default `false`). |

In Compose, uncomment the `environment:` entries in `docker-compose.yml`.

---

## Manual installation (without Docker)

### Requirements

- **Node.js ≥ 20**
- A reachable cFOS instance with a configured **REST API user** (for live use)

### Development

```bash
# Install dependencies (npm workspaces: server + web)
npm install

# Proxy (port 4000) + Vite dev server (port 5173) together
npm run dev
```

### Production

```bash
# Build the frontend …
npm run build

# … and start the server — it serves the built frontend as well.
npm start
# -> http://localhost:4000
```

---

## Prepare cFOS (REST API key)

Create an API user with read/write rights in cFOS, e.g. via CLI:

```
config system api-user
    edit "gui"
        set api-key <SHOWN-ONCE>
        set accprofile "super_admin"
    next
end
```

Enter the shown key together with the host/IP on the login screen.

---

## Architecture

```
┌──────────────┐      /api/*       ┌──────────────────┐   https + Bearer   ┌──────────┐
│  React SPA   │ ───────────────►  │  Node/Express     │ ─────────────────► │  cFOS     │
│  (web, Vite) │ ◄───────────────  │  proxy (server)   │ ◄───────────────── │  REST API │
└──────────────┘   JSON            └──────────────────┘   /api/v2/...       └──────────┘
        ▲                                  │
        │ reads the CMDB schema ───────────┘
        │ and renders the whole UI from it
```

- **`server/`** — Express proxy. Keeps the connection (host + API key) in a
  server-side session (httpOnly cookie), forwards `/api/cfos/*` to
  `https://<host>/api/v2/*`, wraps write bodies in the cFOS `{ data: … }` format
  and passes the schema through. Serves `web/dist` in production.
- **`web/`** — React + TypeScript + Vite. Schema engine, generic components
  (`FieldRenderer`, `SchemaForm`, `SchemaTable`) and the special views.

---

## Project structure

```
cfos-web-manager/
├── package.json                 # workspaces + scripts (npm run dev/build/start)
├── Dockerfile                   # multi-stage build, single runtime container
├── docker-compose.yml           # one-command deployment + data volume
├── server/
│   ├── index.js                 # Express proxy, sessions, schema endpoint
│   ├── demo.js                  # in-memory cFOS simulation for demo mode
│   ├── store.js                 # connection-profile persistence
│   └── cfos-api-schema.json     # CMDB schema dump (fallback + demo basis)
└── web/
    └── src/
        ├── api/                 # API client + React Query hooks
        ├── schema/              # types, registry, navigation, value helpers
        ├── components/          # FieldRenderer, SchemaForm, SchemaTable, PolicyTable, Layout …
        ├── pages/               # login, dashboard, generic object page
        └── settings.tsx         # theme + language (i18n) provider
```

---

## Security notes

- The API key is held **server-side only**; the frontend never receives it back.
- Saved connection profiles live in `server/data/connections.json` (excluded via
  `.gitignore`). API keys are stored there **in plain text** — typical for a local
  admin tool, but protect that file (and the data volume) accordingly.
- **Self-signed certificates are accepted by default** (typical for cFOS). Enable
  "Verify TLS certificate" on the login screen, or set `CFOS_VERIFY_TLS=true`, for
  strict checking.
- This tool is meant to run inside a **trusted management network**. Before
  exposing it to the internet, add authentication in front of the proxy and TLS.

---

## Notes & limitations

- Tested against the CMDB schema of **FortiOS v7.2.2 (Build 265)**. Other versions
  work too, since the UI is generated live from whatever schema the device reports.
- Order-sensitive objects (policies) are shown in their API order. cFOS does not
  support the `action=move` API, so drag-and-drop reordering is not available.
- Monitoring features (live status, sessions, logs) are intentionally out of
  scope — cFOS exposes no Monitor API; the focus is configuration (CMDB).

---

## License

[MIT](LICENSE) © 2026 Dennis Kobiolka
