"""Local T420 telemetry and optional pinned iDRAC7 Redfish readings."""
import base64
import hashlib
import http.client
import json
import re
import socket
import ssl
import struct
import subprocess
import time
from pathlib import Path

IDRAC = '10.10.10.69'
MINECRAFT = ('10.10.10.220', 25565)


def command(*args, data=None, timeout=15):
    p = subprocess.run(args, input=data, capture_output=True, timeout=timeout, check=True)
    return p.stdout.decode(errors='replace')


def hwmon():
    temps = {}
    watts = None
    for folder in Path('/sys/class/hwmon').glob('hwmon*'):
        try:
            family = (folder/'name').read_text().strip()
            if family == 'power_meter':
                value = int((folder/'power1_average').read_text()) / 1e6
                if 0 < value < 3000:
                    watts = value
            if family == 'coretemp':
                for sensor in folder.glob('temp*_label'):
                    name = sensor.read_text().strip()
                    if name.startswith('Package id'):
                        temps['CPU '+str(int(name.split()[-1])+1)] = int(
                            sensor.with_name(sensor.name.replace('label','input')).read_text()) / 1000
        except (ValueError, OSError):
            continue
    return dict(temps=temps, fans={}, psus={}, watts=watts, source='Linux hwmon')


def ipmi(result):
    output = command('ipmitool', '-I', 'open', 'sdr', 'elist', timeout=30)
    for line in output.splitlines():
        parts = [s.strip() for s in line.split('|')]
        if len(parts) != 5:
            continue
        name, _, state, entity, reading = parts
        if name == 'Status' and entity.startswith('10.'):
            result['psus']['PSU '+entity.split('.')[1]] = dict(state=state,detail=reading)
        if state in ('ns','na'):
            continue
        match = re.fullmatch(r'(-?\d+(?:\.\d+)?) (RPM|Watts|degrees C|Volts)', reading)
        if not match:
            continue
        value, unit = float(match[1]), match[2]
        if unit == 'Watts' and name == 'Pwr Consumption':
            result['watts'] = value
        elif unit == 'RPM':
            result['fans'][name] = value
        elif unit == 'degrees C':
            title = 'CPU '+entity[2:] if name == 'Temp' and entity.startswith('3.') else name
            result['temps'][title] = value
        elif unit == 'Volts' and entity.startswith('10.'):
            result['psus'].setdefault('PSU '+entity[3:], {})['volts'] = value
    result['source'] = 'iDRAC 7 · IPMI lokal'


def redfish(prefs=None):
    # One fixed BMC. Check the enrolled certificate before sending credentials.
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    readings = {}
    for endpoint in ('Thermal', 'Power'):
        client = http.client.HTTPSConnection(IDRAC, timeout=7, context=ctx)
        try:
            client.connect()
            digest = hashlib.sha256(client.sock.getpeercert(True)).hexdigest()
            if not prefs:
                return digest
            if digest != prefs['fingerprint']:
                raise ValueError('iDRAC-Zertifikat hat sich geändert.')
            token = base64.b64encode((prefs['username']+':'+prefs['password']).encode()).decode()
            client.request('GET', '/redfish/v1/Chassis/System.Embedded.1/'+endpoint,
                           headers={'Authorization':'Basic '+token, 'Accept':'application/json'})
            response = client.getresponse()
            if response.status in (401,403):
                raise PermissionError()
            if response.status != 200:
                raise ValueError('iDRAC Redfish: HTTP '+str(response.status))
            readings[endpoint] = json.loads(response.read(2**20))
        finally:
            client.close()
    result = dict(temps={},fans={},psus={},source='iDRAC 7 · Redfish')
    for sensor in readings['Thermal'].get('Temperatures',[]):
        if isinstance(sensor.get('ReadingCelsius'),(int,float)):
            result['temps'][sensor['Name']] = sensor['ReadingCelsius']
    for sensor in readings['Thermal'].get('Fans',[]):
        if isinstance(sensor.get('Reading'), (int,float)) and sensor.get('ReadingUnits','RPM') == 'RPM':
            result['fans'][sensor['Name']] = sensor['Reading']
    for i, psu in enumerate(readings['Power'].get('PowerSupplies',[])):
        status = psu.get('Status',{})
        result['psus']['PSU '+str(i+1)] = dict(state=status.get('Health'),detail=status.get('State'),volts=psu.get('LineInputVoltage'))
    for meter in readings['Power'].get('PowerControl',[]):
        if isinstance(meter.get('PowerConsumedWatts'), (int,float)):
            result['watts'] = meter['PowerConsumedWatts']
            break
    return result


