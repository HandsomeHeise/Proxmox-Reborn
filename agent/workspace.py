"""Restricted file operations, also run inside the unprivileged Minecraft CT."""
import base64
import hashlib
import json
import os
import secrets
import stat
import sys

LIMIT = 8 * 1024 * 1024
CONFIG_TYPES = ('.cfg', '.conf', '.toml', '.json', '.txt', '.properties', '.yml', '.yaml', '.ini')


def valid(name):
    return (isinstance(name, str) and 0 < len(name) <= 180 and name[0] != '.'
            and all(c.isprintable() and c not in '/\\' for c in name))


def read_at(fd, name, tail=False):
    handle = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
    with os.fdopen(handle, 'rb') as file:
        info = os.fstat(handle)
        if not stat.S_ISREG(info.st_mode):
            raise ValueError('Keine reguläre Datei.')
        if tail:
            file.seek(max(0, info.st_size - 32768))
        data = file.read(LIMIT+1)
        if len(data) > LIMIT:
            raise ValueError('Datei größer als 8 MiB.')
        return data, info


def workspace(root, request, game=False):
    op = request['op']
    parts = request.get('path', [])
    if not isinstance(parts, list) or len(parts) > 12 or not all(map(valid, parts)):
        raise ValueError('Ungültiger Pfad.')
    log_read = game and parts == ['logs'] and op == 'read' and request.get('name') == 'latest.log'
    if game and parts and parts[0] != 'config' and not log_read:
        raise ValueError('Nur der Konfigurationsordner ist freigegeben.')
    if op == 'log':
        if not game:
            raise ValueError('Keine Spielkonsole.')
        parts = ['logs']
    flags = os.O_DIRECTORY | os.O_NOFOLLOW | os.O_RDONLY
    fd = os.open(root, flags)
    try:
        for component in parts:
            child = os.open(component, flags, dir_fd=fd)
            os.close(fd)
            fd = child
        if op == 'log':
            return {'lines': read_at(fd, 'latest.log', True)[0].decode(errors='replace').splitlines()[-120:]}

        def allowed(name):
            if not game or log_read:
                return True
            return name.endswith(CONFIG_TYPES) if parts else name == 'server.properties'

        if op == 'list':
            entries = []
            with os.scandir(fd) as files:
                for f in files:
                    if not valid(f.name) or f.is_symlink():
                        continue
                    directory = f.is_dir(follow_symlinks=False)
                    if directory and game and not parts and f.name != 'config':
                        continue
                    if not directory and (not f.is_file(follow_symlinks=False) or not allowed(f.name)):
                        continue
                    entries.append(dict(name=f.name, folder=directory, size=f.stat(follow_symlinks=False).st_size))
            return {'entries': sorted(entries, key=lambda x: (not x['folder'], x['name'].lower()))}
        name = request['name']
        if not valid(name):
            raise ValueError('Ungültiger Dateiname.')
        if op == 'folder' and not game:
            os.mkdir(name, 0o700, dir_fd=fd)
            return {}
        if not allowed(name):
            raise ValueError('Nur Konfigurationsdateien sind freigegeben.')
        if op == 'read':
            data, _ = read_at(fd, name)
            return dict(content=base64.b64encode(data).decode(), revision=hashlib.sha256(data).hexdigest())
        if op != 'write':
            raise ValueError('Unbekannte Aktion.')
        data = base64.b64decode(request['content'], validate=True)
        if len(data) > LIMIT:
            raise ValueError('Maximal 8 MiB.')
        if game:
            data.decode('utf-8')
        revision = request.get('revision')
        if revision:
            old, info = read_at(fd, name)
            if hashlib.sha256(old).hexdigest() != revision:
                raise ValueError('Datei wurde geändert. Bitte neu öffnen.')
        temp = '.rb-' + secrets.token_hex(12)
        handle = os.open(temp, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600, dir_fd=fd)
        try:
            with os.fdopen(handle, 'wb') as file:
                file.write(data)
                file.flush()
                if revision:
                    os.fchown(handle, info.st_uid, info.st_gid)
                    os.fchmod(handle, info.st_mode & 0o666)
                os.fsync(handle)
            if revision:
                os.replace(temp, name, src_dir_fd=fd, dst_dir_fd=fd)
            else:
                os.link(temp, name, src_dir_fd=fd, dst_dir_fd=fd)
        finally:
            try:
                os.unlink(temp, dir_fd=fd)
            except FileNotFoundError:
                pass
        return {'revision': hashlib.sha256(data).hexdigest()}
    finally:
        os.close(fd)


if __name__ == '__main__':
    try:
        result = workspace('/root/SB2', json.load(sys.stdin), True)
    except FileExistsError:
        result = {'error': 'Datei existiert bereits. Zum Ändern bitte öffnen.'}
    except (OSError, ValueError, KeyError) as error:
        result = {'error': str(error)[:160]}
    print(json.dumps(result))
