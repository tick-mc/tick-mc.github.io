# TickMC

**Know why your server lags.**

TickMC is a Minecraft server monitoring plugin that gives you a private web dashboard with live performance statistics, historical graphs, uptime tracking, and performance alerts.

<p align="center">
  <a href="https://tick-mc.github.io">Website</a> •
  <a href="https://tick-mc.github.io/dashboard.html?s=demo">Demo</a> •
  <a href="https://tick-mc.github.io/setup.html">Setup Guide</a> •
  <a href="https://dsc.gg/tickmc">Discord</a>
</p>

---

## Features

- **Live Statistics** — TPS, MSPT, RAM, players, and average ping.
- **Historical Graphs** — View data across 1 hour, 24 hours, 7 days, 30 days, and 150 days.
- **Uptime Tracking** — Monitor server uptime, downtime, and online/offline status.
- **Performance Alerts** — Alerts for low TPS, high MSPT, high RAM, and high ping, plus in-game TPS warnings for operators.
- **Server Insights** — Busiest hours and player peaks.
- **Plugin Usage** — See which plugins take the most tick time.
- **Capacity Estimate** — Roughly how many players your server can handle.
- **CSV Export** — Export your collected statistics.
- **Private Dashboard** — Password-protected dashboard accessible from desktop and mobile.
- **Simple Setup** — No accounts or API keys required.

## Installation

1. Download `TickMC.jar`.
2. Place it inside your server's `plugins` folder.
3. Restart your server.
4. Find your dashboard link and password in the console.
5. Open the link and enter your password.

That's it!

## Commands

| Command | Description |
|---|---|
| `/tickmc` | Show dashboard link, password, and status |
| `/tickmc stats` | Show live TPS, MSPT, players, ping and RAM |
| `/tickmc password <new>` | Change dashboard password |
| `/tickmc newlink` | Generate a new dashboard link |
| `/tickmc delete confirm` | Delete dashboard and history |
| `/tickmc register` | Register a new dashboard |
| `/tickmc reload` | Reload configuration |
| `tickmc owner` | Console-only Manage page key |

**Permission:** `tickmc.admin` (operators by default).

## Compatibility

- Paper 1.8–26.4.1
- Folia

## Data & Privacy

TickMC communicates with an external service hosted at [spudmc.com](https://spudmc.com).

The plugin sends:
- Chosen server name
- TPS and MSPT
- Names of the busiest plugins and their share of tick time (can be turned off)
- RAM usage
- Player count
- Average ping

Your IP address is used for rate limiting and server limits.

TickMC does **not** send:
- Chat messages
- Private messages
- Player names

Historical data is retained for 150 days. You can delete your dashboard and history at any time.

**Server limit:** 3 servers per IP address.

## Support

Need help with TickMC?

- [Website](https://tick-mc.github.io)
- [Setup Guide](https://tick-mc.github.io/setup.html)
- [Discord](https://dsc.gg/tickmc)

---

<p align="center">
  **TickMC** — Know why your server lags.
</p>