def cores():
    cpus = {}
    for line in Path('/proc/stat').read_text().splitlines():
        if re.match(r'^cpu\d+ ',line):
            name,*cols = line.split()
            numbers = list(map(int,cols[:8]))
            cpus[name] = (sum(numbers),numbers[3]+numbers[4])
    return cpus


def utilization(previous,current):
    result = []
    for cpu,(total,idle) in current.items():
        last,old_idle = previous.get(cpu,(total,idle))
        result.append(round(max(0,min(1,1-(idle-old_idle)/(total-last))),4) if total>last else None)
    return result


def disks():
    devices = []
    for line in command('smartctl','--scan').splitlines():
        args = line.split()
        if len(args)<3 or args[1]!='-d' or not args[0].startswith('/dev/'):
            continue
        dev,kind = args[0],args[2]
        # smartctl also returns a nonzero bit mask on failing disks.
        try:
            p = subprocess.run(['smartctl','-a','-j','-n','standby','-d',kind,dev],capture_output=True,timeout=10)
            info = json.loads(p.stdout)
        except (ValueError,subprocess.TimeoutExpired):
            devices.append(dict(name=dev,kind=kind))
            continue
        model = info.get('model_name') or info.get('product') or dev
        health = info.get('nvme_smart_health_information_log',{})
        devices.append(dict(name=model,dev=dev,kind=kind,passed=info.get('smart_status',{}).get('passed'),
                          temp=info.get('temperature',{}).get('current'),used=health.get('percentage_used'),
                          errors=health.get('media_errors'),hours=info.get('power_on_time',{}).get('hours'),
                          bytes=info.get('user_capacity',{}).get('bytes')))
    return devices


def varint(number):
    result = bytearray()
    while number > 127:
        result.append((number & 127)|128)
        number >>= 7
    return bytes(result)+bytes([number])


def minecraft():
    """Java Edition server-list status request (Forge 1.12.2, protocol 340)."""
    host,port = MINECRAFT
    address = host.encode()
    packet = b'\x00'+varint(340)+varint(len(address))+address+struct.pack('>H',port)+b'\x01'
    with socket.create_connection(MINECRAFT, timeout=3) as client:
        client.sendall(varint(len(packet))+packet+b'\x01\x00')
        deadline = time.monotonic()+4
        def exact(size):
            if size > 262144:
                raise ValueError('Zu große Statusantwort.')
            data = bytearray()
            while len(data)<size:
                if time.monotonic()>deadline:
                    raise TimeoutError()
                part = client.recv(size-len(data))
                if not part:
                    raise OSError()
                data.extend(part)
            return bytes(data)
        def readint():
            value = 0
            for shift in range(0,35,7):
                byte = exact(1)[0]
                value |= (byte & 127) << shift
                if byte<128:
                    return value
            raise ValueError('Ungültige Statusantwort.')
        if readint()>262144 or readint()!=0:
            raise ValueError('Minecraft-Status nicht lesbar.')
        response = json.loads(exact(readint()))
    players = response.get('players',{})
    return dict(online=True,players=players.get('online'),maximum=players.get('max'),
                version=response.get('version',{}).get('name'),mods=len(response.get('modinfo',{}).get('modList',[])))
