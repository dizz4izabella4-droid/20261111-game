/* 自作部分のみ：無許可の情報取得・抽出・分析・再現・再利用・改変・公開等は許諾しません。例外・正規制作AIの許諾範囲はRIGHTS参照。 Original portions only: unauthorized information acquisition, extraction, analysis, reproduction, reuse, modification or publication is not permitted where authorization is required. Ordinary play, existing permissions, third-party licenses, legal/GitHub rights and authorized production agents are unaffected. RIGHTS: https://github.com/dizz4izabella4-droid/20261111-game/blob/main/RIGHTS.md */
(function (root) {
  'use strict';
  function shuffle(items, random = Math.random) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
    return result;
  }
  class DrillEngine {
    constructor(data, now = () => performance.now(), random = Math.random) { this.data = data; this.now = now; this.random = random; this.state = 'title'; this.answers = []; }
    start(mode) {
      if (!['mixed', ...this.data.types].includes(mode)) throw new Error('Unknown mode');
      this.mode = mode; this.answers = []; this.selected = []; this.score = 0; this.index = 0; this.reason = null;
      const decks = Object.fromEntries(this.data.types.map(t => [t, shuffle(this.data.questions.filter(q => q.type === t), this.random)]));
      if (mode === 'mixed') {
        // A mixed block always includes both sequence and spatial reasoning.
        const orders = decks.order;
        const first = orders[0];
        const opposite = orders.find(q => q.subtype !== first.subtype);
        const third = orders.find(q => q.id !== first.id && q.id !== opposite.id);
        this.deck = [...decks.filter.slice(0,3), ...shuffle([first, opposite, third],this.random), ...decks.conflict.slice(0,3)];
      } else this.deck = decks[mode];
      this.deck = this.deck.map(q => ({ ...q, choices: shuffle(q.choices, this.random) }));
      this.deadline = this.now() + 30000; this.state = 'active'; this.changedType = false;
    }
    get question() { return this.deck?.[this.index]; }
    get remaining() { return Math.max(0, this.deadline - this.now()); }
    tick() { if (['active','feedback'].includes(this.state) && this.now() >= this.deadline) this.finish('timeout'); return this.state; }
    choose(id) {
      this.tick();
      if (this.state !== 'active' || !this.question.choices.some(c => c.id === id)) return false;
      if (this.question.type === 'conflict') {
        if (this.selected.includes(id)) this.selected = this.selected.filter(x => x !== id);
        else if (this.selected.length < 2) this.selected.push(id);
        return true;
      }
      return this.commit([id]);
    }
    commit(ids = this.selected) {
      this.tick();
      if (this.state !== 'active') return false;
      const q = this.question;
      if (ids.length !== q.answer.length || new Set(ids).size !== ids.length || ids.some(id => !q.choices.some(c => c.id === id))) return false;
      this.state = 'feedback'; // Lock before recording: double clicks cannot score twice.
      const correct = [...ids].sort().join('|') === [...q.answer].sort().join('|');
      this.selected = [...ids]; this.score += correct ? 1 : -1;
      this.answers.push({ question: q, selected: [...ids], correct });
      this.feedbackUntil = this.now() + 620;
      return true;
    }
    advance() {
      this.tick();
      if (this.state !== 'feedback' || this.now() < this.feedbackUntil) return false;
      if (this.index + 1 === this.deck.length) { this.finish('complete'); return true; }
      const oldType = this.question.type; this.index++; this.selected = []; this.state = 'active';
      this.changedType = oldType !== this.question.type;
      return true;
    }
    finish(reason = 'manual') { if (['active','feedback'].includes(this.state)) { this.state = 'results'; this.reason = reason; this.selected = []; } }
    stats() {
      const correct = this.answers.filter(a => a.correct).length;
      return { score: this.score, correct, wrong: this.answers.length - correct, accuracy: this.answers.length ? Math.round(correct / this.answers.length * 100) : null, byType: Object.fromEntries(this.data.types.map(t => [t, { correct: this.answers.filter(a => a.question.type === t && a.correct).length, wrong: this.answers.filter(a => a.question.type === t && !a.correct).length }])) };
    }
  }
  root.DrillEngine = DrillEngine;
  if (typeof module !== 'undefined') module.exports = { DrillEngine, shuffle };
})(typeof globalThis !== 'undefined' ? globalThis : window);
