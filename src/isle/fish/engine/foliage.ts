import * as THREE from '../three';

export interface Anim { dir: THREE.Vector3; amp: number; phase: number; fq: number; bend: number }
export const rigid = (bend = 0): Anim => ({ dir: new THREE.Vector3(0, 0, 1), amp: 0, phase: 0, fq: 0, bend });

export class Acc {
  pos: number[] = []; col: number[] = []; sway: number[] = []; fq: number[] = []; bend: number[] = []; flex: number[] = []; idx: number[] = [];
  get count() { return this.pos.length / 3; }
  get empty() { return this.idx.length === 0; }
  /** w = 0 at the root … 1 at the free tip; lag delays the phase so waves travel outward */
  v(p: THREE.Vector3, c: THREE.Color, a: Anim, w = 0, lag = 0): number {
    const i = this.pos.length / 3;
    this.pos.push(p.x, p.y, p.z);
    this.col.push(c.r, c.g, c.b);
    const k = a.amp * w;
    this.sway.push(a.dir.x * k, a.dir.y * k, a.dir.z * k, a.phase - lag);
    this.fq.push(a.fq);
    this.bend.push(a.bend);
    this.flex.push(w);
    return i;
  }
  quad(a: number, b: number, c: number, d: number) { this.idx.push(a, b, c, b, d, c); }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sway, 4));
    g.setAttribute('aFq', new THREE.Float32BufferAttribute(this.fq, 1));
    g.setAttribute('aBend', new THREE.Float32BufferAttribute(this.bend, 1));
    g.setAttribute('aFlap', new THREE.Float32BufferAttribute(this.flex.map((w) => w * 0.85), 1));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}
