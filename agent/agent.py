import hashlib
import http.client
import json
import os
import re
import secrets
import socket
import sqlite3
import ssl
import subprocess
import threading
import time
from contextlib import contextmanager, closing
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

from monitor import command, cores, disks, hwmon, ipmi, minecraft, redfish, utilization
from workspace import workspace

HOST = '10.10.10.194'
PORT = 8444
ORIGIN = 'https://'+HOST+':8006'
HOME = Path(__file__).resolve().parent
STATE = Path('/var/lib/reborn')
LOCK = threading.RLock()
FILES = threading.Lock()
metrics = {}
core_load = []
sensor_error = ''
auth_cache = {}


def config():
    with LOCK:
        path = STATE/'config.json'
        return json.loads(path.read_text()) if path.exists() else {}


def save(**values):
    with LOCK:
        prefs = config()
        prefs.update(values)
        tmp = STATE/'config.tmp'
        tmp.write_text(json.dumps(prefs))
        tmp.chmod(0o600)
        tmp.replace(STATE/'config.json')


@contextmanager
def database():
    with closing(sqlite3.connect(STATE/'metrics.db',timeout=6)) as db, db:
        yield db


def init():
    (STATE/'exchange').mkdir(parents=True,exist_ok=True,mode=0o700)
    with database() as db:
        db.executescript('''
            CREATE TABLE IF NOT EXISTS energy (stamp INTEGER PRIMARY KEY, wh REAL, seconds INTEGER);
            CREATE TABLE IF NOT EXISTS events (stamp INTEGER, message TEXT);
            CREATE TABLE IF NOT EXISTS runs (id TEXT, day TEXT, PRIMARY KEY(id,day));
        ''')


def energy():
    now = datetime.now()
    starts = [now.replace(hour=0,minute=0,second=0,microsecond=0),
              datetime(now.year,now.month,1),datetime(now.year,1,1)]
    with database() as db:
        return [db.execute('SELECT coalesce(sum(wh),0)/1000,coalesce(sum(seconds),0) FROM energy WHERE stamp>=?',
                           (start.timestamp(),)).fetchone() for start in starts]


def record(when,previous,watts):
    elapsed = when-previous
    if watts is None or not 0 < elapsed <= 120:
        return
    with database() as db:
        db.execute('INSERT OR IGNORE INTO energy VALUES(?,?,?)',(when,watts*elapsed/3600,elapsed))
        if when//3600 != previous//3600:
            db.execute('DELETE FROM energy WHERE stamp<?',(when-370*86400,))
            db.execute('DELETE FROM events WHERE stamp<?',(when-90*86400,))


def discord(url,message):
    match = re.fullmatch(r'https://discord\.com(/api/webhooks/\d{12,24}/[A-Za-z0-9._-]{20,250})',url)
    if not match:
        raise ValueError('Bitte eine Discord-Webhook-URL von discord.com angeben.')
    client = http.client.HTTPSConnection('discord.com',timeout=7)
    try:
        body = json.dumps({'content':'**Reborn · T420**\n'+message[:1500],'allowed_mentions':{'parse':[]}})
        client.request('POST',match[1],body,{'Content-Type':'application/json'})
        response = client.getresponse()
        if not 200 <= response.status < 300:
            raise ValueError('Discord: HTTP '+str(response.status))
    finally:
        client.close()


def event(message,notify=False):
    with database() as db:
        db.execute('INSERT INTO events VALUES(?,?)',(int(time.time()),message))
    hook = config().get('discord')
    if notify and hook:
        try:
            discord(hook,message)
        except Exception:
            event('Discord nicht erreichbar. Webhook in Einstellungen prüfen.')


