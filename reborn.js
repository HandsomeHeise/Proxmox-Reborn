(() => {
  'use strict';
  const demo = location.protocol === 'file:' && window.rebornDemo;
  if (!demo && (location.pathname !== '/' || location.search || window !== top)) return;
  if (document.getElementById('pve-reborn')) return;

  const mount = document.createElement('div');
  mount.id = 'pve-reborn';
  document.body.append(mount);
  const root = mount.attachShadow({mode:'open'});
  const $ = selector => root.querySelector(selector);
  const asset = name => `/pve2/css/reborn-${name}.css?v=1.0.1`;
  const image = name => demo ? `./${name}.svg` : `/pve2/images/reborn-${name}.svg?v=1.0`;

  const icons = {
    logo:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
    home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    node:'M3 3h18v7H3z M3 14h18v7H3z M6 6.5h2 M6 17.5h2',
    qemu:'M2 4h20v13H2z M12 17v4 M7 21h10',
    lxc:'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
    storage:'M4 6a8 3.5 0 1 0 16 0 8 3.5 0 1 0-16 0 M4 6v12a8 3.5 0 0 0 16 0V6 M4 12a8 3.5 0 0 0 16 0',
    network:'M9 2h6v6H9z M2 16h6v6H2z M16 16h6v6h-6z M12 8v4 M5 16v-4h14v4',
    activity:'M2 12h5l3-9 4 18 3-9h5',
    settings:'M3 6h3m5 0h10 M3 18h10m5 0h3 M6 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0 M13 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
    cpu:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3 M9 19v3m6-3v3 M2 9h3m-3 6h3 M19 9h3m-3 6h3',
    ram:'M2 5h20v13H2z M6 9v4m4-4v4m4-4v4m4-4v4 M6 18v2m4-2v2m4-2v2m4-2v2',
    refresh:'M20 10a8 8 0 1 0-2 8 M20 4v6h-6',
    external:'M14 3h7v7 M21 3L10 14 M10 5H4v15h15v-6',
    next:'M9 6l6 6-6 6', back:'M20 12H4 M10 6l-6 6 6 6',
    console:'M3 4h18v16H3z M7 9l3 3-3 3 M13 15h4',
    close:'M6 6l12 12M6 18L18 6', start:'M6 4l13 8-13 8z',
    power:'M12 2v10 M6 5a9 9 0 1 0 12 0', stop:'M5 5h14v14H5z',
    bell:'M5 10a7 7 0 1 1 14 0v4l2 3H3l2-3z M10 20q2 3 4 0',
    search:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M15 15l6 6',
    time:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M12 7v5l3 2',
    alert:'M12 3l10 18H2z M12 9v5m0 3v.2',
    ok:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M8 12l3 3 6-7',
    down:'M12 3v16m-6-6 6 6 6-6', up:'M12 21V5m-6 6 6-6 6 6',
    user:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M4 21a8 7 0 0 1 16 0',
    hardware:'M5 2h14v20H5z M8 6h8 M8 9h8 M12 14a2 2 0 1 0 .1 0',
    backup:'M3 10a9 9 0 1 1 2 8 M3 4v6h6 M12 7v5l3 2',
    files:'M2 5h8l2 3h10v12H2z',
    games:'M8 6h8q4 0 5 7l1 5q-1 4-6-2H8q-5 6-6 2l1-5q1-7 5-7z M6 11h4m-2-2v4m7-1h.1m2-2h.1',
    jobs:'M3 5h18v16H3z M7 3v4m10-4v4M3 10h18m-14 5 3 3 6-6',
    expand:'M3 9V3h6 M15 3h6v6M3 15v6h6m6 0h6v-6',
    layout:'M3 4h18v16H3z M3 10h18 M12 10v10',
    fan:'M12 9c-9 0-5-9 0-7 3 1 1 4 0 7zm3 3c0-9 9-5 7 0-1 3-4 1-7 0zm-3 3c9 0 5 9 0 7-3-1-1-4 0-7zm-3-3c0 9-9 5-7 0 1-3 4-1 7 0z',
  };
  const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c => (
    {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pages = {home:'Übersicht', node:'Knoten', qemu:'Virtuelle Maschinen', lxc:'Container',
    storage:'Speicher', network:'Netzwerk', activity:'Aktivitäten', settings:'Einstellungen',
    hardware:'Hardware', backup:'Backups', games:'Spielserver', files:'Dateien', jobs:'Zeitpläne'};
  const colors = {gold:['Orokin-Gold','#e6c581'],pearl:['Perlmutt','#e8e1cf'],jade:['Jade','#74daca'],violet:['Amethyst','#c3aae7']};
  const refreshRates = [15,30,60];
  const readPref = key => {
    try { return localStorage.getItem('reborn.'+key); } catch { return null; }
  };
  let color = readPref('accent'), rate = Number(readPref('rate'));
  let diskLimit = Number(readPref('diskLimit'));
  if (![75,80,85,90].includes(diskLimit)) diskLimit = 85;
  if (!Object.hasOwn(colors,color)) color = 'gold';
  if (!refreshRates.includes(rate)) rate = 15;
  function setPref(key,value) {
    try { localStorage.setItem('reborn.'+key,value); } catch { /* session only */ }
  }
  // Use PVE's own widget theme as the base, even on a light OS desktop.
  function stylesheet(href) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = href;
    document.head.append(sheet);
    return sheet;
  }
  let classic = readPref('classic')!=='original';
  let darkBase,classicStyle;
  if (!demo) {
    const base = document.querySelector('link[href*="/pwt/themes/theme-proxmox-dark.css"]');
    if (!base || base.media) darkBase = stylesheet(base?.href || '/pwt/themes/theme-proxmox-dark.css');
    classicStyle = stylesheet(asset('classic'));
    stylesheet(asset('login'));
  }
  function applyTheme() {
    mount.style.setProperty('--rb-accent',colors[color][1]);
    if (demo) return;
    document.documentElement.style.setProperty('--rb-accent',colors[color][1]);
    if (darkBase) darkBase.disabled = !classic;
    classicStyle.disabled = !classic;
  }
  const nav = keys => keys.map(key => `<button data-page="${key}">${icon(key)}${pages[key]}</button>`).join('');
  root.innerHTML = `
    <style>
      /* Cover Ext's floating windows even before the external styles arrive. */
      #splash:not([hidden]) { position:fixed; inset:0; z-index:2147483647; background-color:#090909 }
    </style>
    <link rel="stylesheet" href="${demo?'./dashboard.css':asset('dashboard')}">
    <link rel="stylesheet" href="${demo?'./control.css':asset('control')}">
    <div id="splash" hidden role="status" aria-label="Reborn wird geladen"><img src="${image('sigil')}" alt="">REBORN</div>
    <button id="open" hidden><img src="${image('sigil')}" alt="">Reborn</button>
    <dialog id="app" aria-label="Proxmox Reborn">
      <aside>
        <div class="brand"><img src="${image('sigil')}" alt=""><div>Reborn<small>Proxmox VE</small></div></div>
        <nav aria-label="Navigation">
          <small>Infrastruktur</small>${nav(['home','hardware','node','qemu','lxc','storage','network'])}
          <small>Verwaltung</small>${nav(['games','files','backup','jobs'])}
          <small>System</small>${nav(['activity','settings'])}
        </nav>
        <div class="bottom">
          <div class="account">${icon('user')}<div><b id="identity"></b><small>Reborn · 1.0.1</small></div></div>
          <button id="classic">${icon('external')}Proxmox öffnen</button>
        </div>
      </aside>
      <main>
        <header class="top">
          <h1 tabindex="-1" autofocus></h1>
          <span id="sync" role="status"></span>
          <select id="nodes" aria-label="Knoten wählen"></select>
          <button class="square" id="layout" title="Widgets verschieben" aria-label="Widgets verschieben">${icon('layout')}</button>
          <button class="square" id="full" title="Vollbild" aria-label="Vollbild">${icon('expand')}</button>
          <button class="square" id="refresh" title="Aktualisieren" aria-label="Aktualisieren">${icon('refresh')}</button>
          <button class="square" data-page="activity" title="Hinweise und Aufgaben" aria-label="Aktivitäten öffnen">${icon('bell')}<i id="count" hidden></i></button>
          <svg class="filigree" viewBox="0 0 220 26" aria-hidden="true">
            <defs><g id="vine">
              <path d="M1 13C46 13 77 9 94 18Q102 22 107 17 M25 13Q75 12 86 8Q98 4 105 13"/>
              <path d="M75 13Q93 10 101 15Q94 11 75 13ZM95 6Q103 7 110 0Q106 9 95 6Z" fill="currentColor"/>
              <path d="M48 13l4-2 4 2-4 2z" fill="#caa967"/>
            </g></defs>
            <use href="#vine"/><use href="#vine" transform="translate(220 0) scale(-1 1)"/>
          </svg>
        </header>
        <div id="warning" role="alert" hidden></div>
        <div id="notice" role="status" hidden></div>
        <div id="content"></div>
        <footer></footer>
      </main>
    </dialog>
    <dialog id="viewer" aria-label="Webkonsole">
      <header><h2>Terminals</h2><a target="_blank" rel="noopener">Neuer Tab ${icon('external')}</a>
        <button class="square" data-close aria-label="Schließen">${icon('close')}</button></header>
      <div id="terminals"></div>
      <div id="screen"></div>
    </dialog>`;
  const app = $('#app'), viewer = $('#viewer');
  applyTheme();
  const states = {running:'Läuft', online:'Online', available:'Verfügbar', stopped:'Gestoppt',
    offline:'Offline', paused:'Pausiert', unknown:'Unbekannt'};
  const guest = r => r.type === 'qemu' || r.type === 'lxc';
  const active = r => ['running','online','available'].includes(r.status);
  const name = r => r.name || r.storage || (r.type === 'node' ? r.node : r.id);
  const typeLabel = r => r.type === 'qemu' ? 'VM' : 'LXC';
  const label = r => !guest(r) ? name(r) : `${typeLabel(r)} ${r.vmid} · ${name(r)}`;
  const format = (v,places=1) => Number.isFinite(v) ? v.toLocaleString('de-DE',{maximumFractionDigits:places}) : '–';
  const percent = n => Number.isFinite(n) ? format(100*n)+' %' : '–';
  const gib = n => Number.isFinite(n) ? format(n/2**30)+' GiB' : '–';
  const ratio = (used,total) => Number.isFinite(used) && total>0 ? used/total : NaN;
  const clock = stamp => new Date(stamp*1000).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
  const uptime = n => n>0 ? `${Math.floor(n/86400)} T ${Math.floor(n/3600)%24} Std. ${Math.floor(n/60)%60} Min.` : '–';
  const speed = n => !Number.isFinite(n) ? '–' : n>=2**20 ? `${format(n/2**20)} MiB/s` :
    n>=1024 ? `${format(n/1024)} KiB/s` : `${format(n,0)} B/s`;
  const badge = r => `<span class="badge ${active(r)?'good':''}">${esc(r.template?'Vorlage':states[r.status] || r.status || 'Unbekannt')}</span>`;
  const empty = text => `<p class="empty">${esc(text)}</p>`;
  const meter = (n,title) => Number.isFinite(n)
    ? `<progress aria-label="${esc(title)}" max="1" value="${Math.min(1,Math.max(0,n))}"></progress>` : '';
  const glyph = key => `<i class="glyph ${key}">${icon(key)}</i>`;
  const currentUser = () => demo ? 'demo' : window.Proxmox?.LoggedOut ? '' : (window.Proxmox?.UserName || '');
  let page = 'home', node = '', detail = '', period = 'hour', query = '';
  let rows = [], pending = '', user = '', offline = false, autoOpen = !location.hash || location.hash==='#v1:0:18:4:::::::';
  let generation = 0, session = 0, fetching = false, lastFetch = 0;
  let latestTasks = null, lastHistory = null, loadHidden = -1, networkHidden = -1;
  const scoped = () => rows.filter(r => r.node === node);
  const selected = () => rows.find(r => r.id === detail);
  const currentHost = () => rows.find(r => r.type === 'node' && r.node === node);
  const nodePath = r => `/nodes/${encodeURIComponent(r.node)}`;
  const path = r => nodePath(r)+(guest(r)?`/${r.type}/${Number(r.vmid)}`:'');

  async function api(endpoint,method='GET') {
    if (demo || !user || user !== currentUser()) throw Error('Keine aktive Sitzung.');
    const headers = {};
    if (method === 'POST') {
      const csrf = window.Proxmox?.CSRFPreventionToken;
      if (!csrf) throw Error('Sitzung erneuern und erneut versuchen.');
      headers.CSRFPreventionToken = csrf;
    }
    const res = await fetch('/api2/json'+endpoint, {
      method,headers,cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(12000),
    });
    if (res.status === 401) {
      reset();
      throw Error('Sitzung abgelaufen.');
    }
    if (res.status === 403) throw Error('Keine Berechtigung.');
    if (!res.ok) throw Error(`Proxmox: HTTP ${res.status}`);
    return (await res.json()).data;
  }

  function metrics(r,guests) {
    const running = guests.filter(active).length;
    const ram = ratio(r?.mem,r?.maxmem);
    const third = guest(r || {})
      ? ['storage','Festplatte',gib(r.maxdisk),'zugewiesen',NaN]
      : ['logo','Aktive Gäste',`${running} / ${guests.length}`,`${guests.filter(g=>g.type==='qemu').length} VMs · ${guests.filter(g=>g.type==='lxc').length} LXC`,ratio(running,guests.length)];
    return `<div class="metrics">${[
      ['cpu','CPU-Auslastung',percent(r?.cpu),`${r?.maxcpu ?? '–'} ${guest(r || {})?'vCPUs':'logische CPUs'}`,r?.cpu],
      ['ram','Arbeitsspeicher',gib(r?.mem),`von ${gib(r?.maxmem)}`,ram],
      third,
    ].map(([key,title,value,sub,n])=>`<article class="metric ${key}">
      <div>${icon(key)}${title}</div><div><strong>${esc(value)}</strong><small>${esc(sub)}</small></div>${meter(n,title)}
    </article>`).join('')}</div>`;
  }
  function overview(host,items) {
    const guests = items.filter(g=>!g.template), running = guests.filter(active).length;
    const ratioOn = ratio(running,guests.length);
    const model = host?.node==='pve' ? 'PowerEdge T420' : host?.node || 'Kein Knoten';
    const picture = host?.node==='pve' ? 't420':'sigil';
    return `<div class="overview">
      <button class="machine" data-id="${esc(host?.id)}" ${host?'':'disabled'}>
        <img src="${image(picture)}" alt="">
        <span>${host?badge(host):''}<strong>${esc(model)}</strong>
          <small title="Laufzeit">${icon('time')}${uptime(host?.uptime)}</small>
          <span class="more">Hardware ansehen ${icon('next')}</span>
        </span>
      </button>
      <article class="kpi"><div>${icon('cpu')}CPU</div><strong>${percent(host?.cpu)}</strong>
        <small>${esc(host?.maxcpu ?? '–')} logische CPUs</small><div class="spark" id="cpuTrend"></div></article>
      <article class="kpi ram"><div>${icon('ram')}Arbeitsspeicher</div><strong>${gib(host?.mem)}</strong>
        <small>von ${gib(host?.maxmem)} · ${percent(ratio(host?.mem,host?.maxmem))}</small><div class="spark" id="ramTrend"></div></article>
      <article class="kpi guests-stat"><div>${icon('logo')}Aktive Gäste</div>
        <div class="ring" style="--pct:${Number.isFinite(ratioOn)?ratioOn*100:0}%"><strong>${running}<small> / ${guests.length}</small></strong></div>
        <small>${guests.filter(g=>g.type==='lxc').length} LXC · ${guests.filter(g=>g.type==='qemu').length} VMs</small>
      </article>
    </div>`;
  }
  const periods = {hour:'1 Std.',day:'24 Std.',week:'7 Tage',month:'Monat',year:'Jahr'};
  const seriesNames = {load:['CPU','RAM'],net:['Empfang','Versand']};
  function chartPanel(kind='load') {
    const net = kind==='net';
    return `<section class="chart" data-chart="${kind}">
      <header><h2>${net?'Netzwerk':'Auslastung'}</h2><div class="segments" aria-label="Gemeinsamer Zeitraum">
        ${Object.entries(periods).map(([id,text])=>
          `<button data-period="${id}" aria-pressed="${period===id}">${text}</button>`).join('')}
      </div></header>
      <div class="legend">${seriesNames[kind].map((title,i)=>`<button data-curve="${i}" class="series${i}" 
        title="${title} ein- oder ausblenden" aria-pressed="${(net?networkHidden:loadHidden)!==i}">
        ${net?icon(i?'up':'down'):'<i></i>'}${title} <b></b></button>`).join('')}</div>
      <div class="graph" id="${net?'netGraph':'graph'}">${empty('Messwerte werden geladen …')}</div>
    </section>`;
  }
  // Sparse RRD samples must leave gaps instead of looking like zero load.
  function series(xs,values,max,key,ink) {
    let paths = '', line = '', start, end;
    function flush() {
      if (!line) return;
      paths += `<path d="${line} L${end} 154 H${start}Z" fill="url(#${key})"/>
        <path d="${line}" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="1.8"/>`;
      line = '';
    }
    values.forEach((v,i)=>{
      if (!Number.isFinite(v)) return flush();
      end = xs[i];
      if (!line) start = end;
      line += `${line?'L':'M'}${end} ${formatY(v,max)} `;
    });
    flush();
    return `<g class="series${ink}"><defs><linearGradient id="${key}" x2="0" y2="1">
      <stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/>
    </linearGradient></defs>${paths}</g>`;
  }
  const formatY = (value,max) => (154-150*Math.min(1,Math.max(0,value/max))).toFixed(2);
  const plotTime = stamp => new Date(stamp*1000).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'});
  function plot(panel,samples,resource) {
    const kind = panel.dataset.chart, net = kind==='net';
    const graph = panel.querySelector('.graph');
    const hidden = net ? networkHidden : loadHidden;
    const values = net ? [samples.map(p=>p.netin),samples.map(p=>p.netout)] :
      [samples.map(p=>p.cpu),samples.map(p=>ratio(p.memused ?? p.mem,p.memtotal ?? p.maxmem ?? resource.maxmem))];
    const fmt = net ? speed : percent;
    const latest = values.map(nums=>nums.findLast(Number.isFinite));
    panel.querySelectorAll('.legend b').forEach((el,i)=>el.textContent = fmt(latest[i]));
    const valid = values.filter((_,i)=>i!==hidden).flat().filter(Number.isFinite);
    if (!valid.length || samples.length<2) {
      graph.innerHTML = empty('Keine Messwerte für diesen Zeitraum.');
      return;
    }
    const peak = Math.max(...valid);
    const factor = !net ? .01 : peak>=1048576?1048576:peak>=1024?1024:1;
    const unit = !net ? '%' : factor===1048576?'MiB/s':factor===1024?'KiB/s':'B/s';
    const max = net ? Math.max(1,Math.ceil(peak/factor))*factor :
      [0.04,.1,.2,.4,.6,.8,1].find(v=>v>=peak) || 1;
    const first = samples[0].time, range = samples.at(-1).time-first || 1;
    const xs = samples.map(p=>Math.round(680*(p.time-first)/range));
    const ticks = [0,.25,.5,.75,1];
    graph.innerHTML = `<div class="plot">
      <div class="scale">${ticks.map(n=>`<small>${format((1-n)*max/factor,2)} ${unit}</small>`).join('')}</div>
      <div class="track" tabindex="0" role="slider" aria-label="${net?'Netzwerk':'Auslastung'} im Zeitverlauf"
        aria-valuemin="0" aria-valuemax="${samples.length-1}" aria-valuenow="${samples.length-1}">
        <svg viewBox="0 0 680 158" preserveAspectRatio="none" aria-hidden="true">
          ${ticks.map(n=>`<path d="M0 ${4+n*150}H680" stroke="var(--line)" stroke-dasharray="4 4"/>`).join('')}
          ${[1,0].filter(i=>i!==hidden).map(i=>series(xs,values[i],max,kind+i,i)).join('')}
        </svg>
        <div class="cursor" hidden><i class="series0"></i><i class="series1"></i><div class="tooltip"></div></div>
      </div>
      <div class="times">${ticks.map(n=>`<small>${(['hour','day'].includes(period)?clock:plotTime)(first+n*range)}</small>`).join('')}</div>
    </div>`;
    if (!net && $('#cpuTrend')) {
      [$('#cpuTrend'),$('#ramTrend')].forEach((spark,i)=>{
        const nums = values[i].filter(Number.isFinite);
        const scale = Math.max(.001,...nums)*1.12;
        spark.innerHTML = `<svg viewBox="0 0 680 158" preserveAspectRatio="none" aria-hidden="true">
          ${series(xs,values[i],scale,'trend'+i,i)}</svg>`;
      });
    }
    const track = graph.querySelector('.track'), cursor = track.querySelector('.cursor');
    let at = samples.length-1;
    function inspect(index) {
      at = Math.max(0,Math.min(samples.length-1,index));
      cursor.hidden = false;
      cursor.style.left = `${xs[at]/6.8}%`;
      const ts = samples[at].time;
      const labels = seriesNames[kind].map((name,i)=>`${name}: ${fmt(values[i][at])}`);
      const when = `${plotTime(ts)} · ${clock(ts)}`;
      const tip = cursor.querySelector('.tooltip');
      tip.classList.toggle('left',xs[at]>340);
      tip.innerHTML = `<small>${when}</small>` + labels.map((text,i)=>`<b class="series${i}">${text}</b>`).join('');
      cursor.querySelectorAll('i').forEach((dot,i)=>{
        dot.hidden = i===hidden || !Number.isFinite(values[i][at]);
        if (!dot.hidden) dot.style.top = `${formatY(values[i][at],max)/1.58}%`;
      });
      track.setAttribute('aria-valuenow',at);
      track.setAttribute('aria-valuetext',`${when}, ${labels.join(', ')}`);
    }
    track.onpointerdown = track.onpointermove = event=>{
      const box = track.getBoundingClientRect();
      const x = (event.clientX-box.left)*680/box.width;
      inspect(xs.reduce((best,n,i)=>Math.abs(n-x)<Math.abs(xs[best]-x)?i:best,0));
    };
    track.onpointerleave = track.onblur = ()=>{ cursor.hidden = true; };
    track.onfocus = ()=>inspect(at);
    track.onkeydown = event=>{
      const keys = {ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:samples.length-1};
      if (!Object.hasOwn(keys,event.key)) return;
      event.preventDefault();
      inspect(keys[event.key]);
    };
  }
  const capacity = r => ratio(r.disk,r.maxdisk);
  const high = r => capacity(r)*100>=diskLimit;
  const diskOffline = r => ['unknown','offline','unavailable','inactive'].includes(r.status);
  function disks(items,compact=false) {
    items.sort((a,b)=>Number(diskOffline(b))-Number(diskOffline(a)) || Number(high(b))-Number(high(a)));
    return `<section class="disks"><header><h2>Speicher</h2>${compact?`<button class="link" data-page="storage">Alle ${icon('next')}</button>`:''}</header>
      ${items.length ? items.slice(0,compact?3:items.length).map(r=>`<button class="drive ${diskOffline(r)||capacity(r)>=.95?'critical':high(r)?'high':''}" data-native="${esc(r.id)}">
        <div>${icon(high(r)||diskOffline(r)?'alert':'storage')}<b>${esc(name(r))}</b><small>${diskOffline(r)?'Nicht verfügbar':percent(capacity(r))}</small></div>
        ${meter(capacity(r),'Belegter Speicher')}
        <div><small>${gib(r.disk)} von ${gib(r.maxdisk)}</small>${compact?'':badge(r)}</div>
      </button>`).join(''):empty('Kein Speicher sichtbar.')}</section>`;
  }
  function guestCards(items) {
    const visible = items.filter(r=>`${name(r)} ${r.vmid} ${r.node}`.toLowerCase().includes(query.toLowerCase()));
    if (page==='home') {
      return visible.map(r=>`<button class="guest compact" data-id="${esc(r.id)}">
        ${suite.guestIcon(r)}<div><b>${esc(name(r))}</b><small>${typeLabel(r)} ${esc(r.vmid)}</small></div>
        <div><small>CPU</small>${percent(r.cpu)}</div><div><small>RAM</small>${gib(r.mem)}</div>
        ${badge(r)}${icon('next')}</button>`).join('') || empty('Keine passenden Gäste.');
    }
    return visible.map(r=>`<button class="guest" data-id="${esc(r.id)}">
      <div>${suite.guestIcon(r)}<div><b>${esc(name(r))}</b><small>${typeLabel(r)} ${esc(r.vmid)} · ${esc(r.node)}</small></div>${badge(r)}</div>
      <div class="bars"><div><small>CPU <b>${percent(r.cpu)}</b></small>${meter(r.cpu,'CPU')}</div>
        <div><small>RAM <b>${percent(ratio(r.mem,r.maxmem))}</b></small>${meter(ratio(r.mem,r.maxmem),'RAM')}</div></div>
    </button>`).join('') || empty('Keine passenden Gäste.');
  }
  const guestsOnPage = () => scoped().filter(r=>guest(r) && (page==='home'||page===r.type));
  function guestList() {
    return `<div class="guests ${page==='home'?'summary':''}"><header><h2>${page==='home'?'Gäste':pages[page]} <small>${guestsOnPage().length}</small></h2>
      <label class="search">${icon('search')}<input type="search" value="${esc(query)}" placeholder="Name oder ID" aria-label="Gäste suchen"></label>
      </header><div class="cards">${guestCards(guestsOnPage())}</div></div>`;
  }
  const actions = {start:'Starten',shutdown:'Herunterfahren',reboot:'Neu starten',stop:'Sofort stoppen'};
  function possible(r) {
    if (!r || !guest(r) || r.template || r.lock) return [];
    if (r.status==='stopped') return ['start'];
    return r.status==='running' ? ['shutdown','reboot','stop'] : [];
  }
  function detailView(r) {
    return `<div class="controls">
      <button data-back>${icon('back')}Zurück</button>${badge(r)}
      <button data-native="${esc(r.id)}">${icon('external')}Proxmox</button>
      ${active(r)&&!r.template?`<button data-console class="primary" ${offline?'disabled':''}>${icon('console')}Konsole</button>`:''}
      ${possible(r).map(key=>`<button data-power="${key}" ${pending||offline?'disabled':''}
        class="${key==='stop'?'danger':''}">${icon(({start:'start',stop:'stop',reboot:'refresh',shutdown:'power'})[key])}${actions[key]}</button>`).join('')}
    </div>
    ${metrics(r,rows.filter(g=>g.node===r.node&&guest(g)&&!g.template))}
    <div class="split">${chartPanel()}<section class="facts"><header><h2>Details</h2></header>
      ${[['Knoten',r.node],['Typ',guest(r)?typeLabel(r):'Proxmox VE'],['Laufzeit',uptime(r.uptime)],['RAM',gib(r.maxmem)],
        ['CPU',r.maxcpu ?? '–']].map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}
    </section></div>`;
  }
  function settings() {
    return `<section class="settings"><h2>Akzentfarbe</h2><div class="controls">
      ${Object.entries(colors).map(([id,[title,hex]])=>`<button data-color="${id}" aria-pressed="${color===id}"><i style="background:${hex}"></i>${title}</button>`).join('')}
      </div><h2>Aktualisierung</h2><div class="controls">
      ${refreshRates.map(n=>`<button data-rate="${n}" aria-pressed="${rate===n}">${n} Sekunden</button>`).join('')}
      </div><h2>Speicherwarnung ab</h2><div class="controls">
      ${[75,80,85,90].map(n=>`<button data-limit="${n}" aria-pressed="${diskLimit===n}">${n} %</button>`).join('')}
      </div><h2>Klassische Proxmox-Verwaltung</h2><div class="controls">
      <button data-classic="orokin" aria-pressed="${classic}">Dark Orokin</button>
      <button data-classic="original" aria-pressed="${!classic}">Original</button>
      </div>${suite.backgroundSettings()}<small>Diese Auswahl gilt für diesen Browser.</small></section><div id="integrations"></div>`;
  }
  function alerts() {
    const issues = suite.alerts();
    for (const r of rows) {
      let text;
      if (r.type==='storage') {
        if (diskOffline(r)) text = 'Speicher nicht verfügbar';
        else if (high(r)) text = `Speicher zu ${percent(capacity(r))} belegt`;
      } else if (r.type==='node' && !active(r)) text = 'Knoten nicht online';
      else if (active(r) && !r.template) {
        const usage = [r.cpu>=.9?`CPU ${percent(r.cpu)}`:'',ratio(r.mem,r.maxmem)>=.9?`RAM ${percent(ratio(r.mem,r.maxmem))}`:''];
        if (usage.some(Boolean)) text = usage.filter(Boolean).join(' · ');
      }
      if (text) issues.push({title:label(r),text,id:r.id,type:r.type});
    }
    const failures = (latestTasks || []).filter(t=>t.status && !['OK','running'].includes(t.status)
      && (t.endtime || t.starttime)>Date.now()/1000-86400);
    if (failures.length) issues.push({title:'Letzte 24 Stunden',text:failures.length===1?'Eine Aufgabe mit Hinweis oder Fehler':`${failures.length} Aufgaben mit Hinweisen oder Fehlern`});
    return issues;
  }
  function updateAlerts() {
    const issues = alerts();
    $('#count').hidden = !issues.length;
    $('#count').textContent = issues.length;
    const box = $('#checks');
    if (!box) return;
    box.innerHTML = issues.map(issue=>`<button class="check" ${issue.id?
      `data-${issue.type==='storage'?'native':'id'}="${esc(issue.id)}"`:`data-page="${issue.page||'activity'}"`}>
      ${icon('alert')}<div><b>${esc(issue.title)}</b><small>${esc(issue.text)}</small></div>${icon('next')}</button>`).join('') ||
      `<div class="check good">${icon('ok')}<div><b>${rows.length?'Keine Ressourcenwarnungen':'Keine Ressourcen sichtbar'}</b>
        <small>Speicher ab ${diskLimit} % · CPU und RAM ab 90 %</small></div></div>`;
  }
  function activityPanels(compact) {
    return `<div class="split activity"><section><header><h2>Letzte Aufgaben</h2>${compact?
      `<button class="link" data-page="activity">Alle ${icon('next')}</button>`:''}</header>
      <div id="tasks">${latestTasks?tasks(latestTasks):empty('Laden …')}</div></section>
      <section><header><h2>Hinweise</h2><button class="link" data-page="settings">Grenzwerte ${icon('next')}</button></header>
        <div id="checks"></div></section></div>`;
  }
  function view() {
    if (selected()) return detailView(selected());
    if (suite.owns(page)) return `<div id="extension" data-module="${page}"></div>`;
    const disksHere = scoped().filter(r=>r.type==='storage');
    switch (page) {
      case 'home':
        return suite.widgets({host:overview(currentHost(),guestsOnPage()),load:chartPanel(),network:chartPanel('net'),
          guests:guestList(),drives:disks(disksHere,true),activity:activityPanels(true)});
      case 'node':
        return `<section>${rows.filter(r=>r.type==='node').map(r=>`<button class="row" data-id="${esc(r.id)}">
          ${glyph('node')}<b>${esc(r.node)}</b>${badge(r)}<span>CPU ${percent(r.cpu)}</span>
          <span>RAM ${gib(r.mem)} / ${gib(r.maxmem)}</span>${icon('next')}</button>`).join('')||empty('Keine sichtbaren Knoten.')}</section>`;
      case 'storage': return disks(disksHere);
      case 'network':
        return `${chartPanel('net')}<section><header><h2>Schnittstellen</h2></header><div id="interfaces">${empty('Laden …')}</div></section>
          <section><header><h2>Netzwerkplan</h2></header><div id="topology"></div></section>`;
      case 'activity':
        return activityPanels(false);
      case 'settings': return settings();
      default: return guestList();
    }
  }
  function interfaces(items) {
    return items.map(r=>`<div class="row">${glyph('network')}<b>${esc(r.iface)}</b>
      <span>${esc(r.type)}</span><span>${esc(r.cidr || r.address || r.cidr6 || '–')}</span>
      <span>${esc(r.bridge_ports)}</span><span class="badge ${r.active?'good':''}">${r.active?'Aktiv':'Inaktiv'}</span></div>`).join('') || empty('Keine Schnittstellen.');
  }
  function tasks(items) {
    const titles = {vzdump:'Sicherung',qmstart:'VM starten',vzstart:'Container starten',qmshutdown:'VM herunterfahren',
      vzshutdown:'Container herunterfahren',qmstop:'VM stoppen',vzstop:'Container stoppen',qmreboot:'VM neu starten',vzreboot:'Container neu starten'};
    return items.slice().sort((a,b)=>b.starttime-a.starttime).slice(0,page==='home'?3:40).map(t=>{
      const state = t.status==='OK'?'good':t.status && t.status!=='running'?'bad':'';
      return `<div class="row task">
        ${icon(state==='good'?'ok':state==='bad'?'alert':'activity')}<b>${esc(titles[t.type] || t.type)} ${esc(t.id)}</b><span>${esc(t.node)}</span>
        <span>${plotTime(t.starttime)} ${clock(t.starttime)}</span>
        <span class="badge ${state}">${esc(state==='bad' && page==='home'?'Prüfen':t.status || 'Läuft')}</span></div>`;
    }).join('') || empty('Keine Aufgaben.');
  }

  // Keep late responses from a previous page or node out of the current view.
  async function populate(selector,get,draw,ticket) {
    const target = $(selector);
    try {
      const items = await get();
      if (ticket===generation) target.innerHTML = draw(items);
    } catch (error) {
      if (ticket===generation) target.innerHTML = empty(`Daten nicht verfügbar. ${error.message}`);
    }
  }
  async function charts(resource,ticket) {
    const panels = root.querySelectorAll('.chart');
    if (!panels.length) return;
    const unavailable = text=>panels.forEach(panel=>panel.querySelector('.graph').innerHTML=empty(text));
    if (!resource) return unavailable('Kein Knoten sichtbar.');
    const endpoint = `${path(resource)}/rrddata?timeframe=${period}&cf=AVERAGE`;
    const draw = samples=>panels.forEach(panel=>plot(panel,samples,resource));
    if (lastHistory?.endpoint===endpoint) {
      draw(lastHistory.samples);
      if (lastHistory.fetchTime===lastFetch) return;
    }
    try {
      const history = demo ? demo.history(resource,period) : await api(endpoint);
      if (ticket!==generation) return;
      const samples = history.filter(p=>Number.isFinite(p.time)).sort((a,b)=>a.time-b.time);
      lastHistory = {endpoint,samples,fetchTime:lastFetch};
      draw(samples);
    } catch (error) {
      if (ticket!==generation) return;
      lastHistory = null;
      unavailable(`Verlauf nicht verfügbar. ${error.message}`);
      root.querySelectorAll('.legend b,.spark').forEach(el=>el.replaceChildren());
    }
  }
  function render(periodic=false) {
    if (periodic && app.open && !detail && suite.keepPage(page)) return;
    const ticket = ++generation;
    const r = selected() || currentHost();
    const focus = root.activeElement;
    const search = focus?.type==='search';
    const caret = search ? focus.selectionStart : null;
    const previous = focus?.closest('#content')?.querySelectorAll('button');
    const index = previous ? [...previous].indexOf(focus) : -1;
    $('h1').textContent = selected()?label(selected()):pages[page];
    $('#identity').textContent = demo?'Vorschau':user;
    $('footer').textContent = demo ? 'Vorschau · Beispieldaten · Aktionen werden nur simuliert' :
      `Aktualisierung alle ${rate} Sekunden · Esc für Proxmox`;
    root.querySelectorAll('nav button').forEach(button=>button.setAttribute('aria-current',String(page===button.dataset.page)));
    const nodes = [...new Set(rows.map(r=>r.node).filter(Boolean))].sort();
    $('#nodes').hidden = !nodes.length || !!detail || ['node','settings','activity','hardware','files','jobs','games'].includes(page);
    $('#layout').hidden = page!=='home' || !!detail;
    $('#nodes').innerHTML = nodes.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
    $('#nodes').value = node;
    $('#content').innerHTML = view();
    suite.render();
    updateAlerts();
    if (search && $('input[type=search]')) {
      $('input[type=search]').focus({preventScroll:true});
      $('input[type=search]').setSelectionRange(caret,caret);
    } else if (index>=0) {
      const next = root.querySelectorAll('#content button')[index];
      if (next && Object.entries(focus.dataset).every(([k,v])=>next.dataset[k]===v)) next.focus({preventScroll:true});
    }
    charts(r,ticket);
    if ($('#interfaces')) {
      if (!r) $('#interfaces').innerHTML = empty('Kein Knoten sichtbar.');
      else populate('#interfaces',()=>demo ? demo.network : api(nodePath(r)+'/network'),interfaces,ticket);
    }
    if ($('#tasks')) populate('#tasks',()=>demo ? demo.tasks : api('/cluster/tasks'),items=>{
      latestTasks = items;
      updateAlerts();
      return tasks(items);
    },ticket);
  }
  function navigate(next,id='') {
    if (page!==next) query = '';
    page = next;
    detail = id;
    render();
    app.scrollTop = 0;
    $('main').scrollTop = 0;
    $('h1').focus({preventScroll:true});
  }
  function notice(text) {
    $('#notice').textContent = text;
    $('#notice').hidden = !text;
  }
  function native(id) {
    if (demo) return notice(`Vorschau: ${name(rows.find(r=>r.id===id))} würde in Proxmox geöffnet.`);
    app.close();
    location.hash = `v1:0:=${encodeURIComponent(id)}:4:5:5:::5:5:5`;
  }
  const terminals = new Map();
  function closeTerminals() {
    viewer.close();
    terminals.clear();
    $('#screen').replaceChildren();
    $('#terminals').replaceChildren();
  }
  function openConsole(r) {
    if (!r || !active(r) || offline) return;
    if (!terminals.has(r.id)) {
      const params = new URLSearchParams({node:r.node,console:r.type==='qemu'?'kvm':guest(r)?'lxc':'shell'});
      if (guest(r)) {
        params.set('vmid',r.vmid);
        params.set('vmname',name(r));
      }
      params.set(r.type==='qemu'?'novnc':'xtermjs','1');
      const frame = document.createElement(demo?'div':'iframe');
      frame.title = `Proxmox-Webkonsole · ${label(r)}`;
      if (demo) frame.textContent = `Vorschau · ${label(r)}`;
      else frame.src = '/?'+params;
      terminals.set(r.id,{frame,r});
      $('#screen').append(frame);
    }
    for (const [id,{frame}] of terminals) frame.hidden = id!==r.id;
    $('#viewer a').hidden = !!demo;
    if (!demo) $('#viewer a').href = terminals.get(r.id).frame.src;
    const available = rows.filter(t=>(guest(t)||t.type==='node')&&active(t)&&!t.template&&!terminals.has(t.id));
    $('#terminals').innerHTML = [...terminals].map(([id,t])=>`<div>
      <button data-tab="${esc(id)}" aria-pressed="${id===r.id}">${esc(label(t.r))}</button>
      <button data-end="${esc(id)}" aria-label="Terminal schließen">×</button></div>`).join('')+
      (available.length?`<select aria-label="Konsole hinzufügen"><option value="">+ Konsole</option>
        ${available.map(t=>`<option value="${esc(t.id)}">${esc(label(t))}</option>`).join('')}</select>`:'');
    if (!viewer.open) viewer.showModal();
  }
  $('#terminals').onchange = e=>openConsole(rows.find(r=>r.id===e.target.value));
  viewer.onclose = closeTerminals;

  async function power(r,key) {
    if (pending || offline || !possible(r).includes(key)) return;
    const warning = key==='stop' ? '\nSofortiges Ausschalten kann ungespeicherte Daten verlieren.' : '';
    if (!confirm(`${demo?'Simulation · ':''}${label(r)} auf ${r.node}: ${actions[key]}?${warning}`)) return;
    const epoch = session;
    pending = r.id;
    render();
    notice(`${label(r)} · ${actions[key]} …`);
    try {
      if (demo) demo.power(r,key);
      else {
        const latest = (await api('/cluster/resources')).find(g=>g.id===r.id);
        if (epoch!==session) return;
        if (!latest || latest.node!==r.node || name(latest)!==name(r) || !possible(latest).includes(key))
          throw Error('Gast hat sich geändert. Ansicht aktualisieren.');
        const upid = await api(`${path(latest)}/status/${key}`,'POST');
        if (typeof upid!=='string' || !upid.startsWith('UPID:')) throw Error('Aufgabenstatus in Proxmox prüfen.');
        for (let i=0; ; i++) {
          if (epoch!==session) return;
          if (i===90) throw Error('Aufgabe läuft noch. In Aktivitäten prüfen.');
          const task = await api(`${nodePath(latest)}/tasks/${encodeURIComponent(upid)}/status`);
          if (task.status==='stopped') {
            if (task.exitstatus!=='OK') throw Error(task.exitstatus || 'Aufgabe nicht erfolgreich.');
            break;
          }
          await new Promise(resolve=>setTimeout(resolve,1500));
        }
      }
      if (epoch===session) notice(`${demo?'Simulation · ':''}${label(r)} · ${actions[key]} abgeschlossen.`);
    } catch (error) {
      if (epoch===session) notice(`${label(r)} · ${actions[key]}: ${error.message}`);
    } finally {
      if (epoch===session) {
        pending = '';
        if (app.open) { render(); refresh(); }
      }
    }
  }

  function reset() {
    suite.reset();
    session++;
    generation++;
    viewer.close();
    app.close();
    user = detail = query = node = pending = '';
    page = 'home';
    rows = [];
    latestTasks = lastHistory = null;
    $('#identity').textContent = '';
    offline = fetching = false;
    autoOpen = true;
    $('#open').hidden = true;
    $('#content').replaceChildren();
    $('#nodes').replaceChildren();
    notice('');
  }
  async function refresh(open=false) {
    if (!user || fetching || document.hidden) return;
    fetching = true;
    const epoch = session;
    if (autoOpen && !app.open) $('#splash').hidden=false;
    lastFetch = Date.now();
    try {
      const resources = demo ? demo.resources : await api('/cluster/resources');
      if (epoch!==session || user!==currentUser()) return;
      rows = resources.filter(r=>['node','lxc','qemu','storage'].includes(r.type));
      if (!rows.some(r=>r.node===node)) node = rows.find(r=>r.type==='node' && active(r))?.node || rows[0]?.node || '';
      if (detail && !selected()) { detail = ''; viewer.close(); }
      offline = false;
      app.classList.remove('stale');
      $('#warning').hidden = true;
      $('#sync').textContent = demo ? 'Vorschau' : `Stand ${new Date().toLocaleTimeString('de-DE')}`;
      render(!open);
      if ((autoOpen || open) && !app.open) app.showModal();
      autoOpen = false;
      $('#open').hidden = app.open;
    } catch (error) {
      if (epoch!==session) return;
      offline = true;
      app.classList.add('stale');
      $('#warning').textContent = `Aktualisierung fehlgeschlagen. ${error.message} Die angezeigten Werte können veraltet sein.`;
      $('#warning').hidden = false;
      if (app.open) root.querySelectorAll('[data-power],[data-console]').forEach(b=>b.disabled=true);
      else $('#open').hidden = false;
    } finally {
      if (epoch===session) {
        fetching = false;
        $('#splash').hidden=true;
      }
    }
  }
  $('#content').oninput = event => {
    if (!event.target.closest('.guests .search')) return;
    query = event.target.value;
    $('.cards').innerHTML = guestCards(guestsOnPage());
  };
  $('#nodes').onchange = event => { node = event.target.value; query = ''; render(); };
  root.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if (button.matches('.machine')) navigate('hardware');
    else if (button.id==='open') refresh(true);
    else if (button.id==='classic') app.close();
    else if (button.id==='refresh') refresh(suite.manualRefresh());
    else if (d.page) navigate(d.page);
    else if (d.id) navigate(page,d.id);
    else if (d.back!==undefined) navigate(page);
    else if (d.native) native(d.native);
    else if (d.console!==undefined) openConsole(selected());
    else if (d.tab) openConsole(terminals.get(d.tab)?.r);
    else if (d.end) {
      terminals.get(d.end)?.frame.remove();
      terminals.delete(d.end);
      if (!terminals.size) viewer.close();
      else openConsole(([...terminals.values()].find(t=>!t.frame.hidden)||[...terminals.values()][0]).r);
    }
    else if (d.close!==undefined) viewer.close();
    else if (d.power) power(selected(),d.power);
    else if (d.period) { period = d.period; render(); }
    else if (d.curve!==undefined) {
      const panel = button.closest('.chart');
      const i = Number(d.curve);
      if (panel.dataset.chart==='net') networkHidden = networkHidden===i?-1:i;
      else loadHidden = loadHidden===i?-1:i;
      render();
    }
    else if (d.color) { color = d.color; applyTheme(); setPref('accent',color); render(); }
    else if (d.limit) { diskLimit = Number(d.limit); setPref('diskLimit',diskLimit); render(); }
    else if (d.classic) { classic = d.classic==='orokin'; applyTheme(); setPref('classic',d.classic); render(); }
    else if (d.rate) { rate = Number(d.rate); setPref('rate',rate); render(); }
  });
  app.onclose = () => {
    suite.reset();
    generation++;
    viewer.close();
    $('#open').hidden = !user;
  };
  const suite = window.RebornSuite({root,app,$,demo,esc,icon,glyph,api,active,guest,name,label,badge,
    format,percent,gib,clock,empty,notice,openConsole,navigate,render,readPref,setPref,image,updateAlerts,
    state:()=>({page,node,detail,user,rows,offline})});
  // Ext sizes the login form separately from its window.
  function sizeLogin() {
    const el = document.querySelector('body > .x-window:has(input[name="saveusername"])');
    const login = el && window.Ext?.getCmp(el.id);
    if (!login?.rendered || (innerWidth>=444 && !el.dataset.rebornWidth)) return;
    const width = Math.min(400,Math.max(260,innerWidth-44));
    if (el.dataset.rebornWidth===String(width)) return;
    login.setWidth(width);
    login.down('form')?.setWidth(width-2);
    login.center();
    el.dataset.rebornWidth = width;
  }
  function tick() {
    if (document.hidden) return;
    const identity = currentUser();
    if (user && user!==identity) reset();
    if (!identity) { sizeLogin(); return; }
    if (!user) {
      user = identity;
      refresh();
    } else if (app.open && Date.now()-lastFetch>=rate*1000) refresh();
  }
  if (!demo) {
    window.addEventListener('resize',()=>{ if (!currentUser()) sizeLogin(); });
    // PVE sets the session before removing the login window. React before paint;
    // keep the timer for resource refreshes and session changes without a DOM update.
    new MutationObserver(()=>{
      if (currentUser()!==user) tick();
    }).observe(document.body,{childList:true});
    setInterval(tick,1500);
    document.addEventListener('visibilitychange',tick);
  }
  tick();
})();
