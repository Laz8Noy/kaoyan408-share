(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const set = (id, value) => { byId(id).textContent = value; };
  const icon = id => `<svg aria-hidden="true" class="icon"><use href="#${id}"/></svg>`;
  const { lessons } = window;
  const subjects = [...document.querySelectorAll('[data-subject]')];
  const clamp = (n, count) => Math.max(0, Math.min(count - 1, n));
  const pad = n => String(n).padStart(2, '0');
  const quizState = new Map();
  const dialog = byId('large');
  let subject, lesson, example, frames, index, timer, noticeTimer;

  // 只把公开题号和步号放入链接。答题记录只在当前标签页的内存里。
  function route() {
    const match = /^#(kruskal|flags|clock|ipv4)(?:\/(\d{1,2})(?:\/(\d{1,2}))?)?(\/quiz)?$/.exec(location.hash);
    if (match) {
      selectLesson(match[1], Number(match[2] || 1) - 1, Number(match[3] || 1) - 1);
      if (match[4]) requestAnimationFrame(() => {
        byId('quiz').scrollIntoView();
        byId('exercise').querySelector('h3').focus({preventScroll:true});
      });
    }
    else if (!lesson || !location.hash) selectLesson('kruskal', 0, 0);
    else pause();
  }
  function permalink() {
    return '#' + subject + '/' + (example + 1) + '/' + (index + 1);
  }
  function updateAddress() {
    // 静态文件在部分浏览器中不允许 replaceState，播放本身仍应可用。
    try { history.replaceState(null, '', permalink()); } catch { /* 离线模式 */ }
  }
  function selectLesson(id, scenario, at) {
    pause();
    subject = id;
    lesson = lessons[id];
    example = clamp(scenario, lesson.cases.length);
    const current = lesson.cases[example];
    frames = current.frames;
    index = clamp(at, frames.length);
    subjects.forEach(a => {
      if (a.dataset.subject === id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    document.title = lesson.title + ' · 考研 408 公开资料库';
    set('topic', lesson.title);
    set('question', lesson.question);
    set('given', current.given);
    set('intro', lesson.intro);
    byId('clip').href = 'lessons/' + id + '.mp4';
    const select = byId('scenario');
    select.replaceChildren(...lesson.cases.map((c, i) => new Option(`情境 ${i + 1} · ${c.name}`, i)));
    select.value = example;
    byId('timeline').max = frames.length;
    byId('rules').replaceChildren();
    for (const [title, text] of lesson.notes) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = title;
      dd.textContent = text;
      byId('rules').append(dt, dd);
    }
    set('source', '参考资料 · ' + lesson.source[0]);
    byId('source').href = lesson.source[1];
    renderStep(false);
    renderQuiz();
  }

  function showPlayState() {
    const ending = index === frames?.length - 1;
    const action = timer ? '暂停' : ending ? '重新播放' : '播放';
    const toggle = byId('toggle');
    toggle.title = action + '（空格）';
    toggle.setAttribute('aria-label', action);
    toggle.innerHTML = icon(timer ? 'stop' : ending ? 'again' : 'play');
  }
  function renderStep(sync = true) {
    const frame = frames[index], count = frames.length;
    set('number', '第 ' + (index + 1) + ' 步');
    set('headline', frame.title);
    set('story', frame.text);
    set('formula', frame.calc);
    for (const id of dialog.open ? ['drawing','big-art'] : ['drawing']) {
      // svg 全部由站内例题代码生成，地址栏的原始内容不会拼入图中。
      const art = byId(id);
      const previous = art.querySelector('[data-hand]')?.dataset.hand;
      art.innerHTML = frame.svg;
      art.setAttribute('aria-label', frame.alt);
      // 用最短方向衔接时钟指针，顺放越过 D 时从 270° 转到 360°。
      const hand = art.querySelector('[data-hand]');
      if (hand && previous !== undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const from = Number(previous), distance = (Number(hand.dataset.hand) - from + 4) % 4;
        const to = from + (distance === 3 ? -1 : distance);
        hand.style.transformOrigin = '155px 155px';
        hand.animate([from, to].map(n => ({ transform: 'rotate(' + n * 90 + 'deg)' })), {
          duration: 550, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards'
        });
      }
    }
    set('big-title', frame.title);
    set('big-count', (index + 1) + ' / ' + count);
    document.querySelector('.to-quiz').href = permalink() + '/quiz';
    set('count', pad(index + 1) + ' / ' + pad(count));
    const slider = byId('timeline');
    slider.value = index + 1;
    slider.setAttribute('aria-valuetext', `第 ${index + 1} 步，共 ${count} 步`);
    slider.style.setProperty('--pos', index / (count - 1) * 100 + '%');
    byId('back').disabled = byId('big-back').disabled = index === 0;
    byId('forward').disabled = byId('big-next').disabled = index === count - 1;
    showPlayState();
    if (sync) updateAddress();
  }
  function pause() {
    clearTimeout(timer);
    timer = null;
    showPlayState();
  }
  function seek(at) {
    pause();
    index = clamp(at, frames.length);
    renderStep();
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      index++;
      if (index === frames.length - 1) pause();
      else schedule();
      renderStep();
    }, 4400 / Number(byId('speed').value));
    showPlayState();
  }
  function togglePlay() {
    if (timer) return pause();
    if (index === frames.length - 1) seek(0);
    schedule();
  }
  for (const id of ['back','big-back']) byId(id).onclick = () => seek(index - 1);
  for (const id of ['forward','big-next']) byId(id).onclick = () => seek(index + 1);
  byId('toggle').onclick = togglePlay;
  byId('speed').onchange = () => { if (timer) schedule(); };
  byId('timeline').oninput = e => seek(Number(e.target.value) - 1);
  byId('scenario').onchange = e => {
    selectLesson(subject, Number(e.target.value), 0);
    updateAddress();
  };
  byId('expand').onclick = () => {
    pause();
    dialog.showModal();
    renderStep(false);
  };
  byId('copy').onclick = async () => {
    pause();
    let message;
    try {
      if (location.protocol === 'file:') throw new Error('offline');
      // 只复制站点地址和例题位置，排除来源参数与其他 URL 信息。
      await navigator.clipboard.writeText(location.origin + location.pathname + permalink());
      message = '已复制这一步的链接';
    } catch {
      if (location.protocol === 'file:') message = '请在线打开后分享';
      else {
        try {
          history.replaceState(null, '', location.pathname + permalink());
          message = '请从地址栏复制链接';
        } catch { message = '复制失败，请检查浏览器的剪贴板权限'; }
      }
    }
    set('notice', message);
    byId('notice').hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { byId('notice').hidden = true; }, 2600);
  };

  function renderQuiz(focus = false) {
    if (!quizState.has(subject)) quizState.set(subject, {at: 0, answers: []});
    const {at, answers} = quizState.get(subject);
    const q = lesson.quiz[at], picked = answers[at], answered = picked !== undefined;
    const total = lesson.quiz.length, last = at + 1 === total;
    const correct = answers.filter((a, n) => a === lesson.quiz[n].correct).length;
    const box = byId('exercise');
    set('score', last && answered ? `答对 ${correct} / ${total} 题` : `第 ${at + 1} / ${total} 题`);
    box.replaceChildren();
    const title = document.createElement('h3');
    title.textContent = q.q;
    title.tabIndex = -1;
    box.append(title);
    q.options.forEach((value, i) => {
      const button = document.createElement('button');
      button.className = 'choice';
      button.innerHTML = '<span>' + 'ABC'[i] + '</span>';
      button.append(value);
      if (answered) {
        button.disabled = true;
        if (i === q.correct) button.classList.add('right');
        else if (i === picked) button.classList.add('wrong');
        if (picked === i) button.setAttribute('aria-pressed', 'true');
      }
      button.onclick = () => {
        pause();
        answers[at] = i;
        renderQuiz(true);
      };
      box.append(button);
    });
    if (answered) {
      const feedback = document.createElement('p');
      feedback.id = 'feedback';
      feedback.tabIndex = -1;
      const verdict = document.createElement('b');
      verdict.textContent = picked === q.correct ? '答对了。' : `你选了 ${'ABC'[picked]}，正确答案是 ${'ABC'[q.correct]}。`;
      if (picked !== q.correct) verdict.className = 'missed';
      feedback.append(verdict, q.why);
      const next = document.createElement('button');
      next.id = 'continue';
      next.innerHTML = (last ? '再练一次' : '下一题') + icon(last ? 'again' : 'arrow');
      next.onclick = () => {
        if (last) quizState.delete(subject);
        else quizState.get(subject).at++;
        renderQuiz(true);
      };
      box.append(feedback, next);
      if (focus) feedback.focus();
    } else if (focus) title.focus();
  }

  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('select, input, textarea, [contenteditable], #exercise')) return;
    if (!dialog.open && byId('demo').getBoundingClientRect().bottom < 0) return;
    if (e.key === 'ArrowLeft') seek(index - 1);
    else if (e.key === 'ArrowRight') seek(index + 1);
    else if (e.key.toLowerCase() === 'r') seek(0);
    else if (e.code === 'Space' && !dialog.open && !e.target.closest('button, a')) togglePlay();
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('hashchange', route);
  window.addEventListener('pagehide', pause);
  document.querySelectorAll('.library a').forEach(a => a.insertAdjacentHTML('beforeend', icon('arrow')));
  route();
  byId('classroom').hidden = false;
})();