def temperatures():
    global metrics,sensor_error
    state = hwmon()
    prefs = config()
    error = ''
    if prefs.get('idrac'):
        try:
            extra = redfish(prefs['idrac'])
            if not extra['temps']:
                raise ValueError('Keine Sensoren.')
            state.update(extra)
        except Exception as exc:
            error = 'Redfish nicht erreichbar. Lokale Sensoren aktiv.'
            if isinstance(exc, PermissionError):
                # Do not keep trying a rejected credential.
                with LOCK:
                    if config().get('idrac')==prefs['idrac']:
                        save(idrac=None)
                        event('iDRAC-Anmeldung abgewiesen. Redfish wurde getrennt.')
    if not prefs.get('idrac') or error:
        try:
            ipmi(state)
        except Exception:
            error = 'Sensorverbindung unterbrochen. Nur lokale Linux-Messwerte.'
    with LOCK:
        metrics = {**state,'stamp':int(time.time()), 'disks': metrics.get('disks',[])}
        sensor_error = error


def collect():
    global core_load
    prev = cores()
    while True:
        time.sleep(2)
        current = cores()
        core_load = utilization(prev,current)
        prev = current


def monitor():
    old = 0
    last_disk = 0
    hot = False
    boot = Path('/proc/sys/kernel/random/boot_id').read_text().strip()
    failed_drives = set()
    while True:
        try:
            temperatures()
            now = int(time.time())
            record(now,old,metrics['watts'])
            old = now
            if now-last_disk>=300:
                last_disk = now
                try:
                    drives = disks()
                    with LOCK:
                        metrics['disks'] = drives
                    failures = {d['name'] for d in drives if d.get('passed') is False}
                    for drive in failures-failed_drives:
                        event('SMART-Fehler: '+drive,True)
                    failed_drives = failures
                except (OSError,subprocess.SubprocessError):
                    with LOCK:
                        metrics['disks'] = []
            prefs = config()
            limit = prefs.get('temp',80)
            peak = max((v for k,v in metrics['temps'].items() if 'cpu' in k.lower()), default=None)
            if peak is not None:
                if peak>=limit and not hot:
                    event(f'CPU-Temperatur: {peak:g} °C (Grenze {limit} °C).',True)
                    hot = True
                if peak < limit-3:
                    hot = False
            if prefs.get('discord'):
                if prefs.get('boot')!=boot:
                    save(boot=boot)
                    event('Server online · Proxmox VE ist gestartet.',True)
                tasks = json.loads(command('pvesh','get','/cluster/tasks','--output-format','json'))
                since = prefs.get('lastBackupCheck',now)
                for task in tasks:
                    if task.get('type')=='vzdump' and (task.get('endtime') or 0)>since and task.get('status') not in ('OK',None):
                        event('Backup fehlgeschlagen oder mit Warnung beendet. Aufgaben in Proxmox prüfen.',True)
                save(lastBackupCheck=now)
        except Exception as exc:
            print('Sensorzyklus:',type(exc).__name__,flush=True)
        time.sleep(45)


def containers():
    result = {}
    for line in command('pct','list').splitlines()[1:]:
        fields = line.split()
        if len(fields)>=3 and fields[0].isdigit():
            result[int(fields[0])] = (fields[-1],fields[1])
    return result


def validate_job(data):
    vmid = int(data['vmid'])
    target = containers().get(vmid)
    days = data['days']
    if (not target or data['action'] not in ('start','shutdown')
            or not re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d',data['time'])
            or not isinstance(days,list) or not days or not all(type(day) is int and 0<=day<7 for day in days)):
        raise ValueError('Zeitplan prüfen.')
    return dict(id=secrets.token_hex(8),vmid=vmid,name=target[0],time=data['time'],
                days=sorted(set(days)),action=data['action'])


def execute_job(job):
    try:
        name,status = containers()[job['vmid']]
        if name!=job['name']:
            raise ValueError('Container geändert.')
        start = job['action']=='start'
        if status != ('stopped' if start else 'running'):
            return
        command('pct',job['action'],str(job['vmid']),*(() if start else ('--timeout','120','--forceStop','0')),timeout=150)
        event(f"CT {job['vmid']} · {job['action']} ausgeführt.",True)
    except Exception:
        event(f"Zeitplan CT {job['vmid']} · {job['action']} fehlgeschlagen.",True)


def due(now):
    for job in config().get('jobs',[]):
        if now.strftime('%H:%M')!=job['time'] or now.weekday() not in job['days']:
            continue
        with database() as db:
            added = db.execute('INSERT OR IGNORE INTO runs VALUES(?,?)',(job['id'],str(now.date()))).rowcount
        if added:
            threading.Thread(target=execute_job,args=(job,),daemon=True).start()


