#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
target=/opt/reborn
unit=/etc/systemd/system/reborn.service
if [[ $1 == remove ]]; then
    [[ -f $target/.managed ]] || exit 0
    systemctl disable --now reborn.service
    rm -f "$unit" "$target"/{agent.py,monitor.py,workspace.py,verify.pl,.managed}
    systemctl daemon-reload
    rmdir "$target" 2>/dev/null || true
    echo "Lokale Messwerte und Einstellungen bleiben in /var/lib/reborn."
    exit 0
fi
[[ $1 == install ]]
if [[ ! -f $target/.managed && ( -e $target || -e $unit ) ]]; then
    echo "Bestehender Dienst oder Pfad /opt/reborn. Abbruch."
    exit 1
fi
install -d -m 755 "$target"
install -m 644 agent.py monitor.py workspace.py verify.pl "$target/"
install -m 644 reborn.service "$unit"
touch "$target/.managed"
systemctl daemon-reload
systemctl enable reborn.service
systemctl restart reborn.service
systemctl is-active --quiet reborn.service
