/** Pure detectors. They get acceleration samples (m/s2, gravity included, Android axes) and keep nothing but a few timestamps. */
export interface Sample { x: number; y: number; z: number; t: number }

const G = 9.81;

/** Face-down: the phone lies flat on its screen and stays there for `holdMs`. */
export class FlipDetector {
  private downSince = -1;
  private upSince = -1;
  private isDown = false;
  private last = -1;
  constructor(private readonly holdMs: number, private readonly releaseMs = 350) {}

  push(s: Sample): 'down' | 'up' | null {
    if (this.last >= 0 && s.t - this.last > 1500) { this.downSince = -1; this.upSince = -1; }
    this.last = s.t;
    const flatDown = s.z < -7.6 && Math.abs(s.x) < 4.5 && Math.abs(s.y) < 4.5;
    const lifted = s.z > -4.5;
    if (!this.isDown) {
      if (flatDown) {
        if (this.downSince < 0) this.downSince = s.t;
        if (s.t - this.downSince >= this.holdMs) { this.isDown = true; this.downSince = -1; this.upSince = -1; return 'down'; }
      } else this.downSince = -1;
    } else if (lifted) {
      if (this.upSince < 0) this.upSince = s.t;
      if (s.t - this.upSince >= this.releaseMs) { this.isDown = false; this.upSince = -1; return 'up'; }
    } else this.upSince = -1;
    return null;
  }
}

const THRESHOLD = { gentle: 9, normal: 13, firm: 17 } as const;
const NEEDED = { gentle: 3, normal: 4, firm: 5 } as const;

/** Deliberate shake: several hard jolts that alternate direction within about a second. */
export class ShakeDetector {
  private g: [number, number, number] | null = null;
  private jolts: { t: number; v: [number, number, number] }[] = [];
  private cooldownUntil = 0;
  private readonly thr: number;
  private readonly need: number;
  constructor(strength: 'gentle' | 'normal' | 'firm') { this.thr = THRESHOLD[strength]; this.need = NEEDED[strength]; }

  push(s: Sample): boolean {
    if (!this.g) { this.g = [s.x, s.y, s.z]; return false; }
    const g = this.g;
    g[0] = g[0] * 0.9 + s.x * 0.1; g[1] = g[1] * 0.9 + s.y * 0.1; g[2] = g[2] * 0.9 + s.z * 0.1;
    if (s.t < this.cooldownUntil) return false;
    const v: [number, number, number] = [s.x - g[0], s.y - g[1], s.z - g[2]];
    const mag = Math.hypot(v[0], v[1], v[2]);
    if (mag < this.thr) return false;
    const last = this.jolts[this.jolts.length - 1];
    if (last) {
      if (s.t - last.t < 90) return false;
      const dot = v[0] * last.v[0] + v[1] * last.v[1] + v[2] * last.v[2];
      if (dot >= 0) return false;
    }
    this.jolts.push({ t: s.t, v });
    this.jolts = this.jolts.filter((j) => s.t - j.t <= 1500);
    if (this.jolts.length >= this.need) { this.jolts = []; this.cooldownUntil = s.t + 2500; return true; }
    return false;
  }
}

export const GRAVITY = G;
// yk-eof