def scheduler():
    while True:
        try:
            due(datetime.now())
        except Exception as exc:
            print('Zeitplanung:',type(exc).__name__,flush=True)
        time.sleep(12)


def game_command(*args,data=None,timeout=12):
    if containers().get(102)!=('mc-sb2','running'):
        raise ValueError('mc-sb2 (CT 102) ist nicht aktiv.')
    return command('pct','exec','102','--keep-env','0','--',*args,data=data,timeout=timeout)


def game_files(request):
    result = json.loads(game_command('python3','-I','-c',(HOME/'workspace.py').read_text(),
                                     data=json.dumps(request).encode(),timeout=25))
    if result.get('error'):
        raise ValueError(result['error'])
    return result


def handle(route,data):
    prefs = config()
    if route in ('hardware','summary'):
        with LOCK:
            result = dict(**metrics,error=sensor_error,temp=prefs.get('temp',80))
        if route=='hardware':
            result.update(cores=core_load,energy=energy(),tariff=prefs.get('tariff'))
        return result
    if route=='settings':
        return dict(discord=bool(prefs.get('discord')),idrac=bool(prefs.get('idrac')),
                    tariff=prefs.get('tariff'),temp=prefs.get('temp',80))
    if route=='prices':
        tariff = None if data['tariff']=='' else float(data['tariff'])
        temp = int(data['temp'])
        if (tariff is not None and not 0<=tariff<=20) or not 40<=temp<=110:
            raise ValueError('Werte außerhalb des Bereichs.')
        save(tariff=tariff,temp=temp)
    elif route=='discord':
        hook = data.get('url','').strip()
        if hook:
            discord(hook,'Test erfolgreich. Meldungen für Start, Temperatur, Zeitpläne und Backups sind aktiv.')
        save(discord=hook,lastBackupCheck=int(time.time()),boot=Path('/proc/sys/kernel/random/boot_id').read_text().strip())
    elif route=='fingerprint':
        return dict(fingerprint=redfish())
    elif route=='idrac':
        creds = None
        if data.get('username'):
            creds = {key:data[key] for key in ('username','password','fingerprint')}
            try:
                if not creds['password'] or not redfish(creds)['temps']:
                    raise ValueError('Keine Temperatursensoren über Redfish.')
            except PermissionError:
                raise ValueError('iDRAC-Anmeldung abgewiesen.') from None
        save(idrac=creds)
    elif route=='jobs':
        with database() as db:
            events = db.execute('SELECT stamp,message FROM events ORDER BY stamp DESC LIMIT 20').fetchall()
        return dict(jobs=prefs.get('jobs',[]),events=events,zone=time.strftime('%Z'),clock=time.strftime('%H:%M'))
    elif route=='job-add':
        job = validate_job(data)
        with LOCK:
            jobs = config().get('jobs',[])
            if len(jobs)>=40 or any(j['vmid']==job['vmid'] and j['time']==job['time'] and
                                    set(j['days']) & set(job['days']) for j in jobs):
                raise ValueError('Zeitkonflikt oder 40 Zeitpläne erreicht.')
            save(jobs=jobs+[job])
    elif route=='job-remove':
        with LOCK:
            save(jobs=[j for j in config().get('jobs',[]) if j['id']!=data['id']])
    elif route=='files':
        with FILES:
            if data.get('area')=='mc':
                return game_files(data)
            if data.get('area')!='exchange':
                raise ValueError('Unbekannter Arbeitsbereich.')
            return workspace(STATE/'exchange',data)
    elif route=='game':
        if containers().get(102)!=('mc-sb2','running'):
            return dict(online=False,container=False,lines=[])
        try:
            state = minecraft()
        except Exception:
            state = dict(online=False)
        try:
            state.update(game_files({'op':'log'}))
        except Exception:
            state['lines'] = []
        return dict(**state,container=True)
    elif route=='game-service':
        if data['action'] not in ('start','stop','restart'):
            raise ValueError('Ungültige Aktion.')
        game_command('systemctl','--no-block',data['action'],'sb2.service')
        event('Minecraft: '+data['action']+' angefordert.')
    else:
        raise ValueError('Unbekannte Aktion.')
    return {'ok':True}


