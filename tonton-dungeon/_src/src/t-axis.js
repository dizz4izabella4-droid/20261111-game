/* T 対戦の奥行き。距離と受付フレームは本作の調整値。 */
const T_DEPTH = 1.05;
const T_STEP = { duration: 17, first: 3, last: 12, speed: .071 };
const T_STRIKE_WIDTH = .33;
const T_THROW_WIDTH = .28;

function tClampDepth(z) {
  return Math.max(LANE_Z - T_DEPTH, Math.min(LANE_Z + T_DEPTH, z));
}

function tAimAt(a, b) {
  const x = b.x - a.x, z = b.z - a.z, dist = Math.hypot(x, z);
  return dist > .001 ? { x: x / dist, z: z / dist } : { x: a.facing, z: 0 };
}

function tProject(a, b, aim) {
  const x = b.x - a.x, z = b.z - a.z;
  return { forward: x * aim.x + z * aim.z, across: Math.abs(z * aim.x - x * aim.z) };
}
