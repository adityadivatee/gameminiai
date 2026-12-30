import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three';

export const source = new GLTFLoader().loadAsync('./assets/story/Xbot.glb').catch(() => null);

let walks;
source.then((g) => {
  if (!g) return;
  walks = ['walk', 'run'].map((name) => {
    const clip = g.animations.find((a) => a.name === name);
    const tracks = [];
    for (const side of ['Left', 'Right']) {
      for (const [bone, limb, joint] of [
        ['UpLeg', 'Leg', 'hip'],
        ['Leg', 'Leg', 'knee'],
        ['Arm', 'Arm', 'shoulder'],
      ]) {
        const tr = clip.tracks.find((a) => a.name.endsWith(side + bone + '.quaternion'));
        if (tr) tracks.push({ sample: tr.createInterpolant(), limb: side.toLowerCase() + limb, joint });
      }
    }
    return { duration: clip.duration, tracks };
  });
});

const q = new T.Quaternion();
const e = new T.Euler();
const _worldPos = new T.Vector3();
const _worldQuat = new T.Quaternion();
const _parentQuat = new T.Quaternion();

export function gait(rig, phase, weight, running = false) {
  if (!walks || weight < 0.03) return;
  const clip = walks[+running];
  for (const { sample, limb, joint } of clip.tracks) {
    q.fromArray(sample.evaluate((phase % 1) * clip.duration));
    e.setFromQuaternion(q, 'YXZ');
    const node = rig[limb][joint];
    const angle = Math.asin(Math.sin(e.x));
    node.rotation.x = T.MathUtils.lerp(node.rotation.x, joint === 'knee' ? Math.abs(angle) : angle, weight * 0.54);
  }
}

export function guardian(body, night, head, arms, proxyGroup = null, chestRegalia = null) {
  let mixer;
  let model;
  let headBone;
  let neckBone;
  let chestBone;

  source.then((g) => {
    if (!g) return;
    // Clone so shared Xbot.glb bind pose is never mutated across residents & keeper!
    model = clone(g.scene);
    model.scale.set(5.45, 5.15, 4.85);
    model.position.set(0, -5.08, 0.06);

    const mat = night.clone();
    mat.uniforms = night.uniforms;
    mat.vertexShader =
      '#include <skinning_pars_vertex>\n' +
      mat.vertexShader
        .replace('void main() {', 'void main(){')
        .replace(
          'void main(){',
          `void main(){
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
    `
        )
        .replaceAll('vec4(position,', 'vec4(transformed,')
        .replace('normalMatrix*normal', 'normalMatrix*objectNormal');

    model.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.material = mat;
        o.frustumCulled = false;
      }
    });

    headBone = model.getObjectByName('mixamorigHead') || model.getObjectByName('mixamorig:Head');
    neckBone = model.getObjectByName('mixamorigNeck') || model.getObjectByName('mixamorig:Neck');
    chestBone = model.getObjectByName('mixamorigSpine2') || model.getObjectByName('mixamorig:Spine2');

    // Hide all procedural body/shoulder/leg proxy meshes once the unified animated body is ready
    if (proxyGroup) {
      proxyGroup.visible = false;
    } else {
      for (const child of body.children) {
        if (child.material === night) child.visible = false;
      }
    }
    for (const { arm } of arms) arm.visible = false;

    body.add(model);
    mixer = new T.AnimationMixer(model);

    // Strip any root translation drift from idle/headShake so the Keeper's body never wanders off!
    const makeInPlace = (clipName) => {
      const orig = g.animations.find((c) => c.name === clipName);
      if (!orig) return null;
      const c = orig.clone();
      c.tracks = c.tracks.filter((tr) => {
        // Keep Hips Y/Z height only on idle; drop X/Z root wandering & headShake root offsets
        if (/Hips\.position$/i.test(tr.name)) return clipName === 'idle';
        return true;
      });
      return c;
    };

    const idleClip = makeInPlace('idle');
    const shakeClip = makeInPlace('headShake');
    if (idleClip) mixer.clipAction(idleClip).play();
    if (shakeClip) mixer.clipAction(shakeClip).setEffectiveWeight(0.22).play();
  });

  return (t) => {
    if (!mixer || !model) return;
    // Restore headBone normal scale before sampling its animated socket transform
    if (headBone) headBone.scale.setScalar(1);
    mixer.setTime(t * 0.73);
    body.updateWorldMatrix(true, true);

    body.getWorldQuaternion(_parentQuat).invert();

    // Lock the golden funerary mask & solar crown directly onto the animated head bone!
    if (headBone && head) {
      headBone.getWorldPosition(_worldPos);
      body.worldToLocal(_worldPos);
      head.position.set(_worldPos.x, _worldPos.y + 0.14, _worldPos.z + 0.12);
      headBone.getWorldQuaternion(_worldQuat);
      _worldQuat.premultiply(_parentQuat);
      e.setFromQuaternion(_worldQuat, 'YXZ');
      head.rotation.set(e.x * 0.55, e.y * 0.85, e.z * 0.55);
      // Collapse Xbot's bare mannequin skull inside the mask so no second head ever pokes out!
      headBone.scale.setScalar(0.01);
      headBone.updateMatrixWorld(true);
    }

    // Lock the sternum hourglass, shoulder pauldrons & chains directly onto the animated chest bone!
    if (chestBone && chestRegalia) {
      chestBone.getWorldPosition(_worldPos);
      body.worldToLocal(_worldPos);
      chestRegalia.position.set(_worldPos.x, _worldPos.y - 1.72, _worldPos.z - 0.10);
      chestBone.getWorldQuaternion(_worldQuat);
      _worldQuat.premultiply(_parentQuat);
      e.setFromQuaternion(_worldQuat, 'YXZ');
      chestRegalia.rotation.set(e.x * 0.45, e.y * 0.75, e.z * 0.45);
    }
  };
}
