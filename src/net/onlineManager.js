// Serverless P2P WebRTC Multiplayer Manager for LF2 Reborn (100% Static GitHub Pages compatible!)
// Signaling strategy:
//   1. Primary: PeerJS Cloud WSS (wss://0.peerjs.com:443) for instant 4-char Room Codes & ?join=CODE invite links
//   2. Parallel Same-Device: BroadcastChannel('lf2-reborn-signal-v1') for instant dual-tab local WebRTC P2P
//   3. Backup Zero-Server: Manual compressed SDP Offer/Answer Copy-Paste (works even with zero signaling server!)
// Transport:
//   - Dual WebRTC DataChannels: 'lf2-ctrl' (reliable ordered lobby/start/rematch/ping) + 'lf2-fast' (unreliable low-latency 30Hz combat)

const PEERJS_WS_BASE = 'wss://0.peerjs.com:443/peerjs?key=peerjs';
const PEERJS_VERSION = '1.5.5';
const ROOM_PREFIX = 'lf2r-';
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    {
      urls: [
        'turn:eu-0.turn.peerjs.com:3478',
        'turn:us-0.turn.peerjs.com:3478',
      ],
      username: 'peerjs',
      credential: 'peerjsp',
    },
  ],
  sdpSemantics: 'unified-plan',
};

export function generateRoomCode(len = 4) {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return out;
}

