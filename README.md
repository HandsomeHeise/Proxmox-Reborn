# Reborn Control Center

A self-hosted control center for **Proxmox VE** that extends the Proxmox web interface with a custom dashboard: hardware telemetry, power monitoring, game-server control, file management, backups, schedules and a network overview.

Built for a Dell PowerEdge T420 running Proxmox VE 9.1, with the UI, installer and agent included.

![Reborn dashboard](Vorschau.png)

| Hardware view | Login |
|---|---|
| ![Hardware view](Hardware.png) | ![Login](Login.png) |

![Mobile view](Mobil.png)

## Features

- **Overview** – cluster summary, guest list, alerts and an optional node/network overview.
- **Hardware** – schematic 3D T420 view, CPU temperatures, fan and PSU readings, power draw, SMART health for drives behind a PERC controller. Readings come from local hwmon/IPMI by default.
- **Power cost** – energy recording from measurement intervals, tariff-based cost calculation, daily/monthly/yearly forecasts.
- **Game server** – start, stop and restart a Minecraft server in an LXC container, live console output from `logs/latest.log`, and an embedded Proxmox terminal.
- **Files** – exchange folder on the PVE host plus `server.properties` and text configuration files inside the Minecraft container, with conflict checks and a maximum of 8 MiB per file.
- **Backups** – list, create, edit and restore backup jobs using the native Proxmox dialogs.
- **Schedules** – start and orderly shutdown of local LXC containers by weekday and server time.
- **Network** – guest adapters, bridges, addresses and node throughput.
- **Optional integrations** – Discord webhook notifications and read-only iDRAC 7 Redfish with certificate fingerprint pinning.

## Requirements

- Proxmox VE 9.1 (Debian 13), root access on the PVE host
- Python 3, Perl with the Proxmox modules, `ipmitool`, `smartctl` and `pct`
- A modern browser; the dashboard is injected into the Proxmox web UI (`https://<pve-host>:8006`)
- TCP port **8444** reachable from the browser, using the Proxmox node certificate (the agent reuses `/etc/pve/local/pve-ssl.pem` or `pveproxy-ssl.pem`)
- For the Minecraft features: an LXC container with a systemd-managed Minecraft service. The defaults expect CT **102** named `mc-sb2` and service `sb2.service`.

> **Host-specific release:** version 1.0.1 is configured for the author's T420 (`10.10.10.194`, node `pve`, iDRAC `10.10.10.69`, Minecraft CT 102). The code has no separate configuration wizard yet; see [Adapting to another host](#adapting-to-another-host) for the constants to change.

## Installation

### Option A – from Windows with `Setup.cmd`

`Setup.cmd` copies the UI and agent files over SSH to the PVE host and runs the installer there.

