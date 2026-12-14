/* ステージ1「殺人現場」。区画・画面ロック・敵の出方・置く物・アイテム
   x は m（左端 0 から右へ）。lane：0 奥・1 中・2 手前
   triggers：カメラがこの x に来たら発動。lock: true は画面ロック（全滅まで先へ進めない）
   waves：順に出す。{ e: 敵の種類, n: 数, from: 'R'（右から）/'L'（左から）}。次の波は残りが after 体以下で出る
   props：壊せる物（items.js の BELT.PROPS）。drop：壊したら出るアイテム。items：最初から置いてあるアイテム */
window.BELT = window.BELT || {};
BELT.STAGE1 = {
  name: '殺人現場',
  start: 2.0,
  sections: [
    { id: 'alley', name: '現場前の路地', x0: 0, x1: 22, look: 'alley',
      props: [
        { kind: 'policeWindow', x: 5.0, lane: 0, drop: 'donut' },
        { kind: 'streetLight', x: 9.0, lane: 0 },
        { kind: 'trashCan', x: 12.5, lane: 2, drop: 'pipe' },
        { kind: 'trashCan', x: 16.0, lane: 0, drop: 'bottle' },
        { kind: 'streetLight', x: 18.0, lane: 0 },
        { kind: 'barrel', x: 14.0, lane: 1 }, { kind: 'barrel', x: 14.9, lane: 2 }, // 爆発樽（ロック戦の近く。殴ると爆発して敵も自分も巻き込む）
      ],
      items: [{ kind: 'bench', x: 2.2, lane: 0 }, { kind: 'umbrella', x: 6.0, lane: 2 }, { kind: 'roadSign', x: 11.5, lane: 0 }, { kind: 'pot', x: 13.2, lane: 2 }, { kind: 'bat', x: 3.5, lane: 2 }, { kind: 'bottle', x: 7.5, lane: 1 }, { kind: 'brick', x: 10.5, lane: 2 }, { kind: 'tire', x: 14.0, lane: 1 }, { kind: 'lumber', x: 8.5, lane: 2 }, { kind: 'drum', x: 17.0, lane: 2 }, { kind: 'shell', x: 15.0, lane: 2 }],
      hazards: [{ kind: 'rider', look: 'bike', lane: 2, dir: -1, speed: 10, period: 960, warn: 110, off: 420, hint: 'バイクが来る！　ラインを変えてよけろ' }], // 路地を走り抜けるバイク
      triggers: [
        { at: 5.5, lock: false, waves: [{ e: 'thug', n: 1, from: 'R' }, { e: 'm_bug', n: 1, from: 'R' }] },
        { at: 12.0, lock: true, waves: [{ e: 'thug', n: 2, from: 'R' }, { e: 'thug', n: 1, from: 'L', after: 1 }, { e: 'thrower', n: 1, from: 'R', after: 1 }, { e: 'm_wolf', n: 2, from: 'R', after: 1 }] },
        { at: 18.0, lock: true, waves: [{ e: 'strong', n: 1, from: 'R' }, { e: 'thug', n: 2, from: 'L', after: 1 }] },
      ] },
    { id: 'inside', name: '現場の建物の中', x0: 22, x1: 50, look: 'inside',
      props: [
        { kind: 'window', x: 24.5, lane: 0 }, { kind: 'showcase', x: 27.0, lane: 0, drop: 'baton' }, { kind: 'mirror', x: 30.0, lane: 0 },
        { kind: 'fluorescent', x: 26.0, lane: 1 }, { kind: 'fluorescent', x: 33.0, lane: 1 }, { kind: 'aquarium', x: 35.5, lane: 0, drop: 'shard' },
        { kind: 'window', x: 39.0, lane: 0 }, { kind: 'showcase', x: 42.0, lane: 0, drop: 'gun' }, { kind: 'fluorescent', x: 41.0, lane: 1 },
        { kind: 'mirror', x: 45.0, lane: 0, drop: 'burger' }, { kind: 'window', x: 47.5, lane: 0 },
        { kind: 'barrel', x: 31.5, lane: 2 }, { kind: 'barrel', x: 32.4, lane: 1 }, { kind: 'barrel', x: 46.5, lane: 2 },
      ],
      items: [{ kind: 'bigChair', x: 26.5, lane: 1 }, { kind: 'golf', x: 30.0, lane: 1 }, { kind: 'locker', x: 36.5, lane: 0 }, { kind: 'chain', x: 41.0, lane: 2 }, { kind: 'pot', x: 33.0, lane: 2 }, { kind: 'chair', x: 25.0, lane: 2 }, { kind: 'pan', x: 28.5, lane: 1 }, { kind: 'mop', x: 31.0, lane: 2 }, { kind: 'box', x: 34.0, lane: 1 }, { kind: 'lumber', x: 29.0, lane: 2 },
        { kind: 'ext', x: 37.5, lane: 2 }, { kind: 'coffee', x: 38.5, lane: 1 }, { kind: 'drum', x: 43.5, lane: 2 }, { kind: 'print', x: 44.0, lane: 1 }, { kind: 'sign', x: 46.0, lane: 2 }],
      triggers: [
        { at: 29.0, lock: true, waves: [{ e: 'thug', n: 3, from: 'R' }, { e: 'thrower', n: 1, from: 'R', after: 2 }, { e: 'strong', n: 1, from: 'L', after: 2 }, { e: 'thug', n: 2, from: 'R', after: 2 }, { e: 'm_beast', n: 1, from: 'R', after: 1 }, { e: 'm_bug', n: 2, from: 'L', after: 1 }] },
        { at: 44.0, lock: true, waves: [{ e: 'strong', n: 1, from: 'R' }, { e: 'thug', n: 2, from: 'L' }, { e: 'thrower', n: 2, from: 'R', after: 2 }, { e: 'thug', n: 2, from: 'R', after: 2 }, { e: 'strong', n: 1, from: 'L', after: 1 }, { e: 'm_ogre', n: 1, from: 'R', after: 1 }] },
      ] },
    { id: 'boss', name: '奥の部屋', x0: 50, x1: 64, look: 'boss',
      props: [{ kind: 'bigWindow', x: 61.5, lane: 0 }, { kind: 'fluorescent', x: 55.0, lane: 1 }, { kind: 'showcase', x: 53.0, lane: 0, drop: 'medkit' }],
      items: [{ kind: 'pillar', x: 51.5, lane: 1 }, { kind: 'bigChair', x: 56.5, lane: 0 }, { kind: 'pipe', x: 52.0, lane: 2 }, { kind: 'brick', x: 54.0, lane: 1 }, { kind: 'badge', x: 56.0, lane: 2 }],
      triggers: [
        { at: 58.0, lock: true, boss: true, waves: [{ e: 'boss', n: 1, from: 'R', solo: true }, { e: 'thug', n: 1, from: 'L', after: 1, bossHp: .6 }, { e: 'thug', n: 1, from: 'R', after: 1, bossHp: .3 }] },
      ] },
  ],
};
