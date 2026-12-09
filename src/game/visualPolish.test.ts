import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEmberSparkState,
  computeSanctuaryRimDecorPositions,
  computeSmokePuffState,
  computeTitleCameraPose,
  computeVerticalGradientWeight,
} from './visualPolish';

describe('visualPolish pure helpers', () => {
  it('computeVerticalGradientWeight maps minY..maxY smoothly to 0..1', () => {
    assert.equal(computeVerticalGradientWeight(0, 0, 4), 0);
    assert.equal(computeVerticalGradientWeight(4, 0, 4), 1);
    assert.equal(computeVerticalGradientWeight(2, 0, 4), 0.5);
    assert.equal(computeVerticalGradientWeight(-5, 0, 4), 0);
    assert.equal(computeVerticalGradientWeight(10, 0, 4), 1);
    assert.equal(computeVerticalGradientWeight(3, 3, 3), 0.5);
  });

  it('computeTitleCameraPose stays strictly in front of the Sanctuary and never clips the Lantern Arch', () => {
    for (let t = 0; t < 120; t += 0.5) {
      const pose = computeTitleCameraPose(t);
      assert.ok(pose.pos.z > 14.5, `Camera drifted too close/behind arch at t=${t}: z=${pose.pos.z}`);
      assert.ok(pose.pos.y > 4.5 && pose.pos.y < 6.5, `Camera height out of framing band: y=${pose.pos.y}`);
      // Look-at target stays slightly left of world X=0 so Campfire/Player/right QQs frame center-right
      assert.ok(pose.lookAt.x < -1.5, `Expected lookAt.x < -1.5 for center-right framing, got ${pose.lookAt.x}`);
      assert.ok(pose.pos.x < -3.0 && pose.pos.x > -8.5, `Expected gentle front-3/4 sway, got x=${pose.pos.x}`);
    }
  });

  it('computeSmokePuffState fades in smoothly, expands upward, and fades out to zero at cycle end', () => {
    const start = computeSmokePuffState(0.0, 0, 1.0, 1.0);
    const mid = computeSmokePuffState(0.32, 0, 1.0, 1.0);
    const end = computeSmokePuffState(0.999, 0, 1.0, 1.0);

    assert.equal(start.opacity, 0);
    assert.ok(mid.opacity > 0.2 && mid.opacity < 0.6, `Unexpected mid smoke opacity: ${mid.opacity}`);
    assert.ok(end.opacity < 0.01, `Expected smoke opacity near zero at cycle end: ${end.opacity}`);
    assert.ok(end.y > mid.y && mid.y > start.y, 'Smoke must drift upward continuously');
    assert.ok(end.scale > mid.scale && mid.scale > start.scale, 'Smoke must expand as it rises');
  });

  it('computeEmberSparkState rises from the hearth and fades gracefully', () => {
    const start = computeEmberSparkState(0.0, 2, 2.5, 0.9);
    const peak = computeEmberSparkState(0.25, 2, 2.5, 0.9);
    const end = computeEmberSparkState(0.99, 2, 2.5, 0.9);

    assert.equal(start.opacity, 0);
    assert.ok(peak.opacity > 0.3, `Expected visible ember spark at peak: ${peak.opacity}`);
    assert.ok(end.opacity < 0.02, `Expected faded ember at cycle end: ${end.opacity}`);
    assert.ok(end.y > peak.y && peak.y > start.y, 'Embers must rise');
    assert.ok(end.scale <= peak.scale, 'Embers shrink as they burn out');
  });

  it('computeSanctuaryRimDecorPositions scatters grass, clover, and pebbles around the stone rim while keeping the front walkway open', () => {
    const items = computeSanctuaryRimDecorPositions(180, 9.45, 11.35, 4207);
    assert.ok(items.length > 140, `Expected dense rim scatter, got ${items.length}`);

    const kinds = new Set(items.map((p) => p.kind));
    assert.ok(kinds.has('grass'), 'Missing rim grass blades');
    assert.ok(kinds.has('clover'), 'Missing rim clover tufts');
    assert.ok(kinds.has('pebble'), 'Missing rim pebbles');

    for (const p of items) {
      const r = Math.hypot(p.x, p.z);
      assert.ok(r >= 9.44 && r <= 11.36, `Rim decor outside expected ring: r=${r}`);
      assert.ok(
        !(p.z > 8.6 && Math.abs(p.x) < 1.85),
        `Rim decor should not clutter front stepping-stone walkway: (${p.x}, ${p.z})`,
      );
    }
  });
});
