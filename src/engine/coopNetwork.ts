import type Peer from 'peerjs';
import type { DataConnection } from 'peerjs';
import {
  generateRoomCode,
  isCoopMessage,
  isValidRoomCode,
  normalizeRoomCode,
  roomCodeToPeerId,
  type CoopMessage,
} from '../game/coopProtocol';

export interface CoopNetworkCallbacks {
  onRoomReady?: (roomCode: string) => void;
  onPeerConnected?: () => void;
  onPeerDisconnected?: (reason: 'peer_closed' | 'error') => void;
  onMessage?: (msg: CoopMessage) => void;
  onError?: (message: string) => void;
}

/**
 * Lightweight PeerJS WebRTC DataConnection wrapper for 2-Player Room-Code Co-op.
 * Uses PeerJS's default public cloud signaling server — no custom backend required.
 */
export class CoopNetworkManager {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private callbacks: CoopNetworkCallbacks = {};
  private roomCode: string | null = null;
  private role: 'idle' | 'host' | 'guest' = 'idle';
  private connectTimeoutId: number | null = null;
  private disposed = false;
  private sessionSeq = 0;

  private async loadPeerConstructor(): Promise<typeof Peer> {
    const mod = await import('peerjs');
    return mod.default;
  }

  setCallbacks(callbacks: CoopNetworkCallbacks): void {
    this.callbacks = callbacks;
  }

  getRoomCode(): string | null {
    return this.roomCode;
  }

  isConnected(): boolean {
    return Boolean(this.conn && this.conn.open);
  }

  /**
   * Host a new 2-player room using a 4-letter uppercase code.
   * Automatically retries a new code if the PeerJS signaling ID is already taken.
   */
  hostRoom(attempt = 0): void {
    this.close();
    this.disposed = false;
    this.role = 'host';

    const code = generateRoomCode();
    this.roomCode = code;
    const peerId = roomCodeToPeerId(code);
    const seq = ++this.sessionSeq;

    void this.loadPeerConstructor()
      .then((PeerCtor) => {
        if (this.disposed || this.sessionSeq !== seq) return;
        const peer = new PeerCtor(peerId, {
          debug: 0,
        });
        this.peer = peer;

        peer.on('open', () => {
          if (this.disposed || this.peer !== peer) return;
          this.callbacks.onRoomReady?.(code);
        });

        peer.on('connection', (incoming) => {
          if (this.disposed || this.peer !== peer) {
            incoming.close();
            return;
          }

          // Single Guest slot: replace any stale previous connection cleanly
          if (this.conn && this.conn !== incoming) {
            try {
              this.conn.removeAllListeners();
              this.conn.close();
            } catch {
              // ignore close errors on stale connection
            }
            this.conn = null;
          }

          this.attachConnection(incoming);
        });

        peer.on('error', (err) => {
          if (this.disposed || this.peer !== peer) return;
          const errType = (err as { type?: string } | null)?.type ?? '';
          if (errType === 'unavailable-id' && attempt < 4) {
            this.hostRoom(attempt + 1);
            return;
          }
          this.callbacks.onError?.(
            errType === 'network' || errType === 'server-error'
              ? 'Could not reach the Co-op matchmaking server. Check your internet connection.'
              : 'Unable to open Co-op room right now. Please try again.',
          );
        });

        peer.on('disconnected', () => {
          if (this.disposed || this.peer !== peer) return;
          // Keep trying to stay reachable on signaling server for reconnects
          try {
            if (!peer.destroyed) peer.reconnect();
          } catch {
            // ignore reconnect errors
          }
        });
      })
      .catch(() => {
        if (this.disposed || this.sessionSeq !== seq) return;
        this.callbacks.onError?.('Unable to load Co-op networking right now. Please try again.');
      });
  }

  /**
   * Join an existing Host's room by 4-letter room code.
   */
  joinRoom(rawCode: string): void {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      this.callbacks.onError?.('Please enter a 4-letter room code.');
      return;
    }

    this.close();
    this.disposed = false;
    this.role = 'guest';
    this.roomCode = code;
    const seq = ++this.sessionSeq;

    void this.loadPeerConstructor()
      .then((PeerCtor) => {
        if (this.disposed || this.sessionSeq !== seq) return;
        const peer = new PeerCtor({
          debug: 0,
        });
        this.peer = peer;

        this.connectTimeoutId = window.setTimeout(() => {
          if (this.disposed || this.peer !== peer) return;
          if (!this.isConnected()) {
            this.callbacks.onError?.(
              `Room ${code} did not respond. Verify the code and make sure the Host room is open.`,
            );
            this.close();
          }
        }, 10500);

        peer.on('open', () => {
          if (this.disposed || this.peer !== peer) return;
          const targetPeerId = roomCodeToPeerId(code);
          const conn = peer.connect(targetPeerId, {
            reliable: true,
            serialization: 'json',
          });
          this.attachConnection(conn);
        });

        peer.on('error', (err) => {
          if (this.disposed || this.peer !== peer) return;
          const errType = (err as { type?: string } | null)?.type ?? '';
          this.clearConnectTimeout();
          if (errType === 'peer-unavailable') {
            this.callbacks.onError?.(
              `Room ${code} was not found. Double-check the 4-letter code with the Host.`,
            );
          } else {
            this.callbacks.onError?.(
              'Could not connect to the Host room. Please check your connection and try again.',
            );
          }
          this.close();
        });
      })
      .catch(() => {
        if (this.disposed || this.sessionSeq !== seq) return;
        this.callbacks.onError?.('Unable to load Co-op networking right now. Please try again.');
      });
  }

  private attachConnection(conn: DataConnection): void {
    this.conn = conn;

    conn.on('open', () => {
      if (this.disposed || this.conn !== conn) return;
      this.clearConnectTimeout();
      this.callbacks.onPeerConnected?.();
    });

    conn.on('data', (raw) => {
      if (this.disposed || this.conn !== conn) return;
      if (isCoopMessage(raw)) {
        this.callbacks.onMessage?.(raw);
      }
    });

    conn.on('close', () => {
      if (this.disposed || this.conn !== conn) return;
      this.conn = null;
      this.callbacks.onPeerDisconnected?.('peer_closed');
    });

    conn.on('error', () => {
      if (this.disposed || this.conn !== conn) return;
      this.conn = null;
      this.callbacks.onPeerDisconnected?.('error');
    });
  }

  send(msg: CoopMessage): boolean {
    if (!this.conn || !this.conn.open) return false;
    try {
      this.conn.send(msg);
      return true;
    } catch {
      return false;
    }
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutId !== null) {
      window.clearTimeout(this.connectTimeoutId);
      this.connectTimeoutId = null;
    }
  }

  close(): void {
    this.disposed = true;
    this.sessionSeq++;
    this.clearConnectTimeout();
    if (this.conn) {
      try {
        this.conn.removeAllListeners();
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.removeAllListeners();
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.role = 'idle';
    this.roomCode = null;
  }
}
