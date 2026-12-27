(() => {
  const isTop = window === window.top;
  let on = false, room = null, video = null, lastAction = 0, seekTarget = null, secs = 5, showChat = true, roomCode = '', ui = null;
  const EVENTS = ['play', 'pause', 'seeked', 'ratechange'];

  const AVATAR_COLORS = ['#e4fa6c', '#ffd166', '#a8e6cf', '#ffaaa5', '#b5d8ff', '#e6c3ff', '#ffc4e1', '#d8f3a2'];

  const ICONS = {
    message: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a3827" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a3827" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    send: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a3827" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
    play: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
    pause: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1"/><rect x="13.5" y="4" width="4.5" height="16" rx="1"/></svg>',
    seek: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/></svg>',
    rate: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>',
    join: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>',
    leave: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11h-6"/></svg>',
    notice: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>'
  };

  const send = m => { try { chrome.runtime.sendMessage(m).catch(() => {}); } catch {} };
  const setRoom = s => { room = s ? { ...s, got: performance.now() - (s.age || 0) } : null; };
  const expected = () => room.time + (room.playing ? (performance.now() - room.got) / 1000 * room.rate : 0);

  function avatarColor(name) {
    let h = 0;
    for (const ch of String(name || '?')) h = ((h << 5) - h + ch.charCodeAt(0)) | 0;
    return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
  }

  function makeAvatar(name) {
    const clean = String(name || '?').trim();
    const av = document.createElement('span');
    av.className = 'avatar';
    av.style.background = avatarColor(clean);
    av.textContent = (clean[0] || '?').toUpperCase();
    av.title = clean || 'Guest';
    return av;
  }

  function makeChatItem(m, className) {
    const row = document.createElement('div');
    row.className = className;

    const pill = document.createElement('div');
    pill.className = 'msg-pill';

    const who = document.createElement('span');
    who.className = 'msg-name';
    who.textContent = m.name || 'Guest';

    const body = document.createElement('span');
    body.className = 'msg-text';
    body.textContent = m.text;

    pill.append(who, body);
    row.append(makeAvatar(m.name), pill);
    return row;
  }

  function makeFlag(text, kind = 'notice', extraClass = '') {
    const wrap = document.createElement('div');
    wrap.className = `flag-row ${extraClass}`.trim();
    const pill = document.createElement('span');
    pill.className = 'flag-pill';
    const icon = document.createElement('span');
    icon.className = 'flag-icon';
    icon.innerHTML = ICONS[kind] || ICONS.notice;
    const label = document.createElement('span');
    label.textContent = text;
    pill.append(icon, label);
    wrap.append(pill);
    return wrap;
  }

  function findVideo() {
    const area = v => v.clientWidth * v.clientHeight;
    return [...document.querySelectorAll('video')]
      .filter(v => v.clientWidth > 200)
      .sort((a, b) => area(b) - area(a))[0] || null;
  }

  function apply() {
    if (!video || !room || video.readyState < 1) return;
    if (Math.abs(video.playbackRate - room.rate) > 0.01) video.playbackRate = room.rate;
    const target = expected(), slack = room.playing ? 1.5 : 0.5;
    if (!video.seeking && Math.abs(video.currentTime - target) > slack) {
      seekTarget = target; video.currentTime = target;
    }
    if (!room.playing && !video.paused) video.pause();
    if (room.playing && video.paused && !video.ended)
      video.play().catch(() => send({ type: 'notice', text: 'Click play once so this page allows playback.' }));
  }

  // Only report changes the person made: anything matching the room state is an echo
  function onEvent(e) {
    if (!on || e.target !== video) return;
    const t = video.currentTime, rate = video.playbackRate;
    if (e.type === 'seeked') {
      const ours = seekTarget !== null && Math.abs(t - seekTarget) < 1;
      seekTarget = null;
      if (ours || (room && Math.abs(t - expected()) < 1.5)) return;
    }
    if (e.type === 'play' && room?.playing) return;
    if (e.type === 'pause' && (room?.playing === false || video.ended)) return;
    if (e.type === 'ratechange' && room && Math.abs(rate - room.rate) < 0.01) return;
    const state = { playing: !video.paused, time: t, rate };
    lastAction = performance.now();
    setRoom(state);
    send({ type: 'sync', state });
  }

  function bind() {
    const v = on ? findVideo() : null;
    if (v === video) return;
    EVENTS.forEach(n => video?.removeEventListener(n, onEvent));
    video = v; seekTarget = null;
    EVENTS.forEach(n => video?.addEventListener(n, onEvent));
    apply();
  }

  function syncButtonIcon() {
    if (!ui) return;
    const open = !ui.panel.hidden;
    ui.iconBadge.innerHTML = open ? ICONS.close : ICONS.message;
    ui.chatBtn.setAttribute('aria-expanded', String(open));
    ui.chatBtn.title = open ? 'Close chat' : 'Open chat';
  }

  function buildUI() {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      :host {
        all: initial;
        --bg: #c8ea9f;
        --dot: #86b969;
        --ink: #1a3827;
        --ink-muted: #56705d;
        --input-bg: #f8fcf2;
        --lime: #e4fa6c;
        --lime-hover: #ecff85;
        --sage: #e1f4bd;
        --shadow: 2px 3px 0 var(--ink);
        --font: system-ui, -apple-system, 'Segoe UI', sans-serif;
        --mono: ui-monospace, 'Cascadia Code', Consolas, monospace;
      }
      * {
        box-sizing: border-box;
        font-family: var(--font);
      }
      .dock {
        position: fixed;
        right: 18px;
        bottom: 124px;
        z-index: 2147483647;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 10px;
      }
      .bubbles {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 8px;
        pointer-events: none;
      }
      @keyframes popIn {
        from { opacity: 0; transform: translateY(6px) scale(0.96); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }
      .bubble-row {
        display: flex;
        align-items: center;
        gap: 8px;
        max-width: 300px;
        animation: popIn 160ms ease-out;
      }
      .bubble-row .msg-pill {
        box-shadow: var(--shadow);
      }
      .panel {
        width: 320px;
        background-color: var(--bg);
        background-image: radial-gradient(var(--dot) 1.35px, transparent 1.35px);
        background-size: 16px 16px;
        border: 2px solid var(--ink);
        border-radius: 14px;
        box-shadow: 3px 4px 0 var(--ink);
        overflow: hidden;
        animation: popIn 150ms ease-out;
      }
      .panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        border-bottom: 2px solid var(--ink);
        background: var(--lime);
      }
      .panel-title {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--ink);
        letter-spacing: -0.01em;
      }
      .room-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 999px;
        background: var(--ink);
        color: var(--input-bg);
        font: 500 11px/1 var(--mono);
      }
      .room-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--lime);
      }
      .log {
        height: 280px;
        overflow-y: auto;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .log::-webkit-scrollbar {
        width: 8px;
      }
      .log::-webkit-scrollbar-thumb {
        background: rgba(26, 56, 39, 0.3);
        border-radius: 999px;
        border: 2px solid transparent;
        background-clip: content-box;
      }
      .log::-webkit-scrollbar-thumb:hover {
        background: rgba(26, 56, 39, 0.5);
        background-clip: content-box;
      }
      .msg-row {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      .avatar {
        width: 28px;
        height: 28px;
        flex-shrink: 0;
        border-radius: 50%;
        border: 1.5px solid var(--ink);
        box-shadow: 1px 2px 0 var(--ink);
        color: var(--ink);
        display: grid;
        place-items: center;
        font-size: 12.5px;
        font-weight: 800;
        line-height: 1;
        user-select: none;
      }
      .msg-pill {
        background: var(--input-bg);
        color: var(--ink);
        border: 2px solid var(--ink);
        border-radius: 12px;
        padding: 6px 11px;
        box-shadow: 1.5px 2px 0 var(--ink);
        min-width: 0;
        max-width: 256px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        overflow-wrap: anywhere;
      }
      .msg-name {
        font-size: 11px;
        font-weight: 700;
        color: var(--ink-muted);
        line-height: 1.15;
      }
      .msg-text {
        font-size: 13px;
        font-weight: 600;
        color: var(--ink);
        line-height: 1.35;
      }
      .flag-row {
        display: flex;
        justify-content: center;
        margin: 1px 0;
      }
      .flag-row.bubble-flag {
        justify-content: flex-end;
        animation: popIn 160ms ease-out;
      }
      .flag-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 999px;
        background: var(--ink);
        color: var(--input-bg);
        font: 500 11px/1.2 var(--mono);
        box-shadow: 1px 2px 0 rgba(26, 56, 39, 0.25);
        max-width: 290px;
        overflow-wrap: anywhere;
      }
      .flag-icon {
        display: inline-flex;
        color: var(--lime);
        flex-shrink: 0;
      }
      .composer {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 12px 12px;
        border-top: 2px solid var(--ink);
        background: var(--sage);
      }
      input {
        flex: 1;
        min-width: 0;
        padding: 9px 12px;
        background: var(--input-bg);
        color: var(--ink);
        border: 2px solid var(--ink);
        border-radius: 10px;
        box-shadow: var(--shadow);
        font: 600 13px/1.2 var(--font);
        outline: none;
      }
      input::placeholder {
        color: var(--ink-muted);
        font-weight: 600;
      }
      input:focus {
        transform: translate(-1px, -1px);
        box-shadow: 3px 4px 0 var(--ink);
      }
      .send-btn {
        width: 38px;
        height: 36px;
        padding: 0;
        flex-shrink: 0;
        display: grid;
        place-items: center;
        background: var(--lime);
        border: 2px solid var(--ink);
        border-radius: 10px;
        box-shadow: var(--shadow);
        cursor: pointer;
        transition: transform 80ms ease, box-shadow 80ms ease, background 120ms ease;
      }
      .send-btn:hover {
        background: var(--lime-hover);
      }
      .send-btn:active, .chat-btn:active {
        transform: translate(1px, 2px);
        box-shadow: 1px 1px 0 var(--ink);
      }
      .chat-btn {
        width: 48px;
        height: 44px;
        padding: 0;
        display: grid;
        place-items: center;
        background: var(--lime);
        border: 2px solid var(--ink);
        border-radius: 12px;
        box-shadow: var(--shadow);
        cursor: pointer;
        transition: transform 80ms ease, box-shadow 80ms ease, background 120ms ease;
      }
      .chat-btn:hover {
        background: var(--lime-hover);
      }
      .icon-badge {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: var(--input-bg);
        border: 1.5px solid var(--ink);
        display: grid;
        place-items: center;
      }
      [hidden] {
        display: none;
      }
    </style>
    <div class="dock">
      <div class="bubbles"></div>
      <div class="panel" hidden>
        <div class="panel-header">
          <span class="panel-title">Watch Party Chat</span>
          <span class="room-badge" hidden><span class="room-dot"></span><span class="room-code"></span></span>
        </div>
        <div class="log"></div>
        <div class="composer">
          <input maxlength="500" placeholder="Message, then Enter">
          <button class="send-btn" type="button" aria-label="Send message">${ICONS.send}</button>
        </div>
      </div>
      <button class="chat-btn" type="button" aria-label="Toggle chat panel" aria-expanded="false" title="Open chat">
        <span class="icon-badge">${ICONS.message}</span>
      </button>
    </div>`;

    const $ = s => root.querySelector(s);
    const panel = $('.panel');
    const logEl = $('.log');
    const chatBtn = $('.chat-btn');
    const iconBadge = $('.icon-badge');
    const input = $('input');
    const sendBtn = $('.send-btn');
    const roomBadge = $('.room-badge');
    const roomCodeEl = $('.room-code');

    const submit = () => {
      const text = input.value.trim();
      if (!text) return;
      send({ type: 'chat', text });
      input.value = '';
    };

    chatBtn.onclick = () => {
      panel.hidden = !panel.hidden;
      syncButtonIcon();
      if (!panel.hidden) { logEl.scrollTop = 1e9; input.focus(); }
    };
    chatBtn.hidden = !showChat;

    sendBtn.onclick = submit;
    input.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) submit();
    };

    // Stop typing from triggering the site's player shortcuts
    ['keydown', 'keyup', 'keypress'].forEach(n => host.addEventListener(n, e => e.stopPropagation()));
    document.documentElement.append(host);
    document.addEventListener('fullscreenchange', () => {
      const f = document.fullscreenElement;
      (f && !/^(VIDEO|IFRAME)$/.test(f.tagName) ? f : document.documentElement).append(host);
    });
    return { host, log: logEl, bubbles: $('.bubbles'), panel, chatBtn, iconBadge, roomBadge, roomCodeEl };
  }

  function showBubble(el) {
    ui.bubbles.append(el);
    setTimeout(() => el.remove(), secs * 1000);
  }

  function renderLogItem(m) {
    const el = m.system ? makeFlag(m.text, m.kind) : makeChatItem(m, 'msg-row');
    ui.log.append(el);
    ui.log.scrollTop = 1e9;
  }

  function updateRoomBadge() {
    if (!ui) return;
    if (roomCode) {
      ui.roomCodeEl.textContent = `Room ${roomCode}`;
      ui.roomBadge.hidden = false;
    } else {
      ui.roomBadge.hidden = true;
    }
  }

  function handle(m) {
    if (!m) return;
    if (m.type === 'state') {
      if (m.tick && (performance.now() - lastAction < 2000 || video?.readyState < 3)) return;
      setRoom(m.state); apply();
    } else if (m.type === 'chat' && ui) {
      renderLogItem(m.msg);
      if (ui.panel.hidden) {
        showBubble(m.msg.system
          ? makeFlag(m.msg.text, m.msg.kind, 'bubble-flag')
          : makeChatItem(m.msg, 'bubble-row'));
      }
    } else if (m.type === 'notice' && ui) {
      showBubble(makeFlag(m.text, 'notice', 'bubble-flag'));
    } else if (m.type === 'toggleChat') {
      showChat = Boolean(m.showChat);
      if (ui) {
        ui.chatBtn.hidden = !showChat;
        if (!showChat) { ui.panel.hidden = true; syncButtonIcon(); }
      }
    } else if (m.type === 'session' || 'on' in m) {
      on = m.on; secs = m.secs || secs;
      if (typeof m.showChat === 'boolean') showChat = m.showChat;
      if (typeof m.code === 'string') roomCode = m.code;
      setRoom(on ? m.state : null);
      if (isTop && on) {
        ui ||= buildUI();
        ui.chatBtn.hidden = !showChat;
        if (!showChat) { ui.panel.hidden = true; syncButtonIcon(); }
        updateRoomBadge();
        ui.log.textContent = '';
        (m.history || []).forEach(renderLogItem);
      }
      if (!on && ui) { ui.host.remove(); ui = null; roomCode = ''; }
      bind(); apply();
    }
  }

  chrome.runtime.onMessage.addListener(m => { handle(m); });
  chrome.runtime.sendMessage({ type: 'hello' }).then(handle).catch(() => {});
  setInterval(bind, 1000);
})();