def verified(headers):
    cookie = next((p.strip()[14:] for p in headers.get('Cookie','').split(';')
                   if p.strip().startswith('PVEAuthCookie=')), '')
    ticket = unquote(cookie)
    token = headers.get('CSRFPreventionToken','')
    if not ticket.startswith('PVE:root@pam:') or not token or not all(c.isprintable() for c in ticket+token):
        return False
    payload = (ticket+'\n'+token+'\n').encode()
    key = hashlib.sha256(payload).digest()
    now = time.monotonic()
    if auth_cache.get(key,0)>now:
        return True
    try:
        if command('perl',str(HOME/'verify.pl'),data=payload,timeout=6)!='ok':
            return False
    except subprocess.SubprocessError:
        return False
    if len(auth_cache)>16:
        auth_cache.clear()
    auth_cache[key] = now+10
    return True


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def reply(self,status,data):
        payload = json.dumps(data,allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length',str(len(payload)))
        if self.headers.get('Origin')==ORIGIN:
            self.send_header('Access-Control-Allow-Origin',ORIGIN)
            self.send_header('Access-Control-Allow-Credentials','true')
            self.send_header('Access-Control-Allow-Headers','Content-Type, CSRFPreventionToken')
            self.send_header('Access-Control-Allow-Methods','POST')
            self.send_header('Access-Control-Max-Age','600')
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        self.reply(200,{'service':'Reborn','info':'Zurück zu Proxmox wechseln.'})

    def do_OPTIONS(self):
        self.reply(200 if self.headers.get('Origin')==ORIGIN else 403,{})

    def do_POST(self):
        if (self.headers.get('Host')!=f'{HOST}:{PORT}' or self.headers.get('Origin')!=ORIGIN
                or self.headers.get_content_type()!='application/json' or not verified(self.headers)):
            self.reply(403,{'error':'Aktive root@pam-Sitzung erforderlich.'})
            return
        try:
            length = int(self.headers.get('Content-Length',0))
            if not 0<length<=(12*1024*1024 if self.path=='/files' else 8192):
                raise ValueError('Unzulässige Anfragelänge.')
            data = json.loads(self.rfile.read(length))
            if not isinstance(data,dict):
                raise ValueError('JSON-Objekt erforderlich.')
            answer = handle(self.path[1:],data)
        except FileExistsError:
            return self.reply(409,{'error':'Datei existiert bereits. Zum Ändern bitte öffnen.'})
        except ValueError as exc:
            return self.reply(400,{'error':str(exc)[:160]})
        except Exception as exc:
            print('Anfrage:',type(exc).__name__,flush=True)
            return self.reply(502,{'error':'Dienst oder Datenquelle derzeit nicht verfügbar.'})
        self.reply(200,answer)


class Server(ThreadingHTTPServer):
    slots = threading.BoundedSemaphore(10)

    def process_request(self,request,address):
        if not self.slots.acquire(False):
            request.close()
            return
        super().process_request(request,address)

    def process_request_thread(self,request,address):
        try:
            request.settimeout(30)
            with self.context.wrap_socket(request,server_side=True) as tls:
                self.finish_request(tls,address)
        except (OSError,ssl.SSLError):
            pass
        finally:
            self.slots.release()


if __name__=='__main__':
    os.umask(0o077)
    init()
    certificate = '/etc/pve/local/pveproxy-ssl' if Path('/etc/pve/local/pveproxy-ssl.pem').exists() else '/etc/pve/local/pve-ssl'
    with Server((HOST,PORT),Handler) as server:
        server.context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        server.context.load_cert_chain(certificate+'.pem',certificate+'.key')
        for task in (monitor,collect,scheduler):
            threading.Thread(target=task,daemon=True).start()
        if os.environ.get('NOTIFY_SOCKET'):
            addr = os.environ['NOTIFY_SOCKET']
            with socket.socket(socket.AF_UNIX,socket.SOCK_DGRAM) as notify:
                notify.sendto(b'READY=1','\0'+addr[1:] if addr.startswith('@') else addr)
        server.serve_forever()
