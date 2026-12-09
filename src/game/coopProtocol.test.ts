import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COOP_PEER_PREFIX,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  generateRoomCode,
  interpolatePlayerPose,
  isCoopMessage,
  isValidRoomCode,
  lerpAngleShortest,
  normalizeRoomCode,
  roomCodeToPeerId,
} from './coopProtocol';

describe('Co-op Room Code & Protocol Helpers', () => {
  it('generates 4-letter uppercase room codes from unambiguous alphabet', () => {
    let tick = 0;
    const seq = [0.0, 0.25, 0.5, 0.99];
    const code = generateRoomCode(() => seq[tick++ % seq.length]);
    assert.equal(code.length, ROOM_CODE_LENGTH);
    assert.equal(isValidRoomCode(code), true);
    for (const ch of code) {
      assert.ok(ROOM_CODE_ALPHABET.includes(ch), `Unexpected char ${ch}`);
    }
  });

  it('normalizes user-typed room codes cleanly and maps deterministic PeerJS IDs', () => {
    assert.equal(normalizeRoomCode('  a-b 3c d!e '), 'ABCD');
    assert.equal(isValidRoomCode('ABCD'), true);
    assert.equal(isValidRoomCode('ABC'), false);
    assert.equal(isValidRoomCode('AB1D'), false);
    assert.equal(roomCodeToPeerId('krtw'), `${COOP_PEER_PREFIX}KRTW`);
  });

  it('validates Co-op protocol messages and rejects malformed payloads', () => {
    assert.equal(
      isCoopMessage({
        type: 'coop:guest_pose',
        pose: { x: 1, y: 2, z: 3, yaw: 0.5, speed: 4, jumping: false },
      }),
      true,
    );
    assert.equal(
      isCoopMessage({
        type: 'coop:intent',
        intent: { kind: 'depositCampfire' },
      }),
      true,
    );
    assert.equal(
      isCoopMessage({
        type: 'coop:event',
        event: { kind: 'party_start' },
      }),
      true,
    );
    assert.equal(
      isCoopMessage({
        type: 'coop:intent',
        intent: { kind: 'encoreDance' },
      }),
      true,
    );
    assert.equal(
      isCoopMessage({
        type: 'coop:intent',
        intent: { kind: 'mushroomBounce', mushroomId: 'bmush-grove-1' },
      }),
      true,
    );
    assert.equal(
      isCoopMessage({
        type: 'coop:event',
        event: { kind: 'mini_celebration', qqIds: ['qq-1'], leadQQId: 'qq-1' },
      }),
      true,
    );
    assert.equal(isCoopMessage({ type: 'unknown' }), false);
    assert.equal(isCoopMessage(null), false);
    assert.equal(isCoopMessage({ type: 'coop:guest_pose', pose: { x: 'bad' } }), false);
  });

  it('interpolates angles across the -PI/PI wrap-around seam via shortest arc', () => {
    const start = Math.PI - 0.1;
    const end = -Math.PI + 0.1;
    const mid = lerpAngleShortest(start, end, 0.5);
    assert.ok(Math.abs(Math.abs(mid) - Math.PI) < 0.02, `Expected near PI, got ${mid}`);
  });

  it('smoothly lerps nearby player poses and snaps across long party teleports', () => {
    const near = interpolatePlayerPose(
      { x: 0, y: 0, z: 0, yaw: 0, speed: 0, jumping: false },
      { x: 4, y: 2, z: -2, yaw: 1, speed: 6, jumping: true },
      0.5,
    );
    assert.equal(near.x, 2);
    assert.equal(near.y, 1);
    assert.equal(near.z, -1);
    assert.equal(near.jumping, true);

    const far = interpolatePlayerPose(
      { x: 0, y: 0, z: 0, yaw: 0, speed: 0, jumping: false },
      { x: 40, y: 0, z: 40, yaw: 1.5, speed: 0, jumping: false },
      0.2,
    );
    assert.equal(far.x, 40);
    assert.equal(far.z, 40);
  });
});
