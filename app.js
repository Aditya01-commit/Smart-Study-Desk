(() => {
  'use strict';
  // Must match the Arduino sketch: alert when distance <= 25 cm, 999 means no echo.
  const THRESHOLD = 25, NO_ECHO = 999, WINDOW = 60000, SCALE = 100, BAUD = 9600;
  const $ = id => document.getElementById(id);
  let source = null, port = null, reader = null, demoId = null, drawQueued = false;
  let m = fresh();

  function fresh() {
    return { pts: [], min: Infinity, sum: 0, n: 0, alerts: 0, closeMs: 0, prevAlert: null, lastT: 0 };
  }
  const mmss = ms => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const clock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  function setConn(stateName, text) {
    const p = $('conn'); p.dataset.state = stateName; p.textContent = text;
    $('btnConnect').textContent = source === 'live' ? 'Disconnect' : 'Connect Arduino';
    $('btnDemo').textContent = source === 'demo' ? 'Stop demo' : 'Start demo';
  }

  function resetSession() {
    m = fresh();
    $('log').innerHTML = '<li class="empty">Events appear here when the desk state changes.</li>';
    ['sMin', 'sAvg'].forEach(i => $(i).textContent = '--');
    $('sAlerts').textContent = '0'; $('sClose').textContent = '0:00';
    $('dist').textContent = '--'; $('hero').dataset.state = 'idle';
    $('verdict').textContent = 'Waiting for data.';
    setDevices(null); queueDraw();
  }

  function addLog(text, isAlert) {
    const log = $('log');
    if (log.firstChild && log.firstChild.className === 'empty') log.innerHTML = '';
    const li = document.createElement('li');
    if (isAlert) li.className = 'alert';
    li.innerHTML = '<time></time><span></span>';
    li.children[0].textContent = clock(); li.children[1].textContent = text;
    log.prepend(li);
    while (log.children.length > 40) log.lastChild.remove();
  }

  function setDevices(alert) {
    const on = (id, v) => { const d = $(id); d.classList.toggle('on', v); d.querySelector('.st').textContent = v ? 'On' : 'Off'; };
    on('devRed', alert === true); on('devBuzz', alert === true); on('devYellow', alert === false);
  }

  // One reading in cm, applying the same rule as the Arduino code.
  function handleReading(cm) {
    const now = performance.now();
    const noEcho = cm >= NO_ECHO, alert = cm <= THRESHOLD;
    if (m.prevAlert && m.lastT) m.closeMs += Math.min(now - m.lastT, 1000);
    if (alert !== m.prevAlert) {
      if (alert) m.alerts++;
      addLog(alert ? `Too close at ${cm} cm. Buzzer and red LED on.`
                   : (noEcho ? 'Nothing in range. Yellow LED on.' : `Clear at ${cm} cm. Yellow LED on.`), alert);
    }
    m.prevAlert = alert; m.lastT = now;
    if (!noEcho) { m.min = Math.min(m.min, cm); m.sum += cm; m.n++; }
    m.pts.push({ t: now, v: noEcho ? null : Math.min(cm, SCALE) });
    while (m.pts.length && now - m.pts[0].t > WINDOW) m.pts.shift();

    $('dist').textContent = noEcho ? '--' : cm;
    $('hero').dataset.state = noEcho ? 'noecho' : (alert ? 'alert' : 'safe');
    $('verdict').textContent = alert ? 'Too close. Buzzer and red LED are on.'
      : (noEcho ? 'Nothing in range. Yellow LED is on.' : 'Clear. Yellow LED is on.');
    $('marker').style.left = Math.min(Math.max(cm, 0), SCALE) + '%';
    $('sMin').textContent = m.n ? m.min + ' cm' : '--';
    $('sAvg').textContent = m.n ? Math.round(m.sum / m.n) + ' cm' : '--';
    $('sAlerts').textContent = m.alerts; $('sClose').textContent = mmss(m.closeMs);
    setDevices(alert); queueDraw();
  }

  // Serial lines look like: "Distance: 23 cm"
  function parseLine(line) {
    const x = /Distance:\s*(-?\d+)/i.exec(line);
    if (x) handleReading(parseInt(x[1], 10));
  }

  async function connect() {
    if (!('serial' in navigator)) return setConn('error', 'Web Serial needs Chrome or Edge');
    try {
      stopDemo();
      const p = await navigator.serial.requestPort();
      await p.open({ baudRate: BAUD });
      resetSession(); port = p; source = 'live';
      setConn('live', 'Connected at 9600 baud');
      readLoop(p);
    } catch (e) {
      source = null;
      if (e.name !== 'NotFoundError') setConn('error', 'Could not open the port. Close the Arduino Serial Monitor and try again.');
    }
  }

  async function readLoop(p) {
    const dec = new TextDecoderStream();
    const closed = p.readable.pipeTo(dec.writable).catch(() => {});
    reader = dec.readable.getReader();
    let buf = '', lost = false;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split(/\r?\n/); buf = lines.pop();
        lines.forEach(parseLine);
      }
    } catch (e) { lost = true; }
    try { reader.releaseLock(); } catch (e) {}
    await closed;
    try { await p.close(); } catch (e) {}
    if (port === p) { port = null; reader = null; source = null; }
    setConn(lost ? 'error' : 'off', lost ? 'Connection lost. Check the USB cable.' : 'Not connected');
  }

  function disconnect() { if (reader) reader.cancel().catch(() => {}); }

  function startDemo() {
    disconnect(); resetSession(); source = 'demo';
    setConn('demo', 'Demo mode: simulated data');
    const t0 = performance.now();
    demoId = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      const d = 55 + 42 * Math.sin(t / 5) + 4 * Math.sin(t * 3) + (Math.random() - .5) * 3;
      handleReading(Math.round(Math.max(3, d)));
    }, 110);
  }
  function stopDemo() {
    if (demoId) { clearInterval(demoId); demoId = null; }
    if (source === 'demo') { source = null; setConn('off', 'Not connected'); }
  }

  // Warn if the Arduino stops sending while connected.
  setInterval(() => {
    if (source === 'live' && m.lastT && performance.now() - m.lastT > 2500) setConn('error', 'Connected, but no data received');
    else if (source === 'live' && $('conn').dataset.state === 'error') setConn('live', 'Connected at 9600 baud');
  }, 1000);

  function buildRuler() {
    const t = $('ticks');
    for (let cm = 0; cm <= SCALE; cm += 5) {
      const i = document.createElement('i'); i.style.left = cm + '%';
      if (cm % 25 === 0) {
        i.className = 'major';
        const s = document.createElement('span'); s.style.left = cm + '%'; s.textContent = cm; t.appendChild(s);
      }
      t.appendChild(i);
    }
  }

  function queueDraw() { if (!drawQueued) { drawQueued = true; requestAnimationFrame(draw); } }
  function draw() {
    drawQueued = false;
    const c = $('chart'), dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d'), css = getComputedStyle(document.documentElement);
    const col = n => css.getPropertyValue(n).trim();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const L = 34, R = 8, T = 8, B = 22, pw = w - L - R, ph = h - T - B;
    const y = v => T + ph * (1 - v / SCALE);
    g.fillStyle = col('--alert-bg'); g.fillRect(L, y(THRESHOLD), pw, y(0) - y(THRESHOLD));
    g.font = '12px "Segoe UI", system-ui, sans-serif'; g.lineWidth = 1;
    [0, 25, 50, 75, 100].forEach(v => {
      g.strokeStyle = col('--line'); g.beginPath(); g.moveTo(L, y(v)); g.lineTo(L + pw, y(v)); g.stroke();
      g.fillStyle = col('--muted'); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(v, L - 6, y(v));
    });
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText('60 s ago', L, h - 5);
    g.textAlign = 'right'; g.fillText('now', L + pw, h - 5);
    g.strokeStyle = col('--alert'); g.setLineDash([6, 4]); g.beginPath(); g.moveTo(L, y(THRESHOLD)); g.lineTo(L + pw, y(THRESHOLD)); g.stroke(); g.setLineDash([]);
    const now = m.lastT || performance.now();
    g.strokeStyle = col('--ink'); g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
    let pen = false;
    m.pts.forEach(p => {
      if (p.v == null) { pen = false; return; }
      const x = L + pw * (1 - (now - p.t) / WINDOW);
      if (pen) g.lineTo(x, y(p.v)); else g.moveTo(x, y(p.v));
      pen = true;
    });
    g.stroke();
  }

  $('btnConnect').addEventListener('click', () => source === 'live' ? disconnect() : connect());
  $('btnDemo').addEventListener('click', () => source === 'demo' ? (stopDemo(), resetSession()) : startDemo());
  window.addEventListener('resize', queueDraw);
  navigator.serial && navigator.serial.addEventListener('disconnect', () => {});
  if (!('serial' in navigator)) { $('btnConnect').disabled = true; setConn('error', 'Open in Chrome or Edge to connect. Demo still works.'); }
  buildRuler(); setDevices(null); queueDraw();
  window.__desk = { parseLine, handleReading };
})();
