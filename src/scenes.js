// Scenes: one place is drawn at a time, and each connection is in one of them on the server. Walking into a
// portal (an edge of the map, like the classic top-down games) takes you to the other scene, where
// you arrive just inside its matching portal. No three.js here: the worker and the tests import it.

// The Lofi Café's door, on the town's front-right house (Mesh_HouseLarge in the FBX), measured on the
// loaded town: its facade is at z 11.94 and the ground in front at y 1.28; the door's recess runs from
// x 10.3 to 12.8. The town hangs the café's sign here (src/cafe.js, createCafeSign).
export const CAFE = "cafe";
export const CAFE_DOOR = { x: 11.5, y: 1.28, z: 11.94 };

// Each portal: the box that triggers it (world units, the scene's own coordinates), the scene it
// leads to and where you appear there, facing away from the way back; `label` is what the hint over
// it says (without one, an arrow and the scene's name).
export const SCENES = {
  lobby: {
    name: "Lofi Lobby",
    spawn: { x: 0, z: 0 }, // the respawn button, or a saved spot that no longer fits
    portals: [
      // the dirt path that leaves the top of the town, between the pines
      { box: { minX: -3, maxX: 3, minZ: -60, maxZ: -46.5 }, to: "lago", arrive: { x: 16, z: 34, dir: "up" } },
      // the café's door: walking into it from the pavement (you can't get closer than ~0.9 to the wall)
      { box: { minX: 10.4, maxX: 12.6, minZ: 11.9, maxZ: 13.6 }, to: CAFE, arrive: { x: 13.6, z: 10.4, dir: "up" }, label: "☕ Lofi Café" },
    ],
  },
  lago: {
    name: "Lago",
    spawn: { x: 16, z: 34 },
    portals: [
      // the path's lower end (src/lake-layout.js, PORTAL_COLS), back to the top of the town
      { box: { minX: 12.8, maxX: 19.2, minZ: 37, maxZ: 60 }, to: "lobby", arrive: { x: 0, z: -42, dir: "down" } },
    ],
  },
  cafe: {
    name: "Lofi Café",
    spawn: { x: 13.6, z: 10.4 }, // just inside the door (src/cafe-layout.js, DOOR)
    portals: [
      // the gap in the front wall, back to the pavement in front of the door
      { box: { minX: 12.4, maxX: 14.8, minZ: 13.4, maxZ: 16 }, to: "lobby", arrive: { x: 11.5, z: 16, dir: "down" } },
    ],
  },
};

export const HOME = "lobby";
// the rooms the server accepts, one per scene
export const ROOM_IDS = Object.keys(SCENES);

export const isScene = (id) => Object.hasOwn(SCENES, id);

// the portal at (x, z) in that scene, or null
export function portalAt(scene, x, z) {
  if (!isScene(scene)) return null;
  return SCENES[scene].portals.find(({ box: b }) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) || null;
}