1. Edit `Setup.cmd` and replace `10.10.10.194` with your PVE host address.
2. Verify the host key on the PVE console before connecting:
   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
   ```
3. Run `Setup.cmd` and choose:
   - `I` – install or update Reborn
   - `R` – restore the saved 0.3 web template
   - `E` – remove Reborn (keeps `/var/lib/reborn`)
   - `A` – cancel

After installation, reload the Proxmox UI with **Ctrl+F5**.

### Option B – manually on the PVE host

Copy the project directory to the PVE host, then run as root:

```bash
sed -i 's/\r$//' reborn.sh agent/install.sh
bash reborn.sh install
```

Other modes:

```bash
bash reborn.sh rollback   # restore the saved 0.3 web template
bash reborn.sh remove     # remove UI integration and the service
```

The installer adds its scripts to `/usr/share/pve-manager/index.html.tpl` and keeps backups under `/var/backups/pve-reborn/`. If a Proxmox update replaces the web template, run `bash reborn.sh install` again.

The local demo page `Vorschau.html` runs with sample data and does not require a server.

## Usage

Open Proxmox as usual and reload after an update. The local features use the existing `root@pam` session. `Esc` switches to the native Proxmox interface; **Reborn** returns to the dashboard.

- **Settings → Discord:** enter a webhook URL and choose **Test & enable**. Notifications are sent for server starts, CPU temperature, SMART errors, failed backups and schedule results. **Disable** removes the stored webhook.
- **Settings → iDRAC 7:** local sensors need no password. Optionally fetch the iDRAC certificate, compare the SHA-256 fingerprint and connect a read-only account for Redfish readings. **Back to IPMI** removes the stored Redfish credentials.

## Adapting to another host

The project is deliberately small and contains no configuration database for host-specific values. Search for the defaults below and replace them before installing:

| What | Default | Where |
|---|---|---|
| PVE host and ports | `10.10.10.194`, `:8006`, `:8444` | `agent/agent.py` (`HOST`, `PORT`, `ORIGIN`), `control.js` (`origin`, `api()` URL, `hardwareLink`, messages), `Setup.cmd` |
| PVE node name | `pve` | `control.js` (host lookups) |
| iDRAC / BMC address | `10.10.10.69` | `agent/monitor.py` (`IDRAC`), settings hint in `control.js` |
| Minecraft container | CT `102`, name `mc-sb2`, service `sb2.service` | `agent/agent.py`, `control.js` |
| Minecraft status address | `10.10.10.220:25565` | `agent/monitor.py` (`MINECRAFT`) |
| Minecraft config path | `/root/SB2` | `agent/workspace.py` (end of file), `control.js` |
| Hardware branding | Dell PowerEdge T420 | `t420.svg`, `reborn.js`, `control.js`, `Reborn.css` |
| Web root and backup path | `/usr/share/pve-manager`, `/var/backups/pve-reborn` | `reborn.sh` |
| Service paths | `/opt/reborn`, `/etc/systemd/system/reborn.service`, `/var/lib/reborn` | `agent/install.sh`, `agent/agent.py` |

After changing files in `agent/`, install them again with `bash agent/install.sh install` (or re-run `bash reborn.sh install`) and restart the service:

```bash
systemctl restart reborn.service
```

After changing `control.js` or the CSS, rerun `bash reborn.sh install` or copy the files into `/usr/share/pve-manager/` with the target names used in `reborn.sh` (`reborn-dashboard.js`, `reborn-control.js`, etc.) and reload Proxmox with Ctrl+F5.

The UI is a separate layer over the Proxmox web interface; it is not a replacement for Proxmox and does not change Proxmox's own API or authentication.

## Architecture

| Path | Purpose |
|---|---|
| `reborn.sh` | Installs, updates, rolls back or removes the Proxmox UI integration |
| `reborn.js`, `control.js`, `dashboard.css`, `control.css`, `Reborn.css`, `login.css` | Dashboard scripts and styles injected into the Proxmox web UI |
| `agent/agent.py` | Local HTTPS service on port 8444; verifies the `root@pam` ticket and CSRF token via `verify.pl`, collects metrics, serves API routes and runs the scheduler |
| `agent/monitor.py` | hwmon, IPMI, SMART, Redfish, Minecraft status and CPU/network sampling |
| `agent/workspace.py` | Restricted file operations for the exchange folder and Minecraft config directory |
| `agent/verify.pl` | Verifies Proxmox session ticket and CSRF token with `PVE::AccessControl` |
| `agent/install.sh`, `agent/reborn.service` | Installs `/opt/reborn` and the systemd unit |
| `demo.js`, `Vorschau.html` | Local demo with sample data |

### Runtime files on the PVE host

| Location | Content |
|---|---|
| `/opt/reborn/` | Agent code for `reborn.service` |
| `/var/lib/reborn/metrics.db` | Energy samples, events and executed schedules |
| `/var/lib/reborn/config.json` | Server options, and optionally Discord/iDRAC credentials; mode `0600`, read by root only |
| `/var/lib/reborn/exchange/` | Uploaded exchange files |
| `/var/backups/pve-reborn/` | Saved web template and previous Reborn versions |

## Security notes

- Reborn is a local extension and runs with root privileges on the PVE host. Only expose port 8444 on your administration LAN or VPN; do not forward it to the internet.
- The agent only accepts POST requests with `Host` and `Origin` matching the configured PVE origin, and only with a valid `root@pam` ticket and CSRF prevention token. Other users/realms are rejected.
- HTTPS uses the Proxmox node certificate. Open Proxmox first and accept its certificate before using the dashboard on port 8444.
- `config.json` can contain a Discord webhook URL and iDRAC credentials. It is readable only by root; treat it as a secret.
- `agent/workspace.py` refuses symlinks, path traversal, files above 8 MiB and files outside the allowed directories.
- Back up `/etc/pve`, `/usr/share/pve-manager` and `/var/lib/reborn` before updating Proxmox or Reborn.

## Troubleshooting

- **Dashboard is missing after a Proxmox update:** run `bash reborn.sh install` again to inject the script tags into the new web template.
- **"Reborn service not reachable" on port 8444:** check `systemctl status reborn.service`, `journalctl -u reborn.service -n 80 --no-pager`, the node certificate and whether TCP 8444 is open.
- **"Active root@pam session required":** log in to Proxmox as `root@pam` in the same browser session; the dashboard only supports the PVE root realm.
- **Hardware values show dashes:** sensors are not available through hwmon/IPMI on that host, or `ipmitool`/`smartctl` are missing. Redfish via iDRAC is optional.
- **Minecraft controls fail:** verify that the configured CT exists, is running and uses the expected container name and `sb2.service`; adjust the constants listed above for a different setup.

## Compatibility and limitations

- Tested on Proxmox VE 9.1 with a Dell PowerEdge T420 and a single node named `pve`.
- The UI is German in the current release; the documentation is in English.
- Multi-node clusters, non-T420 hardware branding and arbitrary game servers require code changes; there is no generic importer or settings file yet.
- The files in `Reborn-*.zip` are snapshots of previous versions. The latest source tree is the authoritative version.

## License

No license has been added to this repository yet. Until a license is chosen, the code is available for viewing but not automatically licensed for redistribution or commercial use.
