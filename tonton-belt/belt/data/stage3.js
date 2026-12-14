/* ステージ3「廃工場」。形は stage1.js・stage2.js と同じ。STAGES の並びが遊ぶ順番（末尾で STAGES に足す）
   資材置き場 → 稼働中の工場 → 溶鉱炉（ボス：工場長）。新しい敵：溶接工（バーナー3連）・とび職（下段の足払い＝跳べばよける）
   新しい物：レンチ（武器）・ガスボンベ（でかい物）・工場の弁当（回復）・モニター（壊せる） */
window.BELT = window.BELT || {};
BELT.STAGE3 = {
  name: '廃工場',
  start: 2.0,
  sections: [
    { id: 'yard', name: '資材置き場', x0: 0, x1: 24, look: 'yard',
      props: [
        { kind: 'crate', x: 5.0, lane: 0, drop: 'wrench' }, { kind: 'streetLight', x: 8.0, lane: 0 }, { kind: 'crate', x: 12.5, lane: 2, drop: 'donut' },
        { kind: 'streetLight', x: 16.0, lane: 0 }, { kind: 'crate', x: 19.5, lane: 0, drop: 'bento' }, { kind: 'monitor', x: 22.0, lane: 0 },
        { kind: 'barrel', x: 13.0, lane: 1 }, { kind: 'barrel', x: 13.9, lane: 2 }, { kind: 'barrel', x: 14.8, lane: 1 }, { kind: 'barrel', x: 21.0, lane: 2 },
      ],
      items: [{ kind: 'cylinder', x: 3.5, lane: 1 }, { kind: 'bomb', x: 4.6, lane: 2 }, { kind: 'drum', x: 6.5, lane: 2 }, { kind: 'pipe', x: 9.0, lane: 0 }, { kind: 'lumber', x: 11.0, lane: 1 },
        { kind: 'bottle', x: 13.5, lane: 1 }, { kind: 'brick', x: 15.0, lane: 2 }, { kind: 'cylinder', x: 17.5, lane: 2 }, { kind: 'tire', x: 20.5, lane: 1 }, { kind: 'wrench', x: 22.5, lane: 2 }],
      hazards: [{ kind: 'rider', look: 'bike', lane: 0, dir: 1, speed: 10, period: 900, warn: 110, off: 300, hint: 'バイクが来る！　ラインを変えてよけろ' }],
      triggers: [
        { at: 5.0, lock: false, waves: [{ e: 'welder', n: 1, from: 'R' }, { e: 'm_wolf', n: 1, from: 'R' }] },
        { at: 11.0, lock: true, waves: [{ e: 'rigger', n: 2, from: 'R' }, { e: 'thug', n: 1, from: 'L', after: 1 }, { e: 'bomber', n: 1, from: 'R', after: 1 }] },
        { at: 19.0, lock: true, waves: [{ e: 'welder', n: 1, from: 'R' }, { e: 'rigger', n: 1, from: 'L', after: 1 }, { e: 'riot', n: 1, from: 'R', after: 1 }, { e: 'm_beast', n: 1, from: 'L', after: 1 }] },
      ] },
    { id: 'factory', name: '稼働中の工場', x0: 24, x1: 54, look: 'factory',
      props: [
        { kind: 'monitor', x: 27.0, lane: 0 }, { kind: 'fluorescent', x: 30.0, lane: 1 }, { kind: 'monitor', x: 32.5, lane: 0, drop: 'bento' },
        { kind: 'crate', x: 35.0, lane: 2, drop: 'pipe' }, { kind: 'monitor', x: 38.0, lane: 0 }, { kind: 'fluorescent', x: 40.0, lane: 1 },
        { kind: 'showcase', x: 42.0, lane: 0, drop: 'gun' }, { kind: 'monitor', x: 45.0, lane: 0 }, { kind: 'fluorescent', x: 47.0, lane: 1 }, { kind: 'monitor', x: 50.0, lane: 0, drop: 'medkit' },
        { kind: 'barrel', x: 36.4, lane: 1 }, { kind: 'barrel', x: 37.3, lane: 2 }, { kind: 'barrel', x: 49.0, lane: 2 },
      ],
      // 仕掛け（DESIGN 27章）：conveyor＝同じラインの地面を dir（−1 左／＋1 右）へ speed m/s で流す。fire＝炎の柱（period 周期・warn 予告・on 燃える長さ・off 位相のずれ）
      hazards: [
        { kind: 'conveyor', x0: 26.0, x1: 38.0, lane: 2, dir: -1, speed: 1.1 }, { kind: 'conveyor', x0: 40.0, x1: 52.0, lane: 0, dir: 1, speed: 1.1 },
        { kind: 'fire', x: 47.5, lane: 1, period: 360, warn: 70, on: 60, off: 120 },
        { kind: 'drop', look: 'press', x: 29.0, lane: 1, period: 270, warn: 60, off: 30 }, { kind: 'drop', look: 'press', x: 43.5, lane: 2, period: 270, warn: 60, off: 150 }, // プレス機
      ],
      items: [{ kind: 'locker', x: 26.0, lane: 1 }, { kind: 'wrench', x: 28.5, lane: 2 }, { kind: 'cylinder', x: 31.0, lane: 1 }, { kind: 'bench', x: 34.0, lane: 0 }, { kind: 'bomb', x: 33.0, lane: 1 },
        { kind: 'pillar', x: 36.5, lane: 1 }, { kind: 'chain', x: 39.0, lane: 2 }, { kind: 'drum', x: 41.5, lane: 1 }, { kind: 'cylinder', x: 44.0, lane: 2 },
        { kind: 'print', x: 46.0, lane: 2 }, { kind: 'wrench', x: 48.5, lane: 1 }, { kind: 'lumber', x: 51.0, lane: 2 }],
      triggers: [
        { at: 31.0, lock: true, waves: [{ e: 'rigger', n: 2, from: 'R' }, { e: 'welder', n: 1, from: 'L', after: 1 }, { e: 'charger', n: 1, from: 'R', after: 2 }, { e: 'bomber', n: 1, from: 'R', after: 1 }, { e: 'm_ogre', n: 1, from: 'R', after: 1 }] },
        { at: 45.0, lock: true, waves: [{ e: 'strong', n: 1, from: 'R' }, { e: 'welder', n: 2, from: 'L' }, { e: 'rigger', n: 2, from: 'R', after: 2 }, { e: 'riot', n: 1, from: 'R', after: 2 }, { e: 'knife', n: 1, from: 'R', after: 2 }, { e: 'm_drake', n: 1, from: 'R', after: 0 }, { e: 'strong', n: 1, from: 'L', after: 1 }] },
      ] },
    { id: 'furnace', name: '溶鉱炉', x0: 54, x1: 68, look: 'furnace',
      props: [{ kind: 'monitor', x: 57.0, lane: 0, drop: 'medkit' }, { kind: 'fluorescent', x: 59.0, lane: 1 }, { kind: 'monitor', x: 61.0, lane: 0, drop: 'bento' }, { kind: 'bigWindow', x: 65.5, lane: 0 }],
      hazards: [{ kind: 'fire', x: 57.5, lane: 2, period: 330, warn: 70, on: 60, off: 0 }, { kind: 'fire', x: 60.0, lane: 0, period: 330, warn: 70, on: 60, off: 110 }, { kind: 'fire', x: 64.0, lane: 1, period: 330, warn: 70, on: 60, off: 220 }],
      items: [{ kind: 'pillar', x: 55.5, lane: 1 }, { kind: 'cylinder', x: 56.5, lane: 2 }, { kind: 'wrench', x: 58.0, lane: 1 }, { kind: 'lumber', x: 60.0, lane: 2 }, { kind: 'badge', x: 57.5, lane: 2 }],
      triggers: [
        { at: 62.0, lock: true, boss: true, waves: [{ e: 'boss3', n: 1, from: 'R', solo: true }, { e: 'welder', n: 1, from: 'L', after: 1, bossHp: .6 }, { e: 'rigger', n: 1, from: 'R', after: 1, bossHp: .3 }] },
      ] },
  ],
};
BELT.STAGES = [BELT.STAGE1, BELT.STAGE2, BELT.STAGE3];
