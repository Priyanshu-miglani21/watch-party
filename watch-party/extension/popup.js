const $ = id => document.getElementById(id);

let showChat = true;

function renderToggle() {
  const btn = $('toggle-chat');
  btn.setAttribute('aria-pressed', String(showChat));
  btn.title = showChat ? 'Hide on-screen chat button' : 'Show on-screen chat button';
}

function show(r) {
  const pill = $('status-pill');
  pill.classList.remove('connected', 'connecting');
  if (r?.code) {
    pill.classList.add(r.connected ? 'connected' : 'connecting');
    $('status').textContent = r.connected
      ? `Room ${r.code} (connected)`
      : `Room ${r.code} (connecting…)`;
    pill.title = r.connected
      ? `Connected to room ${r.code}`
      : 'Connecting — is the server running?';
  } else {
    $('status').textContent = 'Not in a room';
    pill.title = '';
  }
}

const refresh = () => chrome.runtime.sendMessage({ type: 'status' }).then(show);

chrome.storage.local.get(['name', 'server', 'secs', 'showChat']).then(v => {
  for (const k of ['name', 'server', 'secs']) {
    if (v[k] !== undefined) $(k).value = v[k];
  }
  if (typeof v.showChat === 'boolean') showChat = v.showChat;
  renderToggle();
});

let copyTimer;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

async function join(code) {
  const prefs = {
    name: $('name').value.trim() || 'Guest',
    server: $('server').value.trim(),
    secs: Number($('secs').value) || 5
  };
  chrome.storage.local.set(prefs);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const res = await chrome.runtime.sendMessage({ type: 'join', code, tabId: tab.id, ...prefs });
  show(res);
  return res;
}

$('create').onclick = async () => {
  const res = await join('');
  if (res?.code) {
    const copied = await copyText(res.code);
    const btn = $('create');
    btn.textContent = copied ? `Copied ${res.code}!` : `Room: ${res.code}`;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { btn.textContent = 'Create room'; }, 2000);
  }
};
$('join').onclick = () => { const c = $('code').value.trim(); if (c) join(c); };
$('leave').onclick = () => chrome.runtime.sendMessage({ type: 'leave' }).then(show);
$('toggle-chat').onclick = async () => {
  showChat = !showChat;
  renderToggle();
  await chrome.storage.local.set({ showChat });
  chrome.runtime.sendMessage({ type: 'toggleChat', showChat }).catch(() => {});
};

renderToggle();
refresh();
setInterval(refresh, 1000);
