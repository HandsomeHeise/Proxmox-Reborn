// Only loaded by the local preview. The installer does not ship this file.
(() => {
  const GiB = 2 ** 30;
  const now = () => Math.floor(Date.now() / 1000);
  const host = {type:'node', id:'node/pve', node:'pve', status:'online', cpu:.187,
    maxcpu:24, mem:26.4*GiB, maxmem:64*GiB, uptime:1217040};
  function guest(type, vmid, name, maxcpu, maxmem, cpu, mem) {
    return {
      type, vmid, name, maxcpu, node:'pve', id:`${type}/${vmid}`, maxmem:maxmem*GiB,
      maxdisk:(type === 'qemu' ? 64 : 16)*GiB, status:mem ? 'running' : 'stopped',
      cpu, mem:mem*GiB, uptime:mem ? vmid*2231 : 0,
    };
  }
  function storage(storage, plugintype, used, total) {
    return {type:'storage', storage, plugintype, node:'pve', id:`storage/pve/${storage}`,
      status:'available', disk:used*GiB, maxdisk:total*GiB};
  }
  const resources = [
    host,
    guest('qemu',100,'Home Assistant',4,8,.124,3.2),
    guest('lxc',101,'Docker',2,4,.087,2.4),
    guest('lxc',102,'mc-sb2',8,12,.16,7.1),
    guest('lxc',103,'AdGuard Home',2,2,.021,.35),
    guest('lxc',104,'Nextcloud',4,6,.062,2.1),
    guest('lxc',105,'MySQL',2,4,0,0),
    storage('local','dir',38,128), storage('local-lvm','lvmthin',612,960),
    storage('backup','nfs',425,1024),
  ];
  const network = [
    {iface:'vmbr0',type:'bridge',active:1,cidr:'10.10.10.194/24',bridge_ports:'eno1'},
    {iface:'eno1',type:'eth',active:1},
    {iface:'eno2',type:'eth',active:0},
  ];
  const tasks = ['vzdump','vzstart','qmstart','qmshutdown'].map((type,i) => ({
    node:'pve', type, id:['100','101','105','102'][i], starttime:now()-380-i*720,
    endtime:now()-340-i*720, status:'OK',
  }));
  function history(resource, period) {
    const step = {hour:60,day:1800,week:7200,month:21600,year:86400}[period];
    const count = {hour:60,day:48,week:84,month:120,year:365}[period];
    const end = now() - now()%step;
    return Array.from({length:count+1},(_,i) => {
      if (resource.status === 'stopped') return {time:end-(count-i)*step};
      const t = i/count*60;
      const wobble = Math.sin(t*7.7) * Math.cos(t*2.7);
      const peak = center => Math.exp(-(((t-center)/2.8)**2));
      const cpu = Math.max(.01,resource.cpu+.06*wobble+.04*Math.sin(t*.85)+.21*peak(11)+.53*peak(33)+.29*peak(49));
      const mem = resource.mem*(.94+.08*Math.sin(t*.2)+.04*wobble+.24*peak(38));
      return {time:end-(count-i)*step, cpu, mem, memused:mem, memtotal:resource.maxmem, maxmem:resource.maxmem,
        netin:cpu*21e6, netout:cpu*4e6+peak(20)*7e6};
    });
  }
  function power(resource, action) {
    const running = ['start','reboot'].includes(action);
    Object.assign(resource,{status:running?'running':'stopped',cpu:running ? .015 : 0,
      mem:running ? .1*resource.maxmem : 0,uptime:running?1:0});
    const prefix = resource.type === 'lxc' ? 'vz' : 'qm';
    tasks.unshift({node:resource.node, id:resource.vmid, type:prefix+action, status:'OK',starttime:now(),endtime:now()});
  }
  const backups=[[{storage:'backup',active:1,used:425*GiB,total:1024*GiB,archives:[
    {volid:'backup:backup/vzdump-lxc-102.tar.zst',ctime:now()-10000,size:5.7*GiB}
  ]}],[{storage:'backup',vmid:'101, 102',schedule:'02:00',enabled:1}]];
  const folders=new Map([
    ['exchange',new Map([['Willkommen.txt',btoa('Reborn Control Center')]])],
    ['mc',new Map([['config',null],['server.properties',btoa('server-port=25565\nmax-players=20')]])],
    ['mc/logs',new Map([['latest.log',btoa('[Server thread/INFO] Starting Minecraft server version 1.12.2')]])],
    ['mc/config',new Map([['forge.cfg',btoa('# Vorschau')]])]
  ]);
  const prefs={tariff:.31,temp:80},jobs=[];
  let online=true;
  async function agent(route,data) {
    switch (route) {
      case 'summary': case 'hardware': return {
        temps:{'CPU 1':35,'CPU 2':37,'Inlet Temp':21},fans:{'Sys Fan1':960},
        psus:{'PSU 1':{volts:228,state:'ok'},'PSU 2':{volts:228,state:'ok'}},
        source:'iDRAC 7 · IPMI lokal',watts:84,stamp:now(),energy:[[1.4,61000],[19.1,806000],[107.6,4420000]],
        cores:Array.from({length:24},(_,i)=>(i*31%97)/125),...prefs,
        disks:[{name:'SanDisk SSD PLUS',kind:'SATA',bytes:240e9,temp:23,hours:200,passed:true},
          {name:'Samsung NVMe',kind:'NVMe',bytes:512e9,temp:49,hours:518,passed:true,used:0,errors:0}]
      };
      case 'game': return {container:true,online,version:'1.12.2',players:2,maximum:20,mods:239,
        lines:['[Server thread/INFO] Starting Minecraft server version 1.12.2','[Server thread/INFO] Done!']};
      case 'game-service': online=data.action!=='stop'; break;
      case 'settings': return prefs;
      case 'prices': Object.assign(prefs,{temp:+data.temp,tariff:+data.tariff}); break;
      case 'fingerprint': return {fingerprint:'Vorschau · keine Verbindung'};
      case 'discord': prefs.discord=!!data.url; break;
      case 'idrac': prefs.idrac=!!data.username; break;
      case 'jobs': return {jobs,events:[],clock:'12:00',zone:'MEZ'};
      case 'job-add': jobs.push({...data,id:String(Date.now()),name:resources.find(r=>r.vmid===+data.vmid).name}); break;
      case 'job-remove': jobs.splice(jobs.findIndex(j=>j.id===data.id),1); break;
      case 'files': {
        const key=[data.area,...data.path].join('/');
        const items=folders.get(key);
        const value=items.get(data.name);
        if (data.op==='list') return {entries:[...items].map(([name,v])=>({name,folder:v===null,size:v?atob(v).length:0}))};
        if (data.op==='read') return {content:value,revision:'demo'};
        if (items.has(data.name)&&!data.revision) throw Error('Datei existiert bereits.');
        if (data.op==='folder') folders.set(key+'/'+data.name,new Map());
        items.set(data.name,data.op==='folder'?null:data.content);
        return {revision:'demo'};
      }
    }
    return {ok:true};
  }
  window.rebornDemo = {resources,network,tasks,history,power,agent,backups};
})();
