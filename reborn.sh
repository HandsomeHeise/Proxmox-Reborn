#!/bin/bash
set -euo pipefail
base=/usr/share/pve-manager
backup=/var/backups/pve-reborn
if [[ ${1:-} == test ]]; then
    base=$PWD/mock
    backup=$PWD/mock-backup
    shift
fi
mode=${1:-install}
index=$base/index.html.tpl
old='<script defer src="/pve2/js/reborn-dashboard.js"></script>'
previous='<script defer src="/pve2/js/reborn-dashboard.js?v=0.2"></script>'
orokin='<script defer src="/pve2/js/reborn-dashboard.js?v=0.3"></script>'
control='<script defer src="/pve2/js/reborn-control.js?v=1.0"></script>'
first='<script defer src="/pve2/js/reborn-dashboard.js?v=1.0"></script>'
current='<script defer src="/pve2/js/reborn-dashboard.js?v=1.0.1"></script>'
tag=$current
sources=(reborn.js dashboard.css login.css Reborn.css t420.svg sigil.svg control.js control.css)
targets=(js/reborn-dashboard.js css/reborn-dashboard.css css/reborn-login.css css/reborn-classic.css images/reborn-t420.svg images/reborn-sigil.svg js/reborn-control.js css/reborn-control.css)
[[ -f $index && ! -L $index && -d $base/js && -d $base/css && -d $base/images ]] || { echo "Unbekannte PVE-Struktur"; exit 1; }
mkdir -p -m 700 "$backup"
stage=$(mktemp -d "$base/.reborn-files-XXXXXX")
trap 'rm -rf "$stage"' EXIT
owned=0
if [[ -f $backup/installed ]]; then owned=2; fi
if [[ -f $backup/login-installed ]]; then owned=3; fi
if [[ -f $backup/orokin-installed ]]; then owned=6; fi
if [[ -f $backup/control-installed ]]; then owned=${#targets[@]}; fi
case $mode in
    install) count=${#targets[@]} ;;
    rollback)
        [[ $owned -eq 8 && -f $backup/v0.3/ready ]] || { echo "Keine Sicherung von 0.3"; exit 1; }
        count=6
        for ((i=0;i<count;i++)); do sources[i]="$backup/v0.3/${sources[i]}"; done
        tag=$orokin ;;
    remove) [[ $owned -gt 0 ]] || { echo "Keine Reborn-Installation"; exit 1; }
        count=0 ;;
    *) exit 2 ;;
esac
for ((i=0;i<count;i++)); do
    target=$base/${targets[i]}
    [[ ! -L $target && ( $i -lt $owned || ! -e $target ) ]] || { echo "Dateikonflikt: $target"; exit 1; }
    [[ -s ${sources[i]} ]] || { echo "Datei fehlt: ${sources[i]}"; exit 1; }
    install -m 644 "${sources[i]}" "$stage/$i"
done
cp -p "$index" "$stage/index"
grep -Fvx -e "$old" -e "$previous" -e "$orokin" -e "$control" -e "$first" -e "$current" "$index" > "$stage/clean"
if [[ $count -gt 0 ]]; then
    [[ $(grep -c '</body>' "$stage/clean") == 1 ]] || { echo "Unerwartetes HTML-Template"; exit 1; }
    if [[ $mode == install ]]; then
        sed -e "/<\\/body>/i $control" -e "/<\\/body>/i $tag" "$stage/clean" > "$stage/index"
        grep -Fxq "$control" "$stage/index"
    else
        sed "/<\\/body>/i $tag" "$stage/clean" > "$stage/index"
    fi
    grep -Fxq "$tag" "$stage/index"
else
    cat "$stage/clean" > "$stage/index"
fi
if [[ $mode == install && ( $owned -eq 6 || $owned -eq 3 ) ]]; then
    version=0.3
    if [[ $owned -eq 3 ]]; then version=0.2; fi
    snapshot=$backup/v$version
    if [[ ! -f $snapshot/ready ]]; then
        mkdir -p -m 700 "$snapshot"
        for ((i=0;i<owned;i++)); do
            cp -p "$base/${targets[i]}" "$snapshot/${sources[i]}"
        done
        cp -p "$index" "$snapshot/index.html.tpl"
        touch "$snapshot/ready"
    fi
fi
if [[ $base == /usr/share/pve-manager ]]; then
    if [[ $mode == install ]]; then
        bash agent/install.sh install
    elif [[ $owned -eq 8 ]]; then
        bash agent/install.sh remove
    fi
fi
if ! cmp -s "$index" "$stage/index"; then
    cp -p "$index" "$backup/index-$(date +%s%N).tpl"
fi
if [[ $mode == install ]]; then
    touch "$backup/installed" "$backup/login-installed" "$backup/orokin-installed" "$backup/control-installed"
fi
for ((i=count-1;i>=0;i--)); do
    mv -T "$stage/$i" "$base/${targets[i]}"
done
mv -T "$stage/index" "$index"
for ((i=count;i<owned;i++)); do
    rm -f "$base/${targets[i]}"
done
if [[ $mode != install ]]; then
    rm -f "$backup/control-installed"
    if [[ $mode == remove ]]; then rm -f "$backup/installed" "$backup/login-installed" "$backup/orokin-installed"; fi
fi
echo "Fertig. Proxmox mit Strg+F5 neu laden."
