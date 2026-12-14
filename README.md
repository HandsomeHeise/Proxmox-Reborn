# Reborn Control Center 1.0.1 · Dell PowerEdge T420

[Proxmox öffnen](https://10.10.10.194:8006/) und nach einem Update mit **Strg+F5** neu laden.
Die lokalen Funktionen verwenden die bestehende `root@pam`-Sitzung. `Esc` wechselt zu Proxmox,
die Schaltfläche **Reborn** zurück zum Dashboard. `Vorschau.html` läuft lokal mit Beispieldaten.

## Bedienung

- **Übersicht:** Das T420-Bild und die Sensorleiste öffnen die Hardwareansicht. Mit dem Layout-Symbol
  lassen sich Widgets ziehen oder per Pfeiltasten verschieben. Mit dem Vollbild-Symbol blendest du
  die Navigation für den zweiten Monitor aus. Im schmalen Fenster die Navigation seitlich wischen.
- **Hardware:** Gehäuse drehen, Bauteil auswählen. Die 3D-Ansicht ist schematisch. Temperaturen,
  Leistung, Lüfter und Netzteile stammen standardmäßig von der lokalen iDRAC-Schnittstelle (IPMI).
  Die CPU-Kacheln zeigen die Auslastung der logischen CPUs. SMART prüft auch Laufwerke hinter
  dem PERC. Ein Strich bedeutet, dass der Sensor den betreffenden Wert nicht liefert.
- **Stromkosten:** Unter **Einstellungen** den Preis in €/kWh eintragen. Die erfassten kWh sind
  aus den Messintervallen seit Installation berechnet. Die Kosten verwenden den aktuell gesetzten
  Tarif. Die Prognose nimmt gleichbleibende Leistung an. Lücken über zwei Minuten werden ausgelassen.
- **Spielserver:** `mc-sb2` (CT 102), Java-Status auf `10.10.10.220:25565`, Dienst `sb2.service`.
  Die Konsolenausgabe zeigt bis zu 120 Zeilen aus `logs/latest.log`. Die CT-Konsole öffnet
  ein echtes Proxmox-Terminal. Weitere laufende Gäste und der Host lassen sich als Tabs hinzufügen.
- **Dateien:** Austauschordner `/var/lib/reborn/exchange` sowie `server.properties` und
  Textkonfigurationen in `/root/SB2/config` im Container. Maximal 8 MiB je Datei.
  Neue Uploads überschreiben keine vorhandenen Dateien. Zum Bearbeiten eine UTF-8-Datei öffnen.
  `latest.log` ist schreibgeschützt. Spielkonfigurationen werden erst wirksam, wenn Minecraft sie einliest.
- **Backups:** Backup-Aufträge, Speicher und Archive. Erstellen, Bearbeiten und Wiederherstellen
  verwenden die Proxmox-Dialoge. **Zeitpläne** steuert separat Start und geordnetes Herunterfahren
  der lokalen LXC-Container nach Wochentag und Serverzeit. Keine nachgeholten Ausführungen.
- **Netzwerk:** Der Plan verbindet konfigurierte Gastadapter mit ihren Bridges. Adressen stammen
  aus der Gastkonfiguration. Das Diagramm zeigt den Netzwerkdurchsatz des Knotens.

## Optionale Verbindungen

**Einstellungen → Discord:** Webhook eintragen und **Testen & aktivieren** wählen. Nach der
Testnachricht werden Serverstart, CPU-Temperatur, SMART-Fehler, fehlgeschlagene Backups und
Zeitplanergebnisse gemeldet. Die Schaltfläche **Deaktivieren** entfernt den Webhook.

**Einstellungen → iDRAC 7:** Für lokale Messungen ist kein Kennwort nötig. Optional das Zertifikat
von `10.10.10.69` abrufen, den SHA-256-Fingerabdruck mit dem des iDRAC vergleichen und ein Lesekonto
verbinden. **Zurück zu IPMI** entfernt die gespeicherten Redfish-Daten.

## Installation und Rückbau auf pve

`Setup.cmd` überträgt das Paket per SSH. `I` installiert, `R` stellt die gesicherte Version 0.3
wieder her, `E` entfernt Reborn. Nach einem PVE-Update, das das Webtemplate ersetzt, kann `I`
die Einbindung erneuern. Der Installer ist für diesen Host, seine IP-Adressen und PVE 9.1 eingerichtet.
Lokale Voraussetzungen: Python 3, Perl mit den PVE-Modulen, `ipmitool`, `smartctl` und `pct`.

| Ort | Inhalt |
|---|---|
| `/var/backups/pve-reborn/v0.3/` | Webtemplate und vorherige Reborn-Dateien |
| `/opt/reborn/` | Programmcode für `reborn.service` |
| `/var/lib/reborn/metrics.db` | Energie, Ereignisse und ausgeführte Zeitpläne |
| `/var/lib/reborn/config.json` | Serveroptionen und ggf. Zugangsdaten, nur für root lesbar |
| `/var/lib/reborn/exchange/` | Hochgeladene Dateien |

Der Dienst verwendet HTTPS auf `10.10.10.194:8444` mit dem Zertifikat von Proxmox. Bei
Verbindungsproblemen die Zertifikatsgültigkeit auf diesem Port sowie `systemctl status reborn.service`
prüfen. Nach einem Zertifikatswechsel `systemctl restart reborn.service` ausführen.
Rückbau und Entfernung deaktivieren den Dienst und bewahren `/var/lib/reborn` auf. Eine erneute
Installation übernimmt die dort gespeicherten Einstellungen und Zeitpläne.
