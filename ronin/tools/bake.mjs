// CC0 모션 팩(GLB) → 낭인용 뼈대·몸·모션 데이터(JSON)
// 사용: node tools/bake.mjs <UAL1.glb> <UAL2.glb> <out.json>
import fs from 'fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
globalThis.self = globalThis;
const [,, p1, p2, out] = process.argv;
const load = p => { const b = fs.readFileSync(p); return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); };
const [g1, g2] = [await load(p1), await load(p2)];
const FPS = 30;
const USE1 = ['Idle_Loop','Walk_Loop','Walk_Formal_Loop','Jog_Fwd_Loop','Sprint_Loop','Sword_Idle','Sword_Attack','Roll','Death01','Hit_Chest','Hit_Head','Crouch_Idle_Loop','Jump_Start','Jump_Loop','Jump_Land'];
const USE2 = ['Hit_Knockback','NinjaJump_Start','NinjaJump_Idle_Loop','NinjaJump_Land','Sword_Block','Sword_Dash_RM','Sword_Regular_A','Sword_Regular_A_Rec','Sword_Regular_B','Sword_Regular_B_Rec','Sword_Regular_C','Sword_Regular_Combo','Zombie_Idle_Loop','Zombie_Walk_Fwd_Loop','Zombie_Scratch','LayToIdle'];
const san = s => THREE.PropertyBinding.sanitizeNodeName(s);
const skinOf = g => { let s = []; g.scene.traverse(o => o.isSkinnedMesh && s.push(o)); return s; };
const S1 = skinOf(g1), S2 = skinOf(g2);
const bones2 = S2[0].skeleton.bones, bones1 = S1[0].skeleton.bones;
const map = {};
const special = { root:'root', pelvis:'DEF-hips', spine_01:'DEF-spine.001', spine_02:'DEF-spine.002', spine_03:'DEF-spine.003', neck_01:'DEF-neck', Head:'DEF-head' };
const parts = { clavicle:'shoulder', upperarm:'upper_arm', lowerarm:'forearm', hand:'hand', thigh:'thigh', calf:'shin', foot:'foot', ball:'toe' };
for (const b of bones2) {
  let n = special[b.name], m;
  if (!n && (m = b.name.match(/^(clavicle|upperarm|lowerarm|hand|thigh|calf|foot|ball)_([lr])$/))) n = `DEF-${parts[m[1]]}.${m[2].toUpperCase()}`;
  if (!n && (m = b.name.match(/^(index|middle|ring|pinky|thumb)_0(\d)_([lr])$/))) n = `DEF-${m[1]==='thumb'?'':'f_'}${m[1]}.0${m[2]}.${m[3].toUpperCase()}`;
  if (n) map[b.name] = bones1.find(x => x.name === san(n)) || null;
}
console.log('unmapped', bones2.filter(b => !map[b.name]).map(b => b.name).join(' '));
const wq = o => o.getWorldQuaternion(new THREE.Quaternion()), wp = o => o.getWorldPosition(new THREE.Vector3());
const setup = g => { const m = new THREE.AnimationMixer(g.scene); return (n, t) => { const c = g.animations.find(a => a.name === n); if (!c) throw n; m.stopAllAction(); const a = m.clipAction(c); a.reset().setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.play(); m.setTime(Math.min(t, c.duration - 1e-4)); g.scene.updateMatrixWorld(true); return c; }; };
const pose1 = setup(g1), pose2 = setup(g2);
pose1('A_TPose', 0); pose2('A_TPose', 0);
const ref1 = {}, ref2 = {};
for (const b of bones2) { ref2[b.name] = { q: wq(b), p: wp(b) }; const s = map[b.name]; if (s) ref1[b.name] = { q: wq(s), p: wp(s) }; }
const ratio = ref2.pelvis.p.y / ref1.pelvis.p.y;
for (const n of ['pelvis','Head','hand_l','hand_r','foot_l','ball_l']) console.log(n, ref1[n].p.toArray().map(v=>+v.toFixed(2)), ref2[n].p.toArray().map(v=>+v.toFixed(2)));
// 저장 형식: 프레임마다 뼈별 월드 회전, 골반 월드 위치
const clips = {};
const enc = a => Buffer.from(a.buffer).toString('base64');
function bake(name, dur, sample) {
  const n = Math.max(2, Math.round(dur * FPS) + 1), q = new Int16Array(n * bones2.length * 4), p = new Float32Array(n * 3);
  for (let f = 0; f < n; f++) { const r = sample(Math.min(f / FPS, dur)); r.p.toArray(p, f * 3); r.q.forEach((x, i) => { q[(f*bones2.length+i)*4]=x.x*32767; q[(f*bones2.length+i)*4+1]=x.y*32767; q[(f*bones2.length+i)*4+2]=x.z*32767; q[(f*bones2.length+i)*4+3]=x.w*32767; }); }
  clips[name] = { n, q: enc(q), p: enc(p) };
}
for (const name of USE1) { const d = g1.animations.find(a => a.name === name).duration;
  bake(name, d, t => { pose1(name, t); const qs = []; const by = {};
    bones2.forEach(b => { const s = map[b.name]; let w; if (s) w = wq(s).multiply(ref1[b.name].q.clone().invert()).multiply(ref2[b.name].q); else { const pn = b.parent.name; w = by[pn].clone().multiply(ref2[pn].q.clone().invert()).multiply(ref2[b.name].q); } by[b.name] = w; qs.push(w.normalize()); });
    return { q: qs, p: wp(map.pelvis).multiplyScalar(ratio) }; }); }
for (const name of USE2) { const d = g2.animations.find(a => a.name === name).duration;
  bake(name, d, t => { pose2(name, t); return { q: bones2.map(wq), p: wp(bones2.find(b=>b.name==='pelvis')) }; }); }
// 몸 (A_TPose 기준 월드 좌표로 굽는다)
pose2('A_TPose', 0);
const P = [], N = [], SI = [], SW = [], IX = []; let base = 0;
for (const m of S2) { const g = m.geometry, v = new THREE.Vector3(), c = g.attributes.position.count; const nm = new THREE.Vector3();
  m.skeleton.update(); const g3 = g.index ? g : null;
  const map2 = m.skeleton.bones.map(b => bones2.indexOf(b));
  for (let i = 0; i < c; i++) { v.fromBufferAttribute(g.attributes.position, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z);
    for (let k = 0; k < 4; k++) { SI.push(map2[g.attributes.skinIndex.getComponent(i, k)]); SW.push(g.attributes.skinWeight.getComponent(i, k)); } }
  for (let i = 0; i < g3.index.count; i++) IX.push(g3.index.getX(i) + base); base += c; }
const tmp = new THREE.BufferGeometry(); tmp.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tmp.setIndex(IX); tmp.computeVertexNormals();
const data = { fps: FPS, bones: bones2.map(b => ({ n: b.name, p: bones2.indexOf(b.parent), q: ref2[b.name].q.toArray().map(v=>+v.toFixed(5)), t: ref2[b.name].p.toArray().map(v=>+v.toFixed(5)) })), clips,
  mesh: { p: enc(new Float32Array(P)), n: enc(new Float32Array(tmp.attributes.normal.array)), si: enc(new Uint8Array(SI)), sw: enc(new Float32Array(SW)), ix: enc(new Uint32Array(IX)) } };
fs.writeFileSync(out, JSON.stringify(data)); console.log('verts', P.length/3, 'bytes', fs.statSync(out).size);
