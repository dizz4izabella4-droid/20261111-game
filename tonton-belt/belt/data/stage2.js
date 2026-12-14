/* ステージ2「港の倉庫」。形は stage1.js と同じ。STAGES の並びが遊ぶ順番（main.js がクリア後に次へ進める） */
window.BELT = window.BELT || {};
BELT.STAGE2 = {
  name: '港の倉庫',
  start: 2.0,
  sections: [
    { id: 'dock', name: '夜の波止場', x0: 0, x1: 24, look: 'dock',
      props: [
        { kind: 'crate', x: 5.0, lane: 0, drop: 'pipe' }, { kind: 'streetLight', x: 8.0, lane: 0 }, { kind: 'crate', x: 13.0, lane: 2, drop: 'donut' },
        { kind: 'policeWindow', x: 16.5, lane: 0, drop: 'coffee' }, { kind: 'crate', x: 20.0, lane: 0, drop: 'brick' }, { kind: 'streetLight', x: 21.5, lane: 0 },
        { kind: 'barrel', x: 12.6, lane: 1 }, { kind: 'barrel', x: 13.5, lane: 2 }, { kind: 'barrel', x: 14.4, lane: 1 }, // 3つ並べた樽：1つ壊すと連鎖して爆発
      ],
      hazards: [{ kind: 'drop', look: 'container', x: 8.5, lane: 2, period: 300, warn: 70, off: 40 }, { kind: 'drop', look: 'container', x: 18.0, lane: 1, period: 300, warn: 70, off: 190 }, { kind: 'rider', look: 'forklift', lane: 2, dir: 1, speed: 6.5, period: 1140, warn: 130, off: 700, dmg: 16, hint: 'フォークリフトが来る！　ラインを変えてよけろ' }], // クレーンの箱：影が濃くなったら離れる／跳ぶ
      items: [{ kind: 'drum', x: 3.5, lane: 1 }, { kind: 'chain', x: 6.5, lane: 2 }, { kind: 'bench', x: 9.5, lane: 0 }, { kind: 'bottle', x: 11.0, lane: 1 }, { kind: 'bomb', x: 10.0, lane: 2 },
        { kind: 'tire', x: 14.5, lane: 1 }, { kind: 'roadSign', x: 17.5, lane: 2 }, { kind: 'shell', x: 18.5, lane: 1 }, { kind: 'bat', x: 22.0, lane: 2 }, { kind: 'lumber', x: 12.0, lane: 2 }],
      triggers: [
        { at: 5.0, lock: false, waves: [{ e: 'knife', n: 1, from: 'R' }, { e: 'm_wolf', n: 1, from: 'R' }] },
        { at: 11.0, lock: true, waves: [{ e: 'thug', n: 2, from: 'R' }, { e: 'knife', n: 1, from: 'L', after: 1 }, { e: 'thrower', n: 1, from: 'R', after: 1 }, { e: 'bomber', n: 1, from: 'R', after: 2 }] },
        { at: 19.0, lock: true, waves: [{ e: 'charger', n: 1, from: 'R' }, { e: 'thug', n: 2, from: 'L', after: 1 }, { e: 'knife', n: 1, from: 'R', after: 1 }, { e: 'm_beast', n: 1, from: 'L', after: 1 }] },
      ] },
    { id: 'warehouse', name: '倉庫の中', x0: 24, x1: 54, look: 'warehouse',
      props: [
        { kind: 'window', x: 27.0, lane: 0 }, { kind: 'fluorescent', x: 30.0, lane: 1 }, { kind: 'crate', x: 32.0, lane: 2, drop: 'burger' },
        { kind: 'crate', x: 35.0, lane: 0, drop: 'golf' }, { kind: 'fluorescent', x: 38.0, lane: 1 }, { kind: 'showcase', x: 41.0, lane: 0, drop: 'gun' },
        { kind: 'crate', x: 44.0, lane: 2, drop: 'ext' }, { kind: 'fluorescent', x: 46.0, lane: 1 }, { kind: 'bigWindow', x: 50.5, lane: 0 },
        { kind: 'barrel', x: 33.0, lane: 2 }, { kind: 'barrel', x: 34.0, lane: 1 }, { kind: 'barrel', x: 47.6, lane: 1 },
      ],
      items: [{ kind: 'locker', x: 26.0, lane: 1 }, { kind: 'pot', x: 28.5, lane: 2 }, { kind: 'pillar', x: 33.5, lane: 1 }, { kind: 'box', x: 37.0, lane: 1 }, { kind: 'bomb', x: 29.5, lane: 1 }, { kind: 'bomb', x: 42.0, lane: 2 },
        { kind: 'bigChair', x: 40.0, lane: 2 }, { kind: 'umbrella', x: 42.5, lane: 1 }, { kind: 'print', x: 47.0, lane: 2 }, { kind: 'coffee', x: 48.5, lane: 1 }, { kind: 'lumber', x: 30.5, lane: 2 }, { kind: 'drum', x: 39.0, lane: 1 }],
      triggers: [
        { at: 31.0, lock: true, waves: [{ e: 'knife', n: 2, from: 'R' }, { e: 'charger', n: 1, from: 'L', after: 1 }, { e: 'thug', n: 2, from: 'R', after: 2 }, { e: 'thrower', n: 1, from: 'R', after: 1 }, { e: 'riot', n: 1, from: 'L', after: 2 }, { e: 'm_ogre', n: 2, from: 'R', after: 1 }] },
        { at: 45.0, lock: true, waves: [{ e: 'strong', n: 1, from: 'R' }, { e: 'knife', n: 2, from: 'L' }, { e: 'charger', n: 1, from: 'R', after: 2 }, { e: 'thrower', n: 1, from: 'R', after: 2 }, { e: 'bomber', n: 1, from: 'R', after: 2 }, { e: 'strong', n: 1, from: 'L', after: 1 }, { e: 'm_drake', n: 1, from: 'R', after: 0 }] },
      ] },
    { id: 'office', name: '組長の事務所', x0: 54, x1: 68, look: 'office',
      props: [{ kind: 'bigWindow', x: 65.5, lane: 0 }, { kind: 'fluorescent', x: 59.0, lane: 1 }, { kind: 'showcase', x: 57.0, lane: 0, drop: 'medkit' }, { kind: 'aquarium', x: 61.0, lane: 0, drop: 'shard' }],
      items: [{ kind: 'pillar', x: 55.5, lane: 1 }, { kind: 'bench', x: 60.0, lane: 2 }, { kind: 'pipe', x: 56.5, lane: 2 }, { kind: 'badge', x: 58.0, lane: 1 }],
      triggers: [
        { at: 62.0, lock: true, boss: true, waves: [{ e: 'boss2', n: 1, from: 'R', solo: true }, { e: 'knife', n: 1, from: 'L', after: 1, bossHp: .6 }, { e: 'charger', n: 1, from: 'R', after: 1, bossHp: .3 }] },
      ] },
  ],
};
BELT.STAGES = [BELT.STAGE1, BELT.STAGE2];
