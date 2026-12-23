/* 自作部分のみ：無許可の情報取得・抽出・分析・再現・再利用・改変・公開等は許諾しません。例外・正規制作AIの許諾範囲はRIGHTS参照。 Original portions only: unauthorized information acquisition, extraction, analysis, reproduction, reuse, modification or publication is not permitted where authorization is required. Ordinary play, existing permissions, third-party licenses, legal/GitHub rights and authorized production agents are unaffected. RIGHTS: https://github.com/dizz4izabella4-droid/20261111-game/blob/main/RIGHTS.md */
(() => {
  'use strict';
  const { names, types } = DrillData;
  const engine = new DrillEngine(DrillData);
  const app = document.getElementById('app');
  let timer = null;
  let reviewOpen = false;
  const pad = n => String(n).padStart(2,'0');
  const score = n => n > 0 ? `+${n}` : String(n);
  const esc = s => String(s).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const glyphs = { filter:'○ △ □', order:'≡ ≡ ≡', conflict:'[ ≠ ]' };
  function core() {
    const lines = Array.from({length:18},(_,i) => { const y = 104 + i * 9; const w = Math.sqrt(Math.max(0,76**2-(y-180)**2)); return `<ellipse cx="230" cy="${y}" rx="${w}" ry="${w*.19}" fill="none" stroke="#a8ed65" stroke-width=".7" opacity=".6"/>`; }).join('');
    return `<div class="core-panel" aria-hidden="true"><span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span><span class="core-tag top">NEURAL INTERFACE<br>LOGIC / CORE_03</span><span class="core-tag top-right">SYSTEM READY<br>● STANDBY</span>
    <svg class="core-svg" viewBox="0 0 460 360"><defs><radialGradient id="coreGlow"><stop stop-color="#b4ff56" stop-opacity=".13"/><stop offset="1" stop-color="#b4ff56" stop-opacity="0"/></radialGradient></defs><circle cx="230" cy="180" r="154" fill="url(#coreGlow)"/><g stroke="#506f38" fill="none" stroke-width=".7"><path d="M230 22V62M230 298v40M72 180h40M348 180h40"/><circle cx="230" cy="180" r="133" stroke-dasharray="2 7"/><circle cx="230" cy="180" r="115"/><ellipse cx="230" cy="180" rx="154" ry="52" transform="rotate(-31 230 180)"/><ellipse cx="230" cy="180" rx="154" ry="52" transform="rotate(31 230 180)"/></g><g class="orbit"><circle cx="230" cy="180" r="141" fill="none" stroke="#b4ff56" stroke-width="2" stroke-dasharray="50 240 90 500"/><circle cx="371" cy="180" r="3" fill="#b4ff56"/></g><g class="orbit orbit-reverse" stroke="#87bc51" fill="none"><circle cx="230" cy="180" r="101" stroke-dasharray="28 290"/><path d="M230 74v12M230 274v12M124 180h12M324 180h12"/></g><g class="breath">${lines}<g fill="none" stroke="#b4ff56" stroke-width=".9"><ellipse cx="230" cy="180" rx="76" ry="76"/><ellipse cx="230" cy="180" rx="50" ry="76"/><ellipse cx="230" cy="180" rx="22" ry="76"/><path d="M154 180h152M230 104v152"/></g></g><g font-family="monospace" font-size="8" fill="#93ac7a"><text x="33" y="166">INPUT</text><text x="380" y="198">OUTPUT</text><text x="211" y="326">30.000</text></g><path d="M78 172h36M345 188h35" stroke="#8baa65" stroke-width=".7"/><rect x="226" y="176" width="8" height="8" fill="#c3ff7a"/><circle cx="230" cy="180" r="13" stroke="#c3ff7a" fill="none" stroke-width=".5"/></svg><span class="core-tag bottom">SIGNAL ▰▰▰▰▰▰▱▱<br>LATENCY &lt; 1ms</span><span class="core-tag bottom-right">判断回路 / 接続待機</span></div>`;
  }
  function home(focus = false) {
    clearInterval(timer); timer = null; engine.state = 'title';
    app.innerHTML = `<section class="home-hero"><div class="hero-copy"><div class="eyebrow">REWIRE YOUR LOGIC.</div><p class="title-meta">思考訓練プロトコル / 30 SEC.</p><h1>洗脳教育</h1><p class="subtitle">論理判断ドリル</p><span class="development-badge">ゆっくり開発中</span><p class="hero-description">迷いを切り離せ。条件だけを見ろ。<br><strong>3つの判断回路を、30秒で起動する。</strong></p><div class="hero-bottom"><button class="primary" data-start="mixed"><span class="play" aria-hidden="true">▶</span>混合訓練を開始</button><div class="hero-note"><b>30 SEC / MAX 9 TRIALS</b><br>3つのモジュールを連続実行</div></div></div>${core()}</section>
    <div class="system-strip"><span class="strip-log"><span class="terminal">&gt;_</span> 端末接続完了<span class="log-extra"> / 判定を開始してください</span></span><div class="strip-metrics"><span><b>18</b> QUESTIONS</span><span><b>03</b> MODULES</span></div></div>
    <section class="modules" aria-labelledby="modules-heading"><h2 class="section-label" id="modules-heading"><span>SELECT TRAINING MODULE</span><span>単独訓練 / 各6問</span></h2><div class="module-grid">${types.map((t,i)=>`<button class="module-card" data-start="${t}"><div class="module-top"><span>MODULE / ${pad(i+1)}</span><span class="module-glyph" aria-hidden="true">${glyphs[t]}</span></div><h2>${names[t]}</h2><p>${{filter:'条件をすべて満たす、ただ1枚を選別せよ。',order:'散らばる条件から、正しい並びを復元せよ。',conflict:'記録に潜む、両立しない2枚を特定せよ。'}[t]}</p><div class="module-bottom"><span>30 SEC · 6 TRIALS</span><b>単独で開始 ＋</b></div></button>`).join('')}</div></section>
    <details class="help"><summary>操作・採点について</summary><div class="help-content"><p>正解 +1 ／ 誤答 −1。30秒、または混合9問・単独6問で「訓練区切り」。得点はマイナスにもなります。未確定の回答は採点されません。</p><p>数字キー <span class="key">1</span> 〜 <span class="key">4</span> またはタップで選択。矛盾タップは2枚を選んで <span class="key">Enter</span> で確定。同じカードを押すと解除できます。TabとEnterでも操作できます。</p><p>混合訓練は瞬間仕分け → 順序・配置 → 矛盾タップを3問ずつ実行。訓練終了後に選択と根拠を確認できます。</p></div></details>`;
    if(focus) app.querySelector('[data-start]').focus();
  }
  function start(mode) {
    clearInterval(timer); reviewOpen = false; engine.start(mode); renderQuestion();
    timer = setInterval(frame, 40);
  }
  function shapeSvg(c) {
    const colors = {red:'#ff646b',blue:'#6daaff',yellow:'#ffda6c',green:'#61ef8e',white:'#d7e8cb'};
    const fill = c.outline ? 'none' : colors[c.color];
    const body = c.shape === 'circle' ? '<circle cx="40" cy="40" r="29"/>' : c.shape === 'triangle' ? '<path d="M40 9 73 67H7Z" stroke-linejoin="round"/>' : '<rect x="12" y="12" width="56" height="56"/>';
    return `<div class="shape-stage ${c.size}" aria-hidden="true"><svg viewBox="0 0 80 80" fill="${fill}" stroke="${colors[c.color]}" stroke-width="3">${body}</svg></div>`;
  }
  function feedback() {
    if(engine.state === 'feedback') {
      const answer = engine.answers.at(-1);
      return `<div class="feedback-line ${answer.correct?'good':'bad'}" role="status"><span class="feedback-code">${answer.correct?'MATCH':'MISMATCH'}</span><span>${answer.correct?'一致。 +1':'不一致。 −1'} <span class="muted">判定を記録しました。</span></span></div>`;
    }
    if(engine.changedType) return `<div class="feedback-line update" role="status"><span class="feedback-code">UPDATE</span><span>指示更新。判定を続行してください ／ ${names[engine.question.type]}</span></div>`;
    return `<div class="feedback-line" role="status"><span class="feedback-code">AWAITING INPUT</span><span>${engine.question.type === 'conflict'?'2枚を選択し、確定してください。':'条件を照合。判定を続行してください。'}</span></div>`;
  }
  function renderQuestion(restoreId) {
    const q = engine.question; const conflict = q.type === 'conflict'; const locked = engine.state !== 'active'; const last = engine.answers.at(-1);
    app.innerHTML = `<section class="session"><div class="session-top"><span class="session-mode">TRAINING SESSION / ${names[engine.mode]}</span><button class="secondary" data-action="end">終了</button></div><div class="dashboard"><div class="dash-type"><div class="micro-label">ACTIVE MODULE / ${pad(types.indexOf(q.type)+1)}</div><h1 id="question-heading" tabindex="-1">${names[q.type]}</h1></div><div class="dash-stat"><div class="micro-label">TIME REMAINING</div><div class="dash-value" id="clock">30<small>SEC</small></div></div><div class="dash-stat"><div class="micro-label">SCORE</div><div class="dash-value">${score(engine.score)}</div></div></div><div class="time-track" aria-hidden="true"><span id="time-fill"></span></div>
    <div class="question-area"><div class="question-meta"><span>TRIAL ${pad(engine.index+1)} / ${pad(engine.deck.length)} <span class="muted">[ ${q.id} ]</span></span><span class="instruction">${conflict?'記録3枚から、2枚を選んで確定':q.type==='filter'?'カード3枚から、1枚を選択':'候補4つから、1つを選択'}</span></div><h2 class="question-title">${esc(q.prompt)}</h2><p class="question-sub">${conflict?'記録はすべて、同じ時点の情報として扱う。':q.type==='filter'?'条件をすべて満たすカードを選べ。':q.subtype==='position'?'左から右に読む。「すぐ右」「すぐ左」は隣り合う位置を示す。':'先頭から末尾の順に読む。「すぐ後」は隣り合う位置を示す。'}</p>
    <div class="choices ${q.type}">${q.choices.map((c,i)=>{const selected = engine.selected.includes(c.id); const resultClass = locked && selected ? (last.correct?'correct':'incorrect') : selected?'selected':'';return `<button class="choice ${resultClass}" data-choice="${c.id}" ${conflict?`aria-pressed="${selected}"`:''} ${locked?'disabled':''}><span class="choice-index">${i+1}</span><span class="choice-mark" aria-hidden="true">${selected?(locked?(last.correct?'✓':'×'):'✓'):''}</span>${q.type==='filter'?shapeSvg(c):''}<span class="choice-label">${esc(c.text)}</span><span class="visually-hidden">${locked && selected?(last.correct?' 一致':' 不一致'):''}</span></button>`;}).join('')}</div></div>
    <div class="answer-bar"><div class="answer-hint">${conflict?`選択 ${engine.selected.length} / 2 枚<br>同じカードで解除 / Enterで確定`:'数字キー '+(q.type==='filter'?'1〜3':'1〜4')+' / タップで即確定'} </div>${conflict?`<button class="primary confirm" data-action="confirm" ${engine.selected.length!==2 || locked?'disabled':''}>2枚を確定 <span class="key">↵</span></button>`:'<span class="micro-label">LOGIC OVER INSTINCT.</span>'}</div>${feedback()}<div class="session-progress" aria-label="${engine.answers.length}問回答済み / ${engine.deck.length}問">${engine.deck.map((_,i)=>`<span class="${i < engine.answers.length?(engine.answers[i].correct?'done':'wrong'):i===engine.index?'current':''}"></span>`).join('')}</div></section>`;
    updateClock();
    if(restoreId) app.querySelector(`[data-choice="${restoreId}"]`)?.focus({preventScroll:true});
  }
  function updateClock() {
    const clock = document.getElementById('clock'); if(!clock) return;
    const remaining = engine.remaining;
    clock.innerHTML = `${(remaining/1000).toFixed(1)}<small>SEC</small>`;
    clock.classList.toggle('urgent',remaining<6000);
    document.getElementById('time-fill').style.width = `${remaining / 300}%`;
  }
  function frame() {
    engine.tick();
    if(engine.state === 'results') { renderResults(); return; }
    if(engine.advance()) { if(engine.state==='results') renderResults(); else {renderQuestion();app.querySelector('#question-heading').focus({preventScroll:true});} }
    else updateClock();
  }
  function choose(id, fromKeyboard = false) {
    const oldState = engine.state; const accepted = engine.choose(id);
    if(engine.state === 'results') renderResults();
    else if(accepted) renderQuestion(fromKeyboard && engine.state === 'active'?id:undefined);
    else if(oldState !== engine.state) frame();
  }
  function confirm() { if(engine.commit()) renderQuestion(); else if(engine.state==='results') renderResults(); }
  function renderResults() {
    clearInterval(timer); timer = null;
    const s = engine.stats();
    app.innerHTML = `<section class="results"><div class="eyebrow">SESSION COMPLETE / ${names[engine.mode]}</div><div class="results-heading"><div><h1 tabindex="-1" id="result-heading">訓練区切り</h1><p class="result-note">${{complete:'規定の判定を完了しました。',timeout:'制限時間に達しました。',manual:'訓練を終了しました。'}[engine.reason]} ${engine.answers.length}問の判定を記録。</p></div><div class="result-seal" aria-hidden="true">RECORDED</div></div><div class="scoreboard"><div class="score-cell"><div class="micro-label">TOTAL SCORE / 得点</div><div class="score-num">${score(s.score)}</div></div><div class="score-cell"><div class="micro-label">CORRECT / 正解</div><div class="score-num">${s.correct}<small>問</small></div></div><div class="score-cell"><div class="micro-label">ERROR / 誤答</div><div class="score-num">${s.wrong}<small>問</small></div></div><div class="score-cell"><div class="micro-label">ACCURACY / 正答率</div><div class="score-num">${s.accuracy===null?'—':`${s.accuracy}<small>%</small>`}</div></div></div><table class="type-stats"><thead><tr><th scope="col">訓練モジュール</th><th scope="col">一致 / 正解</th><th scope="col">不一致 / 誤答</th></tr></thead><tbody>${types.map(t=>`<tr><td>${names[t]}</td><td>${s.byType[t].correct}</td><td>${s.byType[t].wrong}</td></tr>`).join('')}</tbody></table><div class="result-actions"><button class="primary" data-action="retry"><span class="play" aria-hidden="true">▶</span>再訓練</button><button class="secondary" data-action="review" aria-expanded="${reviewOpen}" aria-controls="review">${reviewOpen?'解答を閉じる':'解答を確認'}</button><button class="text-button" data-action="home">タイトルへ</button></div><div id="review" ${reviewOpen?'':'hidden'}>${reviewMarkup()}</div></section>`;
    app.querySelector('#result-heading').focus({preventScroll:true});
  }
  function reviewMarkup() {
    if(!engine.answers.length) return '<div class="review"><p class="empty-review">確定した解答はありません。未確定の回答は集計に含まれません。</p></div>';
    const texts = (q, ids) => ids.map(id=>q.choices.find(c=>c.id===id).text).map(esc).join(' ＋ ');
    return `<section class="review"><h2>判定記録・解説</h2>${engine.answers.map((a,i)=>`<details class="review-item" open><summary><span class="review-state ${a.correct?'good-text':'bad-text'}">${a.correct?'✓ 一致':'× 不一致'}</span>${pad(i+1)} / ${names[a.question.type]} / ${a.question.id}</summary><div class="review-body"><p>${esc(a.question.prompt)}</p><p><span class="review-label">あなたの選択</span>${texts(a.question,a.selected)}</p><p><span class="review-label">正解</span>${texts(a.question,a.question.answer)}</p><p class="review-explanation"><span class="review-label">根拠</span>${esc(a.question.explanation)}</p></div></details>`).join('')}</section>`;
  }
  app.addEventListener('click', e => {
    const button = e.target.closest('button'); if(!button || button.disabled) return;
    if(button.dataset.start) {start(button.dataset.start);return;}
    if(button.dataset.choice) {choose(button.dataset.choice, e.detail===0);return;}
    switch(button.dataset.action) {
      case 'confirm': confirm();break;
      case 'end': engine.finish('manual');renderResults();break;
      case 'retry': start(engine.mode);break;
      case 'home': home(true);break;
      case 'review': reviewOpen=!reviewOpen;document.getElementById('review').hidden=!reviewOpen;button.setAttribute('aria-expanded',String(reviewOpen));button.textContent=reviewOpen?'解答を閉じる':'解答を確認';break;
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.repeat) { if(['active','feedback'].includes(engine.state) && (e.key==='Enter' || /^[1-4]$/.test(e.key))) e.preventDefault(); return; }
    if(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || engine.state !== 'active') return;
    const index = Number(e.key)-1;
    if(/^[1-4]$/.test(e.key) && engine.question.choices[index]) {e.preventDefault();choose(engine.question.choices[index].id,true);}
    else if(e.key==='Enter' && engine.question.type==='conflict' && !e.target.closest('button,a,summary')) {e.preventDefault();confirm();}
    else if(e.key==='Enter' && engine.question.type==='conflict' && e.target.closest('[data-choice]') && engine.selected.length===2) {e.preventDefault();confirm();}
  });
  document.getElementById('brand').addEventListener('click',e=>{e.preventDefault();if(['active','feedback'].includes(engine.state)){engine.finish('manual');renderResults();}else home(true);});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden && ['active','feedback'].includes(engine.state))frame();});
  home();
})();
