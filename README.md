# Reborn Control Center 1.0.1 · Dell PowerEdge T420

[Open Proxmox](https://10.10.10.194:8006/) and reload with **Ctrl+F5** after an update.
The local features use the existing `root@pam` session. `Esc` switches to Proxmox,
the **Reborn** button returns to the dashboard. `Vorschau.html` runs locally with sample data.

## Usage

- **Overview:** The T420 image and the sensor bar open the hardware view. Use the layout icon
  to drag widgets or move them with the arrow keys. The fullscreen icon hides
  the navigation for a second monitor. In narrow windows, swipe the navigation in from the side.
- **Hardware:** Rotate the chassis, select a component. The 3D view is schematic. Temperatures,
  power, fans and power supplies come from the local iDRAC interface (IPMI) by default.
  The CPU tiles show the utilisation of the logical CPUs. SMART also checks drives behind
  the PERC. A dash means the sensor does not provide that value.
- **Power cost:** Enter the price in €/kWh under **Settings**. The recorded kWh are
  calculated from the measurement intervals since installation. Costs use the currently set
  tariff. The forecast assumes constant power. Gaps longer than two minutes are skipped.
- **Game server:** `mc-sb2` (CT 102), Java status on `10.10.10.220:25565`, service `sb2.service`.
  The console shows up to 120 lines from `logs/latest.log`. The CT console opens
  a real Proxmox terminal. Additional running guests and the host can be added as tabs.
- **Files:** Exchange folder `/var/lib/reborn/exchange` as well as `server.properties` and
  text configurations in `/root/SB2/config` inside the container. Maximum 8 MiB per file.
  New uploads do not overwrite existing files. Open a UTF-8 file to edit it.
  `latest.log` is read-only. Game configurations only take effect when Minecraft reads them.
- **Backups:** Backup jobs, storage and archives. Create, edit and restore
  use the Proxmox dialogs. **Schedules** separately controls start and orderly shutdown
  of the local LXC containers by weekday and server time. Missed runs are not caught up.
- **Network:** The map connects configured guest adapters with their bridges. Addresses come
  from the guest configuration. The graph shows the node's network throughput.

## Optional integrations

**Settings → Discord:** Enter a webhook and choose **Test & enable**. After the
test message, server starts, CPU temperature, SMART errors, failed backups and
schedule results are reported. The **Disable** button removes the webhook.

**Settings → iDRAC 7:** No password is required for local measurements. Optionally fetch the
certificate from `10.10.10.69`, compare the SHA-256 fingerprint with the iDRAC's, and connect
a read-only account. **Back to IPMI** removes the stored Redfish data.

## Installation and rollback on pve

`Setup.cmd` transfers the package over SSH. `I` installs, `R` restores the backed-up version 0.3,
`E` removes Reborn. After a PVE update that replaces the web template, `I` re-applies the
integration. The installer is configured for this host, its IP addresses and PVE 9.1.
Local prerequisites: Python 3, Perl with the PVE modules, `ipmitool`, `smartctl` and `pct`.

| Location | Content |
|---|---|
| `/var/backups/pve-reborn/v0.3/` | Web template and previous Reborn files |
| `/opt/reborn/` | Program code for `reborn.service` |
| `/var/lib/reborn/metrics.db` | Energy, events and executed schedules |
| `/var/lib/reborn/config.json` | Server options and any credentials, readable by root only |
| `/var/lib/reborn/exchange/` | Uploaded files |

The service uses HTTPS on `10.10.10.194:8444` with the Proxmox certificate. If you have
connection problems, check certificate validity on this port and `systemctl status reborn.service`.
After a certificate change, run `systemctl restart reborn.service`.
Rollback and removal disable the service and keep `/var/lib/reborn`. A later
installation adopts the settings and schedules stored there.
