'use strict';
// Reborn Control Center. Privileged requests are bound to the local PVE origin.
window.RebornSuite = function ({
  root,app,$,demo,esc,icon,glyph,api,active,guest,name,label,badge,format,percent,gib,clock,
  empty,notice,openConsole,navigate,render,readPref,setPref,image,state,updateAlerts
}) {
  const origin = 'https://10.10.10.194:8006';
  const privileged = () => demo || (location.origin===origin && state().user==='root@pam');
  const owns = page => ['hardware','backup','games','files','jobs'].includes(page);
  const keepPage = page => editing || ['hardware','games','files','jobs','settings','backup'].includes(page);
  const loading = `<div class="loading" role="status"><img alt="" src="${image('sigil')}">Daten werden geladen …</div>`;
  const days = ['Mo','Di','Mi','Do','Fr','Sa','So'];
  const actionLabels = {start:'Starten',shutdown:'Herunterfahren',stop:'Stoppen',restart:'Neu starten'};
  const btn = (key,title,style='',attrs='')=>`<button type="button" class="${style}" data-cmd="${key}" ${attrs}>${title}</button>`;
  const head = (title,extra='')=>`<header><h2>${title}</h2>${extra}</header>`;
  const date = stamp => new Date(stamp*1000).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'});
  const fail = err => `<p class="empty fault" role="alert">${esc(err.message)}</p>`;
  const hardwareLink = '<a href="https://10.10.10.194:8444/" target="_blank" rel="noopener">Dienst öffnen ↗</a>';
  const showError = err => {
    notice(err.message);
    $('main').scrollTop = 0;
    app.scrollTop = 0;
  };
  let editing=false, timer, epoch=0, dirty=false;

  async function agent(route,data={}) {
    if (demo) return demo.agent(route,data);
    if (!privileged() || window.Proxmox?.UserName!==state().user || !window.Proxmox.CSRFPreventionToken)
      throw Error('Über 10.10.10.194:8006 als root@pam anmelden.');
    let response;
    try {
      response = await fetch('https://10.10.10.194:8444/'+route,{
        method:'POST',credentials:'include',redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json',CSRFPreventionToken:window.Proxmox.CSRFPreventionToken},
        signal:AbortSignal.timeout(35000),body:JSON.stringify(data)
      });
    } catch {
      throw Error('Reborn-Dienst nicht erreichbar. HTTPS-Zertifikat und Port 8444 prüfen.');
    }
    const result = await response.json();
    if (!response.ok) throw Error(result.error||`Dienst: HTTP ${response.status}`);
    return result;
  }

  // Widgets stay in DOM order for keyboard and touch navigation.
  const titles = {host:'Server',load:'Auslastung',network:'Netzwerk',guests:'Gäste',drives:'Speicher',activity:'Aufgaben & Hinweise'};
  const defaults = Object.keys(titles);
  const stored = readPref('widgets')?.split(',')||[];
  let order = [...new Set([...stored.filter(id=>defaults.includes(id)),...defaults])];
  function widgets(panels) {
    if (privileged() && state().node==='pve') panels.host=`<div class="host-group">${panels.host}
      <button id="health-strip" data-page="hardware">${summaryHTML(readings)}</button></div>`;
    return `<div class="widgets${editing?' arranging':''}">${editing?`<div class="controls wide">
      ${btn('finish','Fertig','primary')}${btn('default-layout','Standardlayout')}<small>Ziehen oder mit den Pfeilen verschieben</small></div>`:''}
      ${order.map((id,i)=>`<div class="widget ${['host','activity'].includes(id)?'wide':''}" data-widget="${id}">
        ${editing?`<div class="handle" draggable="true">${icon('layout')}<b>${titles[id]}</b>
          ${btn('raise',icon('up'),'square',`aria-label="${titles[id]} nach vorn" ${i?'':'disabled'}`)}
          ${btn('lower',icon('down'),'square',`aria-label="${titles[id]} nach hinten" ${i===order.length-1?'disabled':''}`)}</div>`:''}
        ${panels[id]}</div>`).join('')}</div>`;
  }
  function move(id,to) {
    if (!editing || !order.includes(id) || to<0 || to>=order.length) return;
    order.splice(to,0,order.splice(order.indexOf(id),1)[0]);
    setPref('widgets',order);
    render();
  }
  let dragged;
  root.addEventListener('dragstart',e=>{
    if (!e.target.closest('.handle')) return;
    dragged=e.target.closest('.widget').dataset.widget;
    e.dataTransfer.setData('text/plain',dragged);
  });
  root.addEventListener('dragover',e=>{
    if (dragged && e.target.closest('.widget')) e.preventDefault();
  });
  root.addEventListener('drop',e=>{
    const target=e.target.closest('.widget');
    if (!target || !dragged) return;
    e.preventDefault();
    move(dragged,order.indexOf(target.dataset.widget));
    dragged=null;
  });
  root.addEventListener('dragend',()=>{ dragged=null; });
  $('#layout').onclick=()=>{ editing=!editing; render(); };
  $('#full').onclick=async()=>{
    try {
      if (app.classList.contains('monitor-mode')) {
        app.classList.remove('monitor-mode');
        if (document.fullscreenElement) await document.exitFullscreen();
      } else {
        if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
        app.classList.add('monitor-mode');
      }
    } catch { app.classList.add('monitor-mode'); }
  };
  document.addEventListener('fullscreenchange',()=>{
    if (!document.fullscreenElement) app.classList.remove('monitor-mode');
  });
  function guestIcon(r) {
    const key=name(r).toLowerCase();
    const match=[
      [/minecraft|^mc[-.]|stoneblock/,'Minecraft','M3 5h18v14H3z M3 10h4v2h4V9h5v2h5 M6 16h1m5-2h1m3 2h2'],
      [/mysql|maria|postgres|sql/,'Datenbank','M4 6a8 3 0 1 1 16 0 8 3 0 0 1-16 0 M4 6v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0'],
      [/docker|portainer/,'Docker','M2 12h16l4-3q-2 12-14 10-5-1-6-7zM5 8h3v4H5zm4 0h3v4H9zm4 0h3v4h-3zM9 4h3v4H9z'],
      [/xbox|game|steam/,'Gaming','M8 6h8q4 0 5 7l1 5q-1 4-6-2H8q-5 6-6 2l1-5q1-7 5-7z M6 11h4m-2-2v4m7-1h.1m2-2h.1'],
      [/network|adguard|dns/,'Netzwerk','M9 2h6v6H9z M2 16h6v6H2z M16 16h6v6h-6z M12 8v4 M5 16v-4h14v4'],
    ].find(([re])=>re.test(key));
    return match?`<i class="glyph service" title="${match[1]}"><svg viewBox="0 0 24 24"><path d="${match[2]}"/></svg></i>`:glyph(r.type);
  }

  // T420 model: the chassis faces are live controls, including when rotated by touch.
  const piece = (key,title,content)=>`<button data-part="${key}" aria-label="${title}" title="${title}">${content}</button>`;
  function model() {
    return `<section class="model">${head('PowerEdge T420',`<small>3D · Drehen</small>`)}
      <div class="stage">
        <div class="tower">
          <div class="face front"><b>POWEREDGE</b><i></i><i></i><div class="led"></div>
            ${piece('drives','Laufwerke','<span></span>'.repeat(8))}<small>T420</small></div>
          <div class="face right"><div class="board">${piece('cpu','Prozessoren','<b>CPU 1</b><b>CPU 2</b>')}
            ${piece('ram','Arbeitsspeicher','<i></i>'.repeat(8))}
            ${piece('fan','Systemlüfter',icon('fan'))}</div><small>DELL · T420</small></div>
          <div class="face back">${piece('psu','Netzteile','<b>PS1</b><b>PS2</b>')}
            ${piece('fan','Systemlüfter',icon('fan'))}<i></i><i></i><i></i><i></i></div>
          <div class="face left"><img alt="" src="${image('sigil')}"></div>
          <div class="face roof"></div><div class="face base"></div>
        </div>
      </div>
      <div class="rotate"><input id="rotate" aria-label="Gehäuse drehen" type="range" min="-180" max="180" value="-40"></div>
      <div class="component" id="component"></div></section>`;
  }
  let part='cpu', angle=-40, readings;
  const unit=(v,suffix)=>Number.isFinite(v)?format(v)+' '+suffix:'–';
  const pairs=(items,suffix)=>Object.entries(items||{}).map(([k,v])=>`${k}: ${unit(v,suffix)}`).join(' · ');
  const cpuTemps=r=>Object.entries(r?.temps||{}).filter(([k])=>/cpu/i.test(k));
  function alerts() {
    const r=readings;
    if (!r || !privileged()) return [];
    const warnings=[];
    if (r.error) warnings.push(r.error);
    if (r.stamp && Date.now()/1000-r.stamp>180) warnings.push('Sensordaten älter als drei Minuten.');
    for (const [k,v] of cpuTemps(r)) if (v>=r.temp) warnings.push(`${k} · ${unit(v,'°C')}`);
    for (const d of r.disks||[]) if (d.passed===false) warnings.push(`SMART-Fehler · ${d.name}`);
    for (const [k,v] of Object.entries(r.psus||{})) if (v.state && v.state.toLowerCase()!=='ok') warnings.push(`${k} · ${v.state}`);
    return warnings.map(text=>({title:'Hardware · T420',text,page:'hardware'}));
  }
  function summaryHTML(r) {
    if (!r?.stamp) return `${icon('hardware')} Sensoren ${r?.error?'nicht erreichbar':'werden geladen …'}`;
    const fans=Object.values(r.fans||{});
    const drives=(r.disks||[]).filter(d=>d.passed!=null);
    return [
      ['power','Leistung',unit(r.watts,'W')],
      ...cpuTemps(r).slice(0,2).map(([key,v])=>['cpu',key,unit(v,'°C')]),
      ['fan','Lüfter',unit(fans[0],'U/min')],
      ['storage','SMART',drives.length?`${drives.filter(d=>d.passed).length} / ${drives.length} OK`:'–'],
    ].map(([glyph,title,value])=>`<span>${icon(glyph)}<small>${esc(title)}</small><b>${esc(value)}</b></span>`).join('')+icon('next');
  }
  function component() {
    if (!$('#component') || !readings) return;
    const r=readings, host=state().rows.find(x=>x.type==='node' && x.node==='pve');
    const details={
      cpu:['Prozessoren',pairs(Object.fromEntries(cpuTemps(r)),'°C')],ram:['Arbeitsspeicher',`${gib(host?.mem)} von ${gib(host?.maxmem)} belegt`],
      fan:['Kühlung',pairs(r.fans,'U/min')],drives:['Laufwerke',r.disks?.map(d=>d.name).join(' · ')],
      psu:['Netzteile',Object.entries(r.psus||{}).map(([k,v])=>`${k} · ${unit(v.volts,'V')} · ${v.state||'–'}`).join(' / ')]
    }[part];
    $('#component').innerHTML=`<b>${details[0]}</b><small>${esc(details[1]||'Keine Messwerte')}</small>`;
    root.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.part===part)));
  }
  function rotate(deg) {
    angle=Math.max(-180,Math.min(180,deg));
    $('.tower').style.setProperty('--yaw',angle+'deg');
    $('#rotate').value=angle;
  }
  function bindModel() {
    const stage=$('.stage');
    rotate(angle);
    $('#rotate').oninput=e=>rotate(+e.target.value);
    let start;
    stage.onpointerdown=e=>{ start=[e.clientX,angle]; };
    stage.onpointermove=e=>{
      if (!start || Math.abs(e.clientX-start[0])<4) return;
      stage.setPointerCapture(e.pointerId);
      rotate(Math.round(start[1]+(e.clientX-start[0])*.85));
    };
    stage.onpointercancel=stage.onpointerup=stage.onpointerleave=()=>{ start=null; };
  }
  function sensorHTML(r) {
    const row=(key,k,v,cls='')=>`<div class="sensor ${cls}">${icon(key)}<span>${esc(k)}</span><b>${esc(v)}</b></div>`;
    return `${head('Sensoren',`<small>${r.stamp?'Stand '+clock(r.stamp):'Erste Messung …'}</small>`)}
      ${r.error?empty(r.error):''}<div class="watts">${icon('power')}<strong>${unit(r.watts,'W')}</strong>
      <small>${esc(r.source)}</small></div>
      ${Object.entries(r.temps||{}).map(([k,v])=>row('cpu',k,unit(v,'°C'),v>=r.temp?'fault':'')).join('')}
      ${Object.entries(r.fans||{}).map(([k,v])=>row('fan',k,unit(v,'U/min'),v>0?'spinning':'')).join('')}
      ${Object.entries(r.psus||{}).map(([k,v])=>row('power',k,`${unit(v.volts,'V')} · ${v.state||v.detail||'–'}`,
        v.state?.toLowerCase()==='ok'?'good':'')).join('')}`;
  }
  function energyHTML(r) {
    const price=kwh=>r.tariff==null?'–':(kwh*r.tariff).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
    return `${head('Stromverbrauch',`<button data-page="settings" class="link">${r.tariff==null?'Tarif eintragen':format(r.tariff,4)+' €/kWh'} ${icon('next')}</button>`)}
      <div class="energy"><small>Zeitraum</small><small>Erfasst</small><small>Kosten</small><small>Prognose</small>
      ${(r.energy||[]).map(([kwh,secs],i)=>`<b>${['Heute','Monat','Jahr'][i]}</b><div>${format(kwh,3)} kWh<small>${format(secs/3600,2)} h</small></div>
        <span>${secs?price(kwh):'–'}</span><b>${Number.isFinite(r.watts)?price(r.watts*[24,720,8760][i]/1000):'–'}</b>`).join('')}</div>
      <small class="note">Erfasst aus Messintervallen. Prognose bei aktueller Leistung für 24 Stunden, 30 und 365 Tage.</small>`;
  }
  function heatHTML(r) {
    return `${head('CPU-Auslastung',`<small>${r.cores.length} logische CPUs</small>`)}
      <div class="heat">${r.cores.map((v,i)=>`<div title="CPU ${i}: ${percent(v)}" style="--heat:${Math.round(100*(v||0))}%">
        <small>CPU ${i}</small><b>${Number.isFinite(v)?format(v*100,0)+' %':'–'}</b></div>`).join('')}</div>`;
  }
  function diskHTML(r) {
    return head('Laufwerkszustand','<small>SMART · alle 5 Minuten</small>')+(r.disks?.map(d=>`<div class="disk-data">
      ${glyph('storage')}<div><b>${esc(d.name)}</b><small>${esc(d.kind)} · ${gib(d.bytes)}</small></div>
      <div><small>Temperatur</small>${unit(d.temp>0?d.temp:null,'°C')}</div>
      <div><small>Verschleiß</small>${unit(d.used,'%')}</div><div><small>Betrieb</small>${unit(d.hours,'h')}</div>
      <div><small>Medienfehler</small>${format(d.errors)}</div>
      <span class="badge ${d.passed==null?'':d.passed?'good':'bad'}">${d.passed==null?'Kein SMART':d.passed?'SMART OK':'Prüfen'}</span>
      </div>`).join('')||empty('Keine Laufwerksdaten verfügbar.'));
  }
  function hardware(target) {
    target.innerHTML=`<div class="hardware-grid">${model()}<section id="sensors">${loading}</section>
      <section id="heat">${loading}</section><section id="energy">${loading}</section></div><section id="smart">${loading}</section>`;
    bindModel();
    return async()=>{
      const r=await agent('hardware');
      if (!target.isConnected) return;
      readings=r;
      updateAlerts();
      $('#sensors').innerHTML=sensorHTML(r);
      $('#heat').innerHTML=heatHTML(r);
      $('#energy').innerHTML=energyHTML(r);
      $('#smart').innerHTML=diskHTML(r);
      $('.tower').classList.toggle('running',Object.values(r.fans||{}).some(v=>v>0));
      component();
    };
  }

  function games(target) {
    target.innerHTML=`<section>${head('Minecraft · mc-sb2','<small>CT 102 · Forge</small>')}
      <div id="game-state">${loading}</div><div class="controls inset" id="game-controls"></div></section>
      <section>${head('Konsole',`<div class="controls">${btn('mc-log',icon('down')+' latest.log')}${btn('mc-files','Konfiguration')}${btn('mc-console',icon('console')+' CT-Konsole')}</div>`)}
      <pre id="log" tabindex="0" aria-label="Minecraft-Protokoll"></pre>
      <small class="note">logs/latest.log · bis zu 120 Zeilen · Aktualisierung alle 15 Sekunden</small></section>`;
    return async()=>{
      const r=await agent('game');
      if (!target.isConnected) return;
      $('#game-state').innerHTML=`<div class="game-strip">${[
        ['Status',r.online?'Online':r.container?'Keine Antwort':'CT aus'],['Spieler',r.online?`${r.players??'–'} / ${r.maximum??'–'}`:'–'],
        ['Version',r.version||'–'],['Mods',format(r.mods)]
      ].map(([k,v])=>`<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}</div>`;
      $('#game-controls').innerHTML=['start','restart','stop'].map(key=>btn('game',actionLabels[key],key==='stop'?'danger':'',
        `data-key="${key}" ${!r.container || (r.online&&key==='start')?'disabled':''}`)).join('')+'<small>sb2.service</small>';
      const log=$('#log');
      const bottom=!log.textContent || log.scrollTop+log.clientHeight>=log.scrollHeight-22;
      log.textContent=r.lines?.join('\n')||'Keine Protokollzeilen verfügbar.';
      if (bottom) log.scrollTop=log.scrollHeight;
    };
  }

  async function topology(target) {
    const {rows,node}=state();
    const guests=rows.filter(r=>r.node===node && guest(r));
    const entries=await Promise.all(guests.map(async r=>{
      try {
        const config=demo?{net0:`bridge=vmbr0,ip=10.10.10.${r.vmid}/24`}:await api(`/nodes/${encodeURIComponent(node)}/${r.type}/${+r.vmid}/config`);
        return Object.keys(config).filter(k=>/^net\d+$/.test(k)).map(k=>{
          const params=new URLSearchParams(String(config[k]).replaceAll(',','&'));
          return {r,bridge:params.get('bridge')||'Ohne Bridge',ip:params.get('ip'),port:k,down:params.get('link_down')==='1'};
        });
      } catch { return [{r,bridge:'Konfiguration nicht verfügbar'}]; }
    }));
    const groups=new Map();
    entries.forEach((ports,i)=>{
      for (const p of ports.length?ports:[{r:guests[i],bridge:'Keine Schnittstelle'}]) {
        if (!groups.has(p.bridge)) groups.set(p.bridge,[]);
        groups.get(p.bridge).push(p);
      }
    });
    target.innerHTML=[...groups].map(([bridge,items])=>`<div class="tree">
      <div>${icon('node')}<b>${esc(node)}</b></div><div>${icon('network')}<b>${esc(bridge)}</b></div>
      <div class="leaves">${items.map(({r,ip,port,down})=>`<button data-id="${esc(r.id)}">
      ${guestIcon(r)}<div><b>${esc(name(r))}</b><small>${esc([r.vmid,port,ip].filter(Boolean).join(' · '))}</small></div>
      ${down?'<span class="badge bad">Getrennt</span>':badge(r)}</button>`).join('')}</div></div>`).join('')||empty('Keine Gäste auf diesem Knoten.');
  }

  // Backups use the native Proxmox forms for target validation and progress.
  function nativeWindow(type,options={}) {
    if (demo) return notice('Vorschau · In Proxmox öffnet sich der zugehörige Dialog.');
    const dialog=window.Ext.create(type,options);
    const user=state().user;
    dialog.on('destroy',()=>{
      if (state().user===user && window.Proxmox?.UserName===user && !app.open) {
        render();
        app.showModal();
        $('#open').hidden=true;
      }
    });
    app.close();
    dialog.show();
  }
  async function backups(target) {
    const {node,rows}=state();
    const path='/nodes/'+encodeURIComponent(node)+'/storage';
    const [stores,jobs]=demo?demo.backups:await Promise.all([api(path+'?content=backup'),api('/cluster/backup')]);
    const sources=stores.filter(s=>s.active);
    const guests=rows.filter(r=>r.node===node && guest(r) && !r.template);
    target.innerHTML=`<section>${head('Sicherung erstellen')}
      <div class="controls inset">
      <select aria-label="Gast für Backup" id="backup-guest">${guests.map(r=>`<option value="${esc(r.id)}">${esc(label(r))}</option>`).join('')}</select>
      <select aria-label="Zielspeicher" id="backup-store">${sources.map(s=>`<option>${esc(s.storage)}</option>`).join('')}</select>
      ${btn('backup-now',icon('backup')+' Jetzt sichern …','primary',guests.length&&sources.length?'':'disabled')}</div></section>
      <section>${head('Backup-Zeitpläne',btn('new-backup','+ Zeitplan'))}
      ${jobs.map((j,i)=>`<div class="row"><b>${esc(j.storage)}<small>${esc(j.vmid||j.pool||(j.all?'Alle Gäste':'Auswahl'))}</small></b>
        <span>${esc(j.schedule||'–')}</span><span>${j.enabled?'Aktiv':'Inaktiv'}</span>${btn('edit-backup','Bearbeiten','','data-index="'+i+'"')}</div>`).join('')||empty('Keine Backup-Zeitpläne.')}</section>
      <section>${head('Archive','<small>Wiederherstellung über Proxmox</small>')}<div id="archives">${loading}</div></section>`;
    target.querySelector('[data-cmd=backup-now]').onclick=()=>{
      const g=guests.find(r=>r.id===$('#backup-guest').value);
      nativeWindow('PVE.window.Backup',{nodename:node,vmid:g.vmid,vmtype:g.type,vmname:name(g),storage:$('#backup-store').value});
    };
    target.querySelector('[data-cmd=new-backup]').onclick=()=>nativeWindow('PVE.dc.BackupEdit');
    target.querySelectorAll('[data-cmd=edit-backup]').forEach((el,i)=>el.onclick=()=>nativeWindow('PVE.dc.BackupEdit',{jobid:jobs[i].id}));
    const lists=await Promise.all(stores.map(async s=>{
      const box=document.createElement('div');
      box.innerHTML=`<div class="row">${glyph('storage')}<b>${esc(s.storage)}</b><span>${s.active?gib(s.used)+' von '+gib(s.total):'Inaktiv'}</span></div>`;
      if (s.active) {
        try {
          const archives=demo?s.archives:await api(`${path}/${encodeURIComponent(s.storage)}/content?content=backup`);
          archives.sort((a,b)=>b.ctime-a.ctime);
          const total=archives.reduce((n,a)=>n+(a.size||0),0);
          box.innerHTML+=`<small class="note">${archives.length} Archive · ${gib(total)}</small>`+
            archives.map(a=>`<div class="row"><b>${esc(a.volid)}</b><span>${date(a.ctime)}</span><span>${gib(a.size)}</span>
              ${btn('restore','Wiederherstellen …')}</div>`).join('');
          box.querySelectorAll('[data-cmd=restore]').forEach((el,i)=>{
            const a=archives[i];
            const vmtype=demo?'lxc':window.PVE.Utils.volume_is_qemu_backup(a)?'qemu':window.PVE.Utils.volume_is_lxc_backup(a)?'lxc':null;
            el.disabled=!vmtype;
            el.onclick=()=>nativeWindow('PVE.window.Restore',{nodename:node,vmtype,volid:a.volid,volidText:esc(a.volid),isPBS:s.type==='pbs'});
          });
        } catch (e) { box.innerHTML+=fail(e); }
      }
      return box;
    }));
    target.querySelector('#archives').replaceChildren(...lists);
    if (!lists.length) target.querySelector('#archives').innerHTML=empty('Kein Backup-Speicher sichtbar.');
  }

  const fileSize=n=>n<1024?`${n} B`:n<1048576?`${format(n/1024)} KiB`:`${format(n/1048576)} MiB`;
  let area='exchange', path=[], fileTicket=0;
  const fileRequest=(op,extra={})=>agent('files',{area,path,op,...extra});
  function download(bytes,filename) {
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
    link.download=filename;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  const dataURL=file=>new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('Datei ist nicht lesbar.'));
    reader.readAsDataURL(file);
  });
  const encoded=async file=>{
    if (file.size>8*1024*1024) throw Error('Maximal 8 MiB je Datei.');
    return (await dataURL(file)).split(',')[1];
  };
  function discard() {
    if (dirty && !confirm('Ungespeicherte Datei verwerfen?')) return false;
    dirty=false;
    return true;
  }
  root.addEventListener('click',event=>{
    if (dirty && event.target.closest('button[data-page],#classic,#open') && !discard()) event.stopImmediatePropagation();
  },true);
  app.addEventListener('cancel',e=>{ if (!discard()) e.preventDefault(); });
  window.addEventListener('beforeunload',event=>{
    if (dirty) { event.preventDefault(); event.returnValue=true; }
  });
  async function files(target) {
    const ticket=++fileTicket;
    const current=()=>target.isConnected && fileTicket===ticket;
    const dir=area==='mc'?'/root/SB2':'Austausch';
    target.innerHTML=`<div class="controls">
      ${btn('exchange',icon('files')+' Austausch',area==='exchange'?'primary':'')}
      ${btn('mc-files',icon('games')+' mc-sb2',area==='mc'?'primary':'')}
      ${area==='mc'?'<button data-page="games">Protokoll</button>':''}</div>
      <section>${head(esc([dir,...path].join(' / ')),path.length?btn('parent','↑ Zurück'):'')}
      <div class="controls inset">${btn('upload',icon('up')+' Hochladen')}<input hidden type="file" id="upload">
        ${area==='exchange'?btn('mkdir','+ Ordner'):''}${area==='exchange'||path.length?btn('create','+ Textdatei'):''}
        <small>${area==='mc'?'server.properties und Konfigurationsdateien':'/var/lib/reborn/exchange'} · max. 8 MiB</small></div>
      <div id="entries">${loading}</div></section>`;
    const {entries}=await fileRequest('list');
    if (!current()) return;
    $('#entries').innerHTML=entries.map((f,i)=>`<div class="file-row">
      ${btn(f.folder?'enter':'edit',`${icon(f.folder?'files':'layout')}<b>${esc(f.name)}</b>`,'file-name',`data-at="${i}"`)}
      <small>${f.folder?'Ordner':fileSize(f.size)}</small>
      ${f.folder?'':btn('download',icon('down'),'square',`data-at="${i}" aria-label="Herunterladen: ${esc(f.name)}"`)}</div>`).join('')||empty('Dieser Ordner ist leer.');
    const upload=$('#upload');
    upload.onchange=async()=>{
      const file=upload.files[0];
      if (!file) return;
      try {
        const content=await encoded(file);
        if (!current()) return;
        await fileRequest('write',{name:file.name,content});
        if (current()) await files(target);
      } catch (e) { if (current()) showError(e); }
      finally { upload.value=''; }
    };
    target.onclick=async event=>{
      const b=event.target.closest('button[data-cmd]');
      if (!b || b.disabled || !current()) return;
      const cmd=b.dataset.cmd,entry=entries[b.dataset.at];
      b.disabled=true;
      try {
        if (cmd==='enter' || cmd==='parent') {
          if (entry) path.push(entry.name); else path.pop();
          await files(target);
        } else if (cmd==='upload') upload.click();
        else if (cmd==='mkdir') {
          const folder=prompt('Ordnername');
          if (!folder) return;
          await fileRequest('folder',{name:folder});
          if (current()) await files(target);
        } else if (cmd==='create') {
          const name=prompt('Dateiname mit Endung','Notiz.txt');
          if (name) editor(target,name,'');
        } else if (cmd==='download' || cmd==='edit') {
          const file=await fileRequest('read',{name:entry.name});
          if (!current()) return;
          const bytes=Uint8Array.from(atob(file.content),c=>c.charCodeAt(0));
          if (cmd==='download') {
            download(bytes,entry.name);
          } else {
            let text;
            try { text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes); } catch {}
            if (text==null || text.includes('\0')) throw Error('Nur UTF-8-Text ist bearbeitbar. Bitte herunterladen.');
            editor(target,entry.name,text,file.revision);
          }
        }
      } catch (e) { if (target.isConnected) showError(e); }
      finally { b.disabled=false; }
    };
  }
  function editor(target,filename,text,revision) {
    ++fileTicket;
    target.onclick=null;
    target.innerHTML=`<section>${head(esc(filename),`<small>${area==='mc'?'mc-sb2':'Austausch'} · UTF-8</small>`)}
      <textarea id="editor" spellcheck="false" aria-label="Datei bearbeiten"></textarea>
      <div class="controls inset">${btn('save-file','Speichern','primary')}${btn('cancel-file','Zurück')}
      <small id="file-result" role="status"></small></div></section>`;
    const input=$('#editor'), save=$('[data-cmd=save-file]'), result=$('#file-result');
    const newline=text.includes('\r\n')?'\r\n':'\n';
    input.value=text;
    input.oninput=()=>{ dirty=true; result.textContent='Ungespeichert'; };
    $('[data-cmd=cancel-file]').onclick=()=>{ if (discard()) files(target).catch(showError); };
    save.onclick=async()=>{
      if (area==='mc' && !confirm(`mc-sb2: ${filename} speichern?`)) return;
      save.disabled=input.readOnly=true;
      try {
        const content=await encoded(new Blob([input.value.replaceAll('\n',newline)]));
        if (!input.isConnected) return;
        const res=await fileRequest('write',{name:filename,content,revision});
        if (!input.isConnected) return;
        revision=res.revision;
        dirty=false;
        result.textContent='Gespeichert';
      } catch (e) { result.textContent=e.message; }
      finally { save.disabled=input.readOnly=false; }
    };
    input.focus();
  }

  async function jobs(target) {
    const data=await agent('jobs');
    if (!target.isConnected) return;
    const containers=state().rows.filter(r=>r.node==='pve' && r.type==='lxc' && !r.template);
    target.innerHTML=`<section>${head('Container automatisieren',`<small>Serverzeit ${esc(data.clock)} · ${esc(data.zone)}</small>`)}
      <form class="inset" data-form="schedule">
      <div class="controls"><label>Container<select name="vmid" required>${containers.map(r=>`<option value="${+r.vmid}">${esc(label(r))}</option>`).join('')}</select></label>
      <label>Aktion<select name="action"><option value="start">Starten</option><option value="shutdown">Herunterfahren</option></select></label>
      <label>Uhrzeit<input type="time" required name="time"></label></div>
      <div class="controls weekdays">${days.map((d,i)=>`<label><input type="checkbox" name="days" value="${i}">${d}</label>`).join('')}</div>
      <button class="primary" ${containers.length?'':'disabled'}>Zeitplan aktivieren</button></form></section>
      <section>${head('Aktive Zeitpläne',btn('read-jobs',icon('refresh'),'square','aria-label="Zeitpläne aktualisieren"'))}
      ${data.jobs.map(j=>`<div class="row"><b>${esc(j.name)} · ${+j.vmid}</b><span>${esc(actionLabels[j.action])}</span>
      <span>${esc(j.days.map(i=>days[i]).join(', '))} · ${esc(j.time)}</span>${btn('job-remove','Entfernen','danger',`data-key="${esc(j.id)}"`)}</div>`).join('')||empty('Keine Container-Zeitpläne aktiv.')}</section>
      <section>${head('Dienstprotokoll')}${data.events.map(([stamp,message])=>`<div class="row"><span>${date(stamp)}</span><b>${esc(message)}</b></div>`).join('')||empty('Noch keine Meldungen.')}</section>`;
  }

  function backgroundSettings() {
    return `<h2>Hintergrund</h2><div class="controls">
      ${btn('wallpaper','Bild auswählen')}<input type="file" id="wall-file" accept="image/png,image/jpeg,image/webp" hidden>
      ${btn('wall-clear','Zurücksetzen')}<small>JPG, PNG oder WebP · bis 2 MiB</small></div>`;
  }
  function wallpaper(value) {
    const main=$('main');
    if (/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(value||'')) {
      main.style.backgroundImage=`linear-gradient(#090909a6,#090909cc),url("${value}")`;
      main.style.backgroundSize='cover';
      main.style.backgroundPosition='center';
    } else main.style.removeProperty('background-image');
  }
  wallpaper(readPref('wall'));
  async function settings(target) {
    const prefs=await agent('settings');
    target.innerHTML=`<section>${head('Energie & Temperatur')}
      <form class="controls inset" data-form="prices">
        <label>Strompreis · €/kWh<input type="number" step="0.0001" min="0" max="20" placeholder="Optional" name="tariff" value="${esc(prefs.tariff)}"></label>
        <label>CPU-Warnung · °C<input type="number" required min="40" max="110" name="temp" value="${esc(prefs.temp)}"></label>
        <button>Speichern</button></form></section>
      <section>${head('Discord',`<span class="badge ${prefs.discord?'good':''}">${prefs.discord?'Aktiv':'Aus'}</span>`)}
        <small class="note">Serverstart, CPU- und SMART-Warnungen, Backup-Fehler und Container-Zeitpläne. Die Aktivierung sendet eine Testnachricht.</small>
        <form class="controls inset" data-form="discord" autocomplete="off">
        <label>Webhook-URL<input name="url" type="password" required autocomplete="new-password" placeholder="https://discord.com/api/webhooks/…"></label>
        <button>Testen & aktivieren</button>${prefs.discord?btn('disconnect','Deaktivieren','danger','data-key="discord"'):''}</form></section>
      <section>${head('iDRAC 7',`<span class="badge good">${prefs.idrac?'Redfish':'IPMI lokal'}</span>`)}
        <small class="note">Lokale Sensoren benötigen kein Passwort. Optional: Redfish auf 10.10.10.69 mit einem Lesekonto verbinden.</small>
        <div class="controls inset">${btn('fingerprint','Zertifikat abrufen')}${prefs.idrac?btn('disconnect','Zurück zu IPMI','','data-key="idrac"'):''}</div>
        <div id="enroll"></div></section>`;
  }
  root.addEventListener('submit',async event=>{
    const form=event.target, key=form.dataset.form;
    if (!key) return;
    event.preventDefault();
    const button=form.querySelector('button:not([type=button])');
    if (button.disabled) return;
    const fields=new FormData(form);
    const data=Object.fromEntries(fields);
    button.disabled=true;
    try {
      if (key==='schedule') {
        data.days=fields.getAll('days').map(Number);
        if (!data.days.length) throw Error('Mindestens einen Wochentag auswählen.');
        if (!confirm(`CT ${data.vmid} · ${actionLabels[data.action]} um ${data.time} Uhr (${data.days.map(i=>days[i]).join(', ')}) aktivieren?`)) return;
        await agent('job-add',data);
      } else {
        if (key==='idrac') data.fingerprint=form.dataset.fingerprint;
        await agent(key,data);
      }
      if (!form.isConnected) return;
      form.reset();
      render();
      showError({message:demo?'Vorschau · simuliert.':key==='schedule'?'Zeitplan aktiviert.':'Einstellungen gespeichert.'});
    } catch (err) { if (form.isConnected) showError(err); }
    finally { button.disabled=false; }
  });
  root.addEventListener('click',async event=>{
    const b=event.target.closest('button[data-cmd],button[data-part]');
    if (!b || b.disabled) return;
    const {cmd,key}=b.dataset;
    if (b.dataset.part) { part=b.dataset.part; component(); return; }
    try {
      switch (cmd) {
        case 'raise': case 'lower': {
          const id=b.closest('.widget').dataset.widget;
          move(id,order.indexOf(id)+(cmd==='raise'?-1:1));
          break;
        }
        case 'finish': editing=false; render(); break;
        case 'default-layout': order=defaults.slice(); setPref('widgets',order); render(); break;
        case 'mc-files': case 'exchange':
          area=cmd==='exchange'?'exchange':'mc'; path=[]; navigate('files'); break;
        case 'mc-log': {
          b.disabled=true;
          const file=await fileRequest('read',{area:'mc',path:['logs'],name:'latest.log'});
          if (b.isConnected) download(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)),'latest.log');
          break;
        }
        case 'mc-console': {
          const ct=state().rows.find(r=>r.id==='lxc/102' && name(r)==='mc-sb2');
          if (!ct || !active(ct)) throw Error('mc-sb2 ist nicht aktiv.');
          openConsole(ct); break;
        }
        case 'game':
          if (!confirm(`Minecraft · sb2.service: ${actionLabels[key]}?`)) return;
          b.disabled=true;
          await agent('game-service',{action:key});
          if (b.isConnected) notice('Minecraft: '+actionLabels[key]+' angefordert.');
          break;
        case 'read-jobs': render(); break;
        case 'job-remove':
          if (!confirm('Diesen Zeitplan entfernen?')) return;
          await agent('job-remove',{id:key});
          if (b.isConnected) render();
          break;
        case 'disconnect':
          if (!confirm('Verbindung trennen und gespeicherte Zugangsdaten entfernen?')) return;
          await agent(key,{});
          if (b.isConnected) render();
          break;
        case 'fingerprint': {
          b.disabled=true;
          const {fingerprint}=await agent('fingerprint');
          if (!b.isConnected) return;
          $('#enroll').innerHTML=`<small class="note">SHA-256 · ${esc(fingerprint)}</small>
            <form class="controls inset" data-form="idrac" autocomplete="off" data-fingerprint="${esc(fingerprint)}">
            <label>iDRAC-Benutzer<input required autocomplete="off" name="username"></label>
            <label>Passwort<input required type="password" name="password" autocomplete="new-password"></label>
            <label class="verify"><input type="checkbox" required>Fingerabdruck geprüft</label>
            <button>Prüfen & verbinden</button></form>`;
          break;
        }
        case 'wall-clear': wallpaper(''); setPref('wall',''); break;
        case 'wallpaper': {
          const input=$('#wall-file');
          input.onchange=async()=>{
            const file=input.files[0];
            if (!file) return;
            try {
              if (!['image/jpeg','image/webp','image/png'].includes(file.type) || file.size>2097152)
                throw Error('JPG, PNG oder WebP bis 2 MiB auswählen.');
              const value=await dataURL(file);
              localStorage.setItem('reborn.wall',value);
              wallpaper(value);
            } catch (e) { showError(e); }
            finally { input.value=''; }
          };
          input.click(); break;
        }
      }
    } catch (e) { if (b.isConnected) showError(e); }
    finally { if (['fingerprint','game','mc-log'].includes(cmd)) b.disabled=false; }
  });

  function display() {
    clearTimeout(timer);
    const id=++epoch;
    const {page,detail}=state();
    if (page!=='home'||detail) editing=false;
    $('#layout').setAttribute('aria-pressed',String(editing));
    if (detail) return;
    if (privileged() && ($('#health-strip') || page==='activity')) {
      agent('summary').catch(()=>({error:'Reborn-Dienst nicht erreichbar.'})).then(data=>{
        if (id!==epoch) return;
        readings=data;
        if ($('#health-strip')) $('#health-strip').innerHTML=summaryHTML(data);
        updateAlerts();
      });
    }
    const target=$('#extension')||$('#topology')||$('#integrations');
    if (!target) return;
    const local=!['network','backup'].includes(page);
    if (local && !privileged()) {
      target.innerHTML=empty('Lokale Dienste: über 10.10.10.194:8006 als root@pam anmelden.');
      return;
    }
    const start={hardware,games,network:topology,jobs,settings,files,backup:backups}[page];
    target.innerHTML=loading;
    let update;
    async function run() {
      if (id!==epoch) return;
      try {
        if (!document.hidden) {
          if (!update) update=await start(target);
          if (update) await update();
        }
      } catch (err) {
        if (id!==epoch) return;
        update=null;
        target.innerHTML=`<section>${fail(err)}<div class="controls inset">${btn('read-jobs','Neu laden')}${local?hardwareLink:''}</div></section>`;
      }
      if (id===epoch && (update||document.hidden)) timer=setTimeout(run,page==='hardware'?4000:15000);
    }
    run();
  }
  function reset() {
    clearTimeout(timer);
    ++epoch;
    ++fileTicket;
    dirty=editing=false;
    $('#splash').hidden=true;
    readings=null;
    path=[]; area='exchange';
    $('#extension')?.replaceChildren();
    $('#integrations')?.replaceChildren();
    if (app.classList.contains('monitor-mode') && document.fullscreenElement) document.exitFullscreen().catch(()=>{});
    app.classList.remove('monitor-mode');
  }
  const manualRefresh=()=>!dirty && !$('#editor') && !editing;
  return {owns,keepPage,guestIcon,widgets,backgroundSettings,render:display,reset,manualRefresh,alerts};
};
