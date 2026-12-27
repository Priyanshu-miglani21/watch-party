let session = null, ws = null, pinger, retry, state = null, history = [], showChat = true;

const stamp = s => s && { ...s, got: Date.now() };
const toTab = m => session && chrome.tabs.sendMessage(session.tabId, m).catch(() => {});
const send = o => ws?.readyState === 1 && ws.send(JSON.stringify(o));
const snapshot = () => session
  ? { type: 'session', on: true, secs: session.secs, code: session.code, showChat, history,
      state: state && { ...state, age: Date.now() - state.got } }
  : { type: 'session', on: false, showChat };

function connect() {
  clearTimeout(retry);
  const sock = ws = new WebSocket(session.server);
  sock.onopen = () => {
    send({ type: 'join', room: session.code, name: session.name });
    clearInterval(pinger);
    pinger = setInterval(() => send({ type: 'ping' }), 20000); // keeps the service worker alive
  };
  sock.onmessage = e => {
    if (ws !== sock) return;
    const m = JSON.parse(e.data);
    if (m.type === 'welcome') {
      history = m.history; state = stamp(m.state); toTab(snapshot());
    } else if (m.type === 'state') {
      state = stamp(m.state); toTab(m);
    } else if (m.type === 'chat') {
      history = [...history, m.msg].slice(-100); toTab(m);
    }
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    clearInterval(pinger);
    if (session) retry = setTimeout(connect, 2000);
  };
}

function leave() {
  toTab({ type: 'session', on: false });
  session = null; state = null; history = [];
  clearInterval(pinger); clearTimeout(retry);
  ws?.close(); ws = null;
  chrome.storage.session.remove('session');
}

// Restore after Chrome restarts the service worker
const ready = Promise.all([
  chrome.storage.session.get('session'),
  chrome.storage.local.get({ showChat: true })
]).then(([r, prefs]) => {
  showChat = prefs.showChat;
  if (r.session) { session = r.session; connect(); }
});

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  ready.then(() => {
    const mine = session && sender.tab?.id === session.tabId;
    if (m.type === 'join') {
      leave();
      session = { server: m.server, name: m.name, secs: m.secs, tabId: m.tabId,
                  code: m.code || crypto.randomUUID().slice(0, 8) };
      chrome.storage.session.set({ session });
      try { connect(); toTab(snapshot()); } catch { leave(); }
    } else if (m.type === 'leave') leave();
    else if (m.type === 'toggleChat') {
      showChat = Boolean(m.showChat);
      chrome.storage.local.set({ showChat });
      toTab({ type: 'toggleChat', showChat });
    }
    else if (m.type === 'hello') return reply(mine ? snapshot() : { on: false, showChat });
    else if (mine && m.type === 'sync') { state = stamp(m.state); send(m); }
    else if (mine && m.type === 'chat') send(m);
    else if (mine && m.type === 'notice') toTab(m);
    reply({ code: session?.code, connected: ws?.readyState === 1 });
  });
  return true;
});

chrome.tabs.onRemoved.addListener(id => ready.then(() => { if (session?.tabId === id) leave(); }));