export function normalizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function encodeToken(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeToken(token) {
  const clean = String(token || '').trim().replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const bin = atob(clean + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}

export class OnlineManager {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.role = null; // 'host' | 'guest' | null
    this.roomCode = '';
    this.peerId = '';
    this.remotePeerId = '';
    this.connectionId = '';
    this.state = 'idle'; // 'idle' | 'hosting' | 'joining' | 'connected' | 'error'
    this.pingMs = null;

    this.ws = null;
    this.wsOpen = false;
    this.heartbeatTimer = null;
    this.pingTimer = null;
    this.joinTimeoutTimer = null;
    this.bc = null;

    this.pc = null;
    this.ctrlChannel = null;
    this.fastChannel = null;
    this.pendingIce = [];
    this.remoteDescSet = false;
    this.signalingVia = null; // 'peerjs' | 'local' | 'manual'
    this.outboundQueue = [];
  }

  get isConnected() {
    return this.state === 'connected' && this.ctrlChannel?.readyState === 'open';
  }

  getInviteUrl() {
    if (!this.roomCode) return window.location.href;
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('join', this.roomCode);
    return url.toString();
  }

  setStatus(state, detail = '') {
    this.state = state;
    this.cb.onStatus?.(state, detail, this);
  }

  // === HOST A ROOM ===
  hostRoom(preferredCode = '') {
    this.disconnect(false);
    this.role = 'host';
    this.roomCode = normalizeRoomCode(preferredCode) || generateRoomCode(4);
    this.peerId = `${ROOM_PREFIX}${this.roomCode}`;
    this.remotePeerId = '';
    this.setStatus('hosting', 'Connecting to lobby...');

    this.setupLocalBroadcast();
    this.connectSignalingWs(
      this.peerId,
      () => {
        if (this.state === 'hosting') {
          this.setStatus('hosting', 'Waiting for friend...');
        }
      },
      () => {
        if (this.state === 'hosting') {
          this.setStatus('hosting', 'Room ready (Local / Direct Code fallback)');
        }
      }
    );
    return this.roomCode;
  }

  // === JOIN A FRIEND'S ROOM ===
  joinRoom(code) {
    const clean = normalizeRoomCode(code);
    if (clean.length < 4) {
      this.setStatus('error', 'Enter a valid 4-character Room Code');
      return false;
    }

    this.disconnect(false);
    this.role = 'guest';
    this.roomCode = clean;
    const rand = Math.random().toString(36).slice(2, 7);
    this.peerId = `${ROOM_PREFIX}${clean}-g${rand}`;
    this.remotePeerId = `${ROOM_PREFIX}${clean}`;
    this.connectionId = `dc_${rand}_${Date.now().toString(36)}`;
    this.setStatus('joining', `Connecting to room ${clean}...`);

    this.setupLocalBroadcast();
    let offerStarted = false;
    const triggerOffer = () => {
      if (offerStarted || this.state === 'connected') return;
      offerStarted = true;
      this.startGuestOffer();
    };

    // Start local check quickly for dual-tab / same-device testing, AND PeerJS WS for internet play!
    this.connectSignalingWs(
      this.peerId,
      () => triggerOffer(),
      () => {
        if (this.role === 'guest' && this.state === 'joining') {
          triggerOffer();
        }
      }
    );

    // If PeerJS WS takes > 700ms, still allow local BroadcastChannel handshake immediately
    setTimeout(() => {
      if (this.role === 'guest' && this.state === 'joining') {
        triggerOffer();
      }
    }, 700);

    this.joinTimeoutTimer = setTimeout(() => {
      if (this.state === 'joining') {
        this.setStatus('error', `Could not reach room ${clean}. Verify code or try Direct Code.`);
      }
    }, 18000);

    return true;
  }

  // === MANUAL ZERO-SERVER FALLBACK (HOST CREATES OFFER TOKEN) ===
  async createManualOffer() {
    this.disconnect(false);
    this.role = 'host';
    this.signalingVia = 'manual';
    this.roomCode = generateRoomCode(4);
    this.setStatus('hosting', 'Generating direct invite code...');

    this.createPeerConnection(true);
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await this.waitForIceGathering(this.pc, 3500);

    const token = encodeToken({
      v: 1,
      t: 'offer',
      r: this.roomCode,
      sdp: this.pc.localDescription.sdp,
    });
    this.setStatus('hosting', 'Share Offer Code with friend, then paste their Answer Code');
    return token;
  }

  // === MANUAL ZERO-SERVER FALLBACK (GUEST ACCEPTS OFFER -> RETURNS ANSWER TOKEN) ===
  async acceptManualOffer(offerToken) {
    let data;
    try {
      data = decodeToken(offerToken);
      if (!data || data.t !== 'offer' || !data.sdp) throw new Error('bad');
    } catch {
      this.setStatus('error', 'Invalid Direct Offer Code');
      return null;
    }

    this.disconnect(false);
    this.role = 'guest';
    this.signalingVia = 'manual';
    this.roomCode = normalizeRoomCode(data.r) || 'P2P';
    this.setStatus('joining', 'Generating answer code...');

    this.createPeerConnection(false);
    await this.pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
    this.remoteDescSet = true;
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await this.waitForIceGathering(this.pc, 3500);

    const answerToken = encodeToken({
      v: 1,
      t: 'answer',
      sdp: this.pc.localDescription.sdp,
    });
    this.setStatus('joining', 'Send Answer Code back to Host to connect');
    return answerToken;
  }

  // === MANUAL ZERO-SERVER FALLBACK (HOST APPLIES GUEST ANSWER TOKEN) ===
  async applyManualAnswer(answerToken) {
    if (!this.pc || this.role !== 'host') {
      this.setStatus('error', 'Create a Direct Offer Code first');
      return false;
    }
    try {
      const data = decodeToken(answerToken);
      if (!data || data.t !== 'answer' || !data.sdp) throw new Error('bad');
      await this.pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
      this.remoteDescSet = true;
      this.setStatus('joining', 'Linking directly...');
      return true;
    } catch {
      this.setStatus('error', 'Invalid Direct Answer Code');
      return false;
    }
  }

  waitForIceGathering(pc, timeoutMs = 3500) {
    return new Promise((resolve) => {
      if (pc.iceGatheringState === 'complete') {
        resolve();
        return;
      }
      const done = () => {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      };
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') done();
      };
      const timer = setTimeout(done, timeoutMs);
      pc.addEventListener('icegatheringstatechange', onChange);
    });
  }

  // === SIGNALING: PEERJS CLOUD WEBSOCKET ===
  connectSignalingWs(id, onOpenReady, onFallback) {
    if (typeof WebSocket === 'undefined') {
      onFallback?.();
      return;
    }
    const token = Math.random().toString(36).slice(2, 12);
    const wsUrl = `${PEERJS_WS_BASE}&id=${encodeURIComponent(id)}&token=${token}&version=${PEERJS_VERSION}`;
    let openedOnce = false;

    try {
      this.ws = new WebSocket(wsUrl);
    } catch {
      onFallback?.();
      return;
    }

    this.ws.onopen = () => {
      this.wsOpen = true;
      openedOnce = true;
      this.startHeartbeat();
    };

    this.ws.onmessage = (evt) => {
      let msg;
      try {
        msg = JSON.parse(evt.data);
      } catch {
        return;
      }
      if (!msg || !msg.type) return;

      if (msg.type === 'OPEN') {
        this.flushOutboundQueue();
        onOpenReady?.();
      } else if (msg.type === 'ID-TAKEN') {
        if (this.role === 'host') {
          // Transparently pick another fresh code if collision occurs
          this.hostRoom(generateRoomCode(4));
        }
      } else if (msg.type === 'ERROR' || msg.type === 'EXPIRE') {
        if (this.state === 'joining' && this.signalingVia !== 'local') {
          // Delay briefly in case same-device BroadcastChannel answers first
          setTimeout(() => {
            if (this.state === 'joining' && this.signalingVia !== 'local') {
              this.setStatus('error', `Room ${this.roomCode} not found or offline`);
            }
          }, 900);
        }
      } else if (msg.type === 'OFFER' || msg.type === 'ANSWER' || msg.type === 'CANDIDATE') {
        this.handleSignalMessage(msg, 'peerjs');
      }
    };

    this.ws.onerror = () => {
      this.wsOpen = false;
      if (!openedOnce) onFallback?.();
    };

    this.ws.onclose = () => {
      this.wsOpen = false;
      clearInterval(this.heartbeatTimer);
      if (!openedOnce) onFallback?.();
    };
  }

  startHeartbeat() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: 'HEARTBEAT' }));
        } catch {
          // ignore
        }
      }
    }, 5000);
  }

  setupLocalBroadcast() {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.bc = new BroadcastChannel('lf2-reborn-signal-v1');
      this.bc.onmessage = (evt) => {
        const msg = evt.data;
        if (!msg || msg.dst !== this.peerId || msg.src === this.peerId) return;
        this.handleSignalMessage(msg, 'local');
      };
    } catch {
      this.bc = null;
    }
  }

  sendSignal(msg) {
    const wrapped = { ...msg, src: this.peerId };
    // Send over PeerJS Cloud if open (otherwise queue until OPEN), AND mirror on BroadcastChannel for local dual-tab
    if (this.bc) {
      try {
        this.bc.postMessage(wrapped);
      } catch {
        // ignore
      }
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(msg));
      } catch {
        // ignore
      }
    } else if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      this.outboundQueue.push(msg);
    }
  }

  flushOutboundQueue() {
    while (this.outboundQueue.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
      const m = this.outboundQueue.shift();
      try {
        this.ws.send(JSON.stringify(m));
      } catch {
        break;
      }
    }
  }

  // === WEBRTC CONNECTION SETUP ===
  createPeerConnection(createChannels) {
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
    }
    this.pendingIce = [];
    this.remoteDescSet = false;
    this.ctrlChannel = null;
    this.fastChannel = null;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;

    pc.onicecandidate = (evt) => {
      if (!evt.candidate || !evt.candidate.candidate) return;
      if (this.signalingVia === 'manual' || !this.remotePeerId) return;
      this.sendSignal({
        type: 'CANDIDATE',
        dst: this.remotePeerId,
        payload: {
          candidate: evt.candidate,
          type: 'data',
          connectionId: this.connectionId,
        },
      });
    };

    pc.oniceconnectionstatechange = () => {
      const st = pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') {
        clearTimeout(this.iceGraceTimer);
        this.iceGraceTimer = null;
      } else if (st === 'failed' || st === 'closed') {
        clearTimeout(this.iceGraceTimer);
        if (this.state === 'connected') {
          this.handlePeerDropped();
        }
      } else if (st === 'disconnected') {
        clearTimeout(this.iceGraceTimer);
        this.iceGraceTimer = setTimeout(() => {
          if (this.pc === pc && pc.iceConnectionState === 'disconnected' && this.state === 'connected') {
            this.handlePeerDropped();
          }
        }, 3500);
      }
    };

    pc.ondatachannel = (evt) => {
      this.bindDataChannel(evt.channel);
    };

    if (createChannels) {
      const ctrl = pc.createDataChannel('lf2-ctrl', { ordered: true });
      const fast = pc.createDataChannel('lf2-fast', { ordered: false, maxRetransmits: 0 });
      this.bindDataChannel(ctrl);
      this.bindDataChannel(fast);
    }

    return pc;
  }

  bindDataChannel(ch) {
    if (!ch) return;
    if (ch.label === 'lf2-fast') {
      this.fastChannel = ch;
    } else {
      this.ctrlChannel = ch;
    }

    ch.onopen = () => {
      if (this.ctrlChannel?.readyState === 'open' && this.state !== 'connected') {
        clearTimeout(this.joinTimeoutTimer);
        this.setStatus('connected', 'Connected!');
        this.startPingLoop();
        this.cb.onConnected?.(this.role, this.roomCode);
      }
    };

    ch.onclose = () => {
      if (ch === this.ctrlChannel && this.state === 'connected') {
        this.handlePeerDropped();
      }
    };

    ch.onmessage = (evt) => {
      let msg;
      try {
        msg = JSON.parse(evt.data);
      } catch {
        return;
      }
      if (!msg || !msg.t) return;

      if (msg.t === 'ping') {
        this.sendReliable({ t: 'pong', ts: msg.ts });
        return;
      }
      if (msg.t === 'pong') {
        this.pingMs = Math.max(1, Math.round(performance.now() - msg.ts));
        this.cb.onPing?.(this.pingMs);
        return;
      }
      this.cb.onMessage?.(msg);
    };
  }

  async startGuestOffer() {
    if (this.role !== 'guest') return;
    this.createPeerConnection(true);
    try {
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      this.sendSignal({
        type: 'OFFER',
        dst: this.remotePeerId,
        payload: {
          sdp: offer,
          type: 'data',
          connectionId: this.connectionId,
          label: 'lf2-ctrl',
          reliable: true,
          serialization: 'json',
        },
      });
    } catch (err) {
      this.setStatus('error', `WebRTC offer failed: ${err?.message || err}`);
    }
  }

  async handleSignalMessage(msg, via) {
    if (msg.type === 'OFFER' && this.role === 'host') {
      const incomingCid = msg.payload?.connectionId || '';
      // Reject duplicate offers (e.g. received on both BroadcastChannel & PeerJS WS) or late offers once connected
      if (this.state === 'connected' || (incomingCid && this.connectionId === incomingCid && this.pc)) return;
      this.signalingVia = via;
      this.remotePeerId = msg.src;
      this.connectionId = incomingCid || `dc_${Date.now()}`;

      this.createPeerConnection(false);
      try {
        await this.pc.setRemoteDescription(new RTCSessionDescription(msg.payload.sdp));
        this.remoteDescSet = true;
        await this.flushPendingIce();
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        this.sendSignal({
          type: 'ANSWER',
          dst: this.remotePeerId,
          payload: {
            sdp: answer,
            type: 'data',
            connectionId: this.connectionId,
          },
        });
      } catch (err) {
        this.setStatus('error', `Failed to answer friend: ${err?.message || err}`);
      }
    } else if (msg.type === 'ANSWER' && this.role === 'guest') {
      if (!this.pc || this.remoteDescSet) return;
      this.signalingVia = via;
      try {
        await this.pc.setRemoteDescription(new RTCSessionDescription(msg.payload.sdp));
        this.remoteDescSet = true;
        await this.flushPendingIce();
      } catch (err) {
        this.setStatus('error', `Failed to apply answer: ${err?.message || err}`);
      }
    } else if (msg.type === 'CANDIDATE') {
      const cand = msg.payload?.candidate;
      if (!cand) return;
      if (this.pc && this.remoteDescSet) {
        try {
          await this.pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {
          // ignore late/duplicate ICE
        }
      } else {
        this.pendingIce.push(cand);
      }
    }
  }

  async flushPendingIce() {
    if (!this.pc) return;
    while (this.pendingIce.length > 0) {
      const c = this.pendingIce.shift();
      try {
        await this.pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore
      }
    }
  }

  startPingLoop() {
    clearInterval(this.pingTimer);
    const sendPing = () => {
      if (this.isConnected) {
        this.sendReliable({ t: 'ping', ts: performance.now() });
      }
    };
    sendPing();
    this.pingTimer = setInterval(sendPing, 1600);
  }

  sendReliable(msg) {
    if (this.ctrlChannel?.readyState === 'open') {
      try {
        this.ctrlChannel.send(JSON.stringify(msg));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  sendFast(msg) {
    const ch = this.fastChannel?.readyState === 'open' ? this.fastChannel : this.ctrlChannel;
    if (ch?.readyState === 'open') {
      // Avoid saturating send buffer on congested 4G links
      if (ch.bufferedAmount > 32768) return false;
      try {
        ch.send(JSON.stringify(msg));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  handlePeerDropped() {
    const wasConnected = this.state === 'connected';
    this.cleanupTransport();
    this.setStatus('idle', 'Disconnected');
    if (wasConnected) {
      this.cb.onDisconnected?.();
    }
  }

  cleanupTransport() {
    clearInterval(this.heartbeatTimer);
    clearInterval(this.pingTimer);
    clearTimeout(this.joinTimeoutTimer);
    clearTimeout(this.iceGraceTimer);
    this.iceGraceTimer = null;
    this.pingMs = null;
    this.outboundQueue = [];
    this.pendingIce = [];
    this.remoteDescSet = false;

    if (this.ctrlChannel) {
      try { this.ctrlChannel.onclose = null; this.ctrlChannel.close(); } catch {}
      this.ctrlChannel = null;
    }
    if (this.fastChannel) {
      try { this.fastChannel.close(); } catch {}
      this.fastChannel = null;
    }
    if (this.pc) {
      try { this.pc.oniceconnectionstatechange = null; this.pc.close(); } catch {}
      this.pc = null;
    }
    if (this.ws) {
      try { this.ws.onclose = null; this.ws.close(); } catch {}
      this.ws = null;
      this.wsOpen = false;
    }
    if (this.bc) {
      try { this.bc.close(); } catch {}
      this.bc = null;
    }
  }

  disconnect(notify = false) {
    if (this.isConnected) {
      this.sendReliable({ t: 'leave' });
    }
    const wasConnected = this.state === 'connected';
    this.cleanupTransport();
    this.role = null;
    this.roomCode = '';
    this.remotePeerId = '';
    this.signalingVia = null;
    this.setStatus('idle', '');
    if (notify && wasConnected) {
      this.cb.onDisconnected?.();
    }
  }
}

// Compact bitmask helpers for zero-overhead 30Hz input transmission
export function packInput(inp) {
  let m = 0;
  if (inp.left) m |= 1;
  if (inp.right) m |= 2;
  if (inp.up) m |= 4;
  if (inp.down) m |= 8;
  if (inp.attack) m |= 16;
  if (inp.jump) m |= 32;
  if (inp.defend) m |= 64;
  if (inp.run) m |= 128;
  return m;
}

export function unpackInput(m, quickSkill = -1) {
  return {
    left: Boolean(m & 1),
    right: Boolean(m & 2),
    up: Boolean(m & 4),
    down: Boolean(m & 8),
    attack: Boolean(m & 16),
    jump: Boolean(m & 32),
    defend: Boolean(m & 64),
    run: Boolean(m & 128),
    quickSkill: typeof quickSkill === 'number' ? quickSkill : -1,
  };
}
