/* ステージ4「ボーナス：車を壊せ」。敵は出ない。制限時間のあいだに車を壊す（ファイナルファイトのボーナスステージ）。
   形は他のステージと同じ。トリガーの bonus: { time（秒）, pctPts（破壊率1%あたりの点）, secPts（壊し切ったときの残り1秒あたりの点） } が、このステージだけの動き（sim.js の bonusStep）。
   クリアの扱い：時間切れでも、壊し切っても「クリア」。点は 破壊率×pctPts ＋（壊し切ったら）残り秒×secPts */
window.BELT = window.BELT || {};
BELT.STAGE4 = {
  name: 'ボーナス：車を壊せ',
  bonus: true,
  start: 2.0,
  sections: [
    { id: 'lot', name: '駐車場', x0: 0, x1: 14, look: 'lot',
      props: [{ kind: 'car', x: 5.6, lane: 1 }, { kind: 'streetLight', x: 2.5, lane: 0 }, { kind: 'streetLight', x: 9.5, lane: 0 }],
      items: [],
      triggers: [{ at: 1.0, lock: true, bonus: { time: 30, pctPts: 30, secPts: 100 }, waves: [] }] },
  ],
};
BELT.STAGES.push(BELT.STAGE4);
