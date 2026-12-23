// 基本 CLOCK。两个情境共享页号、指针和访问串，只改变初始引用位。
(() => {
  'use strict';
  const slots = ['A', 'B', 'C', 'D'];
  const requests = [5, 2, 6, 1];
  const points = [[155, 49], [258, 155], [155, 261], [52, 155]];
  const ink = '#173c35', green = '#126657', orange = '#c24921', paper = '#fffefa';

  function label(x, y, content, size = 20, color = ink, weight = 600) {
    return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${color}">${content}</text>`;
  }

  // 指针始终指向下一次要检查的格。橙色边框表示刚处理过的格。
  function dial(pages, bits, hand, changed) {
    const ticks = Array.from({length: 32}, (_, i) =>
      `<path d="M155 60v${i % 4 ? 5 : 10}" transform="rotate(${i * 11.25} 155 155)" stroke="#94b8ab" stroke-width="2"/>`
    ).join('');
    const arrows = slots.map((_, i) =>
      `<path d="M225 77l7 8-11 3" transform="rotate(${90 * i} 155 155)" fill="none" stroke="${green}" stroke-width="3" stroke-linecap="round"/>`
    ).join('');
    const boxes = points.map(([x, y], i) => {
      const active = changed === i;
      return `<g${active ? ' class="pulse"' : ''}>
        <rect x="${x - 44}" y="${y - 39}" width="88" height="78" rx="12"
          fill="${paper}" stroke="${active ? orange : '#94b8ab'}" stroke-width="${active ? 3 : 1.5}"/>
        ${label(x, y - 10, slots[i] + ' 页' + pages[i], 21)}
        <rect x="${x - 36}" y="${y}" width="72" height="31" rx="7" fill="${bits[i] ? '#cce7dc' : '#eff5f0'}"/>
        ${label(x, y + 23, 'R = ' + bits[i], 20, bits[i] ? green : ink)}
      </g>`;
    }).join('');
    return `<circle cx="155" cy="155" r="106" fill="none" stroke="#94b8ab" stroke-width="2"/>
      ${ticks}${arrows}${boxes}
      <g data-hand="${hand}" transform="rotate(${90 * hand} 155 155)" fill="${green}">
        <path d="M155 155V111" stroke="${green}" stroke-width="7" stroke-linecap="round"/>
        <path d="M155 95l-13 21h26Z"/>
        <circle cx="155" cy="155" r="12"/><circle cx="155" cy="155" r="5" fill="${paper}"/>
      </g>`;
  }

  function queue(status, current, hand, checks) {
    const cells = requests.map((page, i) => {
      const x = 351 + 55 * i;
      const active = current === i;
      const color = status[i] === '缺' ? orange : green;
      return `<rect x="${x - 22}" y="57" width="44" height="46" rx="9" fill="${active ? color : paper}"
        stroke="${active ? color : '#94b8ab'}" stroke-width="1.5"/>
        ${label(x, 89, page, 26, active ? paper : ink)}
        ${label(x, 129, status[i] || '·', 19, color)}`;
    }).join('');
    const hits = status.filter(s => s === '中').length;
    return `${label(433, 40, '页面访问序列')}${cells}
      <path d="M329 145H538 M329 222H538" stroke="#94b8ab"/>
      ${label(375, 174, '命中', 19, green)}${label(490, 174, '缺页', 19, orange)}
      ${label(375, 208, hits, 28, green)}${label(490, 208, status.length - hits, 28, orange)}
      ${label(433, 254, '指针指向 ' + slots[hand], 21, green)}
      ${label(433, 286, current < 0 ? '按顺时针扫描' : '本次已检查 ' + checks + ' 格', 19)}`;
  }

  function simulate(name, initial) {
    const pages = [1, 2, 3, 4];
    const bits = initial.slice();
    const frames = [], status = [];
    let hand = 0, current = -1, checks = 0;
    function record(title, text, calc, changed = -1) {
      const layout = pages.map((p, i) => `${slots[i]} 格为页 ${p}，R 等于 ${bits[i]}`).join('。');
      const results = status.map((s, i) => `页 ${requests[i]} ${s === '中' ? '命中' : '缺页'}`).join('，');
      frames.push({
        title, text, calc,
        alt: `${layout}。指针指向 ${slots[hand]}。${results}`,
        svg: dial(pages, bits, hand, changed) + queue(status, current, hand, checks)
      });
    }
    record('先标好指针和引用位',
      '四个页框已经装满。指针从 A 出发，按 A、B、C、D 的顺序循环。先预测一下，页 5 会换掉谁？',
      `初始 R = ${bits.join(' ')}`);

    for (const [index, page] of requests.entries()) {
      current = index;
      checks = 0;
      const hit = pages.indexOf(page);
      if (hit >= 0) {
        status.push('中');
        const old = bits[hit];
        bits[hit] = 1;
        record(`页 ${page} 命中`,
          `${slots[hit]} 格里已经有页 ${page}。把它的引用位设为 1，指针仍停在 ${slots[hand]}。下次扫描到这一格时，它能再留一轮。`,
          `${slots[hit]} 格 R 由 ${old} 变为 1，指针不动`, hit);
        continue;
      }

      // 缺页只计一次。扫描过程中的每次清零都单独留一帧。
      status.push('缺');
      record(`页 ${page} 缺页`,
        `四格都没有页 ${page}，缺页次数加 1。从指针所在的 ${slots[hand]} 格开始检查，遇到第一个 R 为 0 的格就停。`,
        `从 ${slots[hand]} 格开始，待调入页 ${page}`);
      while (bits[hand] === 1) {
        const indexBefore = hand;
        bits[hand] = 0;
        hand = (hand + 1) % pages.length;
        checks++;
        record(`${slots[indexBefore]} 格清零，保留页 ${pages[indexBefore]}`,
          checks === pages.length
            ? '指针转满一圈，四个引用位都已清零。最先检查的页还在原处，再看一次就能选中它。'
            : `页 ${pages[indexBefore]} 的 R 为 1，先给它一次机会。把 R 清零后，指针移到 ${slots[hand]} 格。此时仍在处理页 ${page} 的缺页。`,
          `第 ${checks} 次检查，${slots[indexBefore]} 格 R 从 1 变为 0`, indexBefore);
      }
      const victim = hand, oldPage = pages[victim];
      checks++;
      pages[victim] = page;
      bits[victim] = 1;
      hand = (hand + 1) % pages.length;
      record(`页 ${page} 换出页 ${oldPage}`,
        `${slots[victim]} 格的 R 为 0，换出页 ${oldPage}。装入页 ${page} 并完成本次访问，所以 R 置 1。指针移到 ${slots[hand]} 格。`,
        `共检查 ${checks} 格，只计 1 次缺页`, victim);
    }
    const misses = status.filter(s => s === '缺').length;
    current = -1;
    record('按访问次数算缺页率',
      initial[1] === 1
        ? '第一次缺页转了一整圈才换走页 1，页 2 得以保留。第二次访问命中页 2，又保护了它一次。'
        : '第一次缺页就换走了页 2，下一次访问只好再调入。对照另一组，初始引用位不同，命中次数也会变。',
      `缺页率 = ${misses} ÷ ${requests.length} = ${100 * misses / requests.length}%`);
    return {
      name,
      given: `A 至 D 依次装有页 1、2、3、4，初始 R 为 ${initial.join('、')}。指针从 A 开始，依次访问页 ${requests.join('、')}。`,
      frames
    };
  }

  window.lessons.clock = {
    title: 'CLOCK 页面置换',
    question: '指针转了一整圈，为什么只算一次缺页？',
    intro: '基本 CLOCK 只看引用位 R。命中时置 1，指针不动。调入并访问新页后置 1，指针顺时针前移一格。',
    source: ['OSTEP 第 22 章 · CLOCK 算法', 'https://pages.cs.wisc.edu/~remzi/OSTEP/vm-beyondphys-policy.pdf#page=12'],
    notes: [
      ['检查次数的上限', '有 n 个满页框，且扫描中没有其他访问。若 R 全为 1，先检查 n 格并清零，再检查起点一次。最多检查 n + 1 次，指针绕一圈后再前移一格。'],
      ['缺页率的分母', '缺页率 = 缺页次数 ÷ 页面访问次数。一次缺页可能检查多格。若从空内存开始，首次调入也算缺页，但有空框就无需淘汰旧页。'],
      ['R 能告诉你什么', 'R 只记录自上次清零以来有没有访问过该页，无法还原精确的访问先后。改进型 CLOCK 还考虑修改位，不能直接套用这里的扫描规则。']
    ],
    quiz: [
      {
        q: '三个页框已满，R 全为 1。扫描中无其他访问，发生一次缺页时，连同选中淘汰页那次，一共要检查几次？',
        options: ['3 次', '4 次', '6 次'], correct: 1,
        why: '第一圈检查 3 次，只清零。回到起点再检查 1 次就选中淘汰页，合计 4 次。'
      },
      {
        q: 'A、B、C 按顺时针排列，R 依次为 0、1、0，指针在 B。缺页换入新页并完成访问后，指针在哪一格？',
        options: ['A 格', 'B 格', 'C 格'], correct: 0,
        why: '从 B 开始，先把 B 清零。C 的 R 为 0，替换 C 后指针再走一格，回到 A。'
      },
      {
        q: '两个页框 A、B 分别装有页 3、4，R 都为 0，指针在 A。依次访问页 3、5、3，缺页率是多少？',
        options: ['100%', '2/3', '1/3'], correct: 2,
        why: '页 3 命中，A 的 R 置 1。页 5 缺页，清零 A 后替换 B。最后页 3 仍在 A，三次访问只缺页一次。'
      }
    ],
    cases: [simulate('全为 1', [1, 1, 1, 1]), simulate('交替为 1 和 0', [1, 0, 1, 0])]
  };
})();
