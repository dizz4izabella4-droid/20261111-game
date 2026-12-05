(function (root) {
  'use strict';
  const choices = (texts) => texts.map((text, i) => ({ id: 'ABCD'[i], text }));
  const f = (id, prompt, texts, answer, explanation, shapes) => ({ id, type: 'filter', prompt, choices: choices(texts).map((c, i) => ({ ...c, ...shapes[i] })), answer: [answer], explanation });
  const o = (id, subtype, prompt, texts, answer, explanation) => ({ id, type: 'order', subtype, prompt, choices: choices(texts), answer: [answer], explanation });
  const c = (id, texts, answer, explanation) => ({ id, type: 'conflict', prompt: '同じ時点に、この中で同時に成り立たない2枚を選べ。', choices: choices(texts), answer, explanation });
  const shape = (color, shape, outline = false, size = 'large') => ({ color, shape, outline, size });
  const questions = [
    f('F01', '赤い・丸ではない', ['赤い丸', '赤い三角', '青い三角'], 'B', '赤で、丸ではないのは「赤い三角」。', [shape('red','circle'), shape('red','triangle'), shape('blue','triangle')]),
    f('F02', '三角・黄色ではない', ['黄色い三角', '青い四角', '緑の三角'], 'C', '「緑の三角」は三角で、黄色ではない。', [shape('yellow','triangle'), shape('blue','square'), shape('green','triangle')]),
    f('F03', '青い・枠線だけ', ['青い丸の枠線', '青で塗りつぶした丸', '赤い丸の枠線'], 'A', '「青い丸の枠線」は青で、内側に色が塗られていない。', [shape('blue','circle',true), shape('blue','circle'), shape('red','circle',true)]),
    f('F04', '緑ではない・四角', ['緑の四角', '黄色い四角', '黄色い丸'], 'B', '「黄色い四角」は四角で、緑ではない。', [shape('green','square'), shape('yellow','square'), shape('yellow','circle')]),
    f('F05', '丸・大', ['小さい丸', '大きな三角', '大きな丸'], 'C', '「大きな丸」は大きさが大で、形は丸。', [shape('white','circle',false,'small'), shape('white','triangle'), shape('white','circle')]),
    f('F06', '赤または青・三角ではない', ['青い四角', '赤い三角', '黄色い四角'], 'A', '「青い四角」は青で、三角ではない。', [shape('blue','square'), shape('red','triangle'), shape('yellow','square')]),
    o('O01', 'sequence', '青は赤より前。黄は青より後。赤は黄より前。', ['赤 → 青 → 黄', '青 → 赤 → 黄', '青 → 黄 → 赤', '黄 → 青 → 赤'], 'B', '青が赤より先で、黄は赤より後。青 → 赤 → 黄の順になる。'),
    o('O02', 'sequence', '「い」が先頭。「ろ」は「は」より後。', ['い → は → ろ', 'い → ろ → は', 'は → い → ろ', 'ろ → い → は'], 'A', '「い」が先頭に立ち、「は」の後に「ろ」が来る。'),
    o('O03', 'sequence', '緑は最後。白は黒より前。赤は白のすぐ後。', ['白 → 黒 → 赤 → 緑', '赤 → 白 → 黒 → 緑', '白 → 赤 → 黒 → 緑', '黒 → 白 → 赤 → 緑'], 'C', '白と赤がその順で隣り合い、その後に黒と緑が来る。'),
    o('O04', 'position', '△は○の左。□は○のすぐ右。', ['○　□　△', '△　□　○', '□　△　○', '△　○　□'], 'D', '△が○の左側で、□が○の右隣。'),
    o('O05', 'position', '☆は一番右。△は□のすぐ左。', ['□　△　☆', '△　□　☆', '△　☆　□', '☆　△　□'], 'B', '△と□がその順で隣り合い、☆が一番右。'),
    o('O06', 'position', '○は一番左。☆は□のすぐ右。△は□の左。', ['○　△　□　☆', '○　□　△　☆', '△　○　□　☆', '○　△　☆　□'], 'A', '○が左端で、△が□の左、☆が□の右隣。'),
    c('C01', ['鍵は箱の中にある。', '箱の中には何も入っていない。', '机は木でできている。'], ['A','B'], '鍵が入っていれば、箱の中は空ではない。'),
    c('C02', ['廊下の照明は点いている。', '端末1の電源は入っている。', '端末1の電源は切れている。'], ['B','C'], '同じ端末の電源について、入っている状態と切れている状態は同時に成り立たない。'),
    c('C03', ['この棚には本が3冊ある。', '壁に時計がある。', 'この棚には本が1冊もない。'], ['A','C'], '同じ棚の本の冊数が、同時に3冊と0冊になることはない。'),
    c('C04', ['カードは封筒の外にある。', '封筒は白い。', 'カードは封筒の中に完全に入っている。'], ['A','C'], '同じカードが同時に封筒の内と外にあることはできない。'),
    c('C05', ['ランプは机の上にある。', '箱は開いている。', '箱は完全に閉じている。'], ['B','C'], '同じ箱の開いている状態と完全に閉じている状態は両立しない。'),
    c('C06', ['全部で4枚あるカードはすべて赤い。', '4枚のうち1枚は青一色だ。', '4枚とも形は四角い。'], ['A','B'], '青一色の1枚があるなら、全カードが赤いとはいえない。')
  ];
  const data = { questions, types: ['filter', 'order', 'conflict'], names: { mixed: '混合訓練', filter: '瞬間仕分け', order: '順序・配置', conflict: '矛盾タップ' } };
  root.DrillData = data;
  if (typeof module !== 'undefined') module.exports = data;
})(typeof globalThis !== 'undefined' ? globalThis : window);
