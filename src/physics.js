// Thin layer over Rapier: world, collision groups, raycasts.
import RAPIER from 'rapier';
import * as THREE from 'three';
export { RAPIER };
export const G = { STATIC: 1, PROP: 2, PLAYER: 4, ACTOR: 8, RAG: 16 };
export const groups = (member, filter) => ((member << 16) | filter) >>> 0;
export const GROUP = {
  static: groups(G.STATIC, 0xffff),
  prop: groups(G.PROP, G.STATIC | G.PROP | G.PLAYER | G.ACTOR | G.RAG),
  held: groups(G.PROP, G.STATIC | G.PROP | G.RAG),
  player: groups(G.PLAYER, G.STATIC | G.PROP | G.ACTOR),
  actor: groups(G.ACTOR, G.PROP | G.PLAYER),
  rag: groups(G.RAG, G.STATIC | G.PROP),
};
export let world;
// collider handle -> game object, so a raycast can tell what it hit
export const owners = new Map();
export const GRAVITY = 15.24; // sv_gravity 600 at 1 unit = 1 inch
export async function initPhysics() {
  await RAPIER.init();
  resetPhysics();
}
export function resetPhysics() {
  world?.free(); owners.clear();
  world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = 1 / 60;
}
export function raycast(origin, dir, max, filter = 0xffff, excludeBody = null) {
  const ray = new RAPIER.Ray(origin, dir);
  const hit = world.castRayAndGetNormal(ray, max, true, undefined, groups(0xffff, filter), undefined, excludeBody || undefined);
  if (!hit) return null;
  const d = hit.timeOfImpact;
  return {
    dist: d,
    point: new THREE.Vector3(origin.x + dir.x * d, origin.y + dir.y * d, origin.z + dir.z * d),
    normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
    owner: owners.get(hit.collider.handle) || null,
    collider: hit.collider,
  };
}
