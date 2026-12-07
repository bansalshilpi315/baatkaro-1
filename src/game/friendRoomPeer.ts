import type {
  FriendRoomPacket,
  FriendRoomStatus,
  OnlineRole,
} from './friendRoomProtocol';

export interface FriendRoomStateSnapshot {
  role: OnlineRole;
  status: FriendRoomStatus;
  roomCode: string;
  statusMessage: string;
  errorMessage: string | null;
}

export interface FriendRoomCallbacks {
  onStateChange: (snapshot: FriendRoomStateSnapshot) => void;
  onPacket: (packet: FriendRoomPacket) => void;
  onPeerConnected: (role: 'host' | 'guest', roomCode: string) => void;
  onPeerDisconnected: (reason: string) => void;
}

/**
 * Self-contained offline stub (zero external signaling servers or STUN/WebRTC calls).
 */
export class FriendRoomManager {
  private callbacks: FriendRoomCallbacks;
  private state: FriendRoomStateSnapshot = {
    role: 'offline',
    status: 'idle',
    roomCode: '',
    statusMessage: '',
    errorMessage: null,
  };

  constructor(callbacks: FriendRoomCallbacks) {
    this.callbacks = callbacks;
  }

  public getState(): FriendRoomStateSnapshot {
    return { ...this.state };
  }

  public createRoom(): void {
    this.state = {
      role: 'offline',
      status: 'idle',
      roomCode: '',
      statusMessage: '',
      errorMessage: null,
    };
    this.callbacks.onStateChange({ ...this.state });
  }

  public joinRoom(_rawCode: string): void {
    this.state = {
      role: 'offline',
      status: 'idle',
      roomCode: '',
      statusMessage: '',
      errorMessage: null,
    };
    this.callbacks.onStateChange({ ...this.state });
  }

  public send(_packet: FriendRoomPacket): boolean {
    return false;
  }

  public leaveRoom(): void {
    this.state = {
      role: 'offline',
      status: 'idle',
      roomCode: '',
      statusMessage: '',
      errorMessage: null,
    };
    this.callbacks.onStateChange({ ...this.state });
  }

  public dispose(): void {
    // No external peer connections to tear down
  }
}
