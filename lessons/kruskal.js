(() => {
  'use strict';
  // 边名由两个顶点字母组成。两个情境使用相同的图，仅改变等权边的先后次序。
  const vertices = { A: [62, 127], B: [208, 40], C: [208, 212], D: [352, 40], E: [352, 212], F: [498, 127] };
  const weights = { AB: 1, BC: 2, AC: 3, EF: 4, DE: 5, DF: 6, BD: 7, CE: 7, CD: 9 };
  const ink = '#173c35', teal = '#126657', orange = '#bb451d', bg = '#eff5f0';

  function diagram(order, taken, rejected, current, preview) {
    // 先画边和权值，后画顶点。已选边为实线，跳过的边为虚线，颜色不是唯一提示。
    const parts = ['<g text-anchor="middle" font-weight="650">'];
    for (const edge of order) {
      const [x, y] = vertices[edge[0]], [u, v] = vertices[edge[1]];
      const active = current === edge, picked = taken.includes(edge), skipped = rejected.includes(edge);
      const color = active ? orange : picked ? teal : skipped ? '#91a69d' : '#789c91';
      const mx = (x + u) / 2, my = (y + v) / 2;
      const line = 'M' + x + ' ' + y + 'L' + u + ' ' + v;
      parts.push(`<path d="${line}" stroke="${color}" stroke-width="${active || picked ? 5 : 2.4}" ${skipped ? 'stroke-dasharray="6 6"' : ''}/>`);
      if (active && !skipped) {
        parts.push(`<path d="${line}" pathLength="1" class="trace" stroke="#ffac61" stroke-width="6"/>`);
      }
      parts.push(`<circle cx="${mx}" cy="${my}" r="16" fill="${active ? orange : bg}"/>
        <text x="${mx}" y="${my + 7}" font-size="20" fill="${active ? 'white' : picked ? teal : '#47685e'}">${weights[edge]}</text>`);
    }
    for (const [id, [x, y]] of Object.entries(vertices)) {
      const linked = taken.some(e => e.includes(id)), active = current.includes(id);
      parts.push(`<g transform="translate(${x} ${y})"><g${active ? ' class="pulse"' : ''}>
        ${active ? '<circle r="32" fill="#ffdfca"/>' : ''}
        <circle r="24" fill="${linked ? teal : '#fffefa'}" stroke="${active ? orange : teal}" stroke-width="3"/>
        <text font-size="24" fill="${linked ? '#fff' : ink}" y="8">${id}</text></g></g>`);
    }
    order.forEach((e, i) => {
      const picked = taken.includes(e), skipped = rejected.includes(e), active = current === e;
      const fill = picked ? teal : skipped ? '#fbe1d2' : active && preview ? orange : '#fffefa';
      parts.push(`<g transform="translate(${48 + 58 * i} 274)">
        <rect x="-25" y="-18" width="50" height="36" rx="7" fill="${fill}" stroke="${active ? orange : picked ? teal : '#b8cec3'}" stroke-width="${active ? 3 : 1}"/>
        <text font-size="19" y="7" fill="${picked || (active && preview) ? '#fff' : skipped ? '#853513' : ink}">${e}</text>
        ${skipped ? '<path stroke="#ab3b19" stroke-width="2.5" d="M-17 10L17 -10"/>' : ''}
        ${active ? '<path d="M-6 -30h12l-6 7Z" fill="#bb451d"/>' : ''}</g>`);
    });
    return parts.join('') + '</g>';
  }

  function makeCase(first) {
    const other = first === 'BD' ? 'CE' : 'BD';
    const order = ['AB', 'BC', 'AC', 'EF', 'DE', 'DF', first, other, 'CD'];
    const roots = Object.fromEntries(Object.keys(vertices).map(id => [id, id]));
    const find = v => roots[v] === v ? v : find(roots[v]);
    const taken = [], rejected = [], frames = [];
    let sum = 0;
    function add(current, title, text, calc) {
      const description = current ? '当前边 ' + current + '。' : '';
      frames.push({title, text, calc,
        alt: description + '已选边 ' + (taken.join('、') || '无') + '。已跳过 ' + (rejected.join('、') || '无') + '。总权值 ' + sum,
        svg: diagram(order, taken, rejected, current, !frames.length)});
    }
    add('AB', '先把边按权值排好', '从最轻的 AB 开始，按下方队列从左往右看。每次只问一个问题：这条边的两端，沿着已选的边能走通吗？', '6 个顶点，需要选 6 − 1 = 5 条边');
    for (const e of order) {
      const [a, b] = e, w = weights[e];
      if (find(a) === find(b)) {
        rejected.push(e);
        const path = e === 'AC' ? 'A → B → C' : 'D → E → F';
        add(e, '跳过 ' + e + '，否则成环', `沿 ${path} 已经能走通。即使 ${e} 是剩下最轻的边，加上它也只会绕出一个环。把它划掉，继续向右找。`, '已选 ' + taken.length + ' 条，权值仍为 ' + sum);
      } else {
        const groups = [a, b].map(p => Object.keys(vertices).filter(q => find(q) === find(p)).join('、'));
        roots[find(b)] = find(a);
        taken.push(e);
        sum += w;
        const why = e === first
          ? `连接两组顶点有两条同样便宜的边。${first} 和 ${other} 都重 7，这次先选 ${first}，全图就连通了。`
          : `选边前，{${groups[0]}} 和 {${groups[1]}} 还不相通。用 ${e} 把它们连起来，连通分量数从 ${7 - taken.length} 减到 ${6 - taken.length}。`;
        add(e, '选入 ' + e + '，权值 ' + w, why, `已选 ${taken.length} / 5 条，权值 ${sum - w} + ${w} = ${sum}`);
      }
      if (taken.length === Object.keys(vertices).length - 1) break;
    }
    add('', '选满五条，停止', `所有顶点都已连通，剩下的边不用再看。换个情境，让 ${other} 排在 ${first} 前面，观察树的形状和总权值分别怎么变。`, taken.map(e => weights[e]).join(' + ') + ' = ' + sum);
    return {name: '等权时先看 ' + first, given: '把图中六个站点连起来，边上的数字是铺线成本。求最低总成本。', frames};
  }

  window.lessons.kruskal = {
    title: 'Kruskal 最小生成树',
    question: '为什么有时要跳过最便宜的一条边？',
    intro: '在带权连通无向图上，Kruskal 每次选能连接两个不同连通分量的最轻边。图中的线没有方向。',
    source: ['Princeton · Kruskal 与并查集', 'https://algs4.cs.princeton.edu/code/edu/princeton/cs/algs4/KruskalMST.java.html'],
    notes: [
      ['判环只看已选边', '最开始每个顶点自成一组。考察边 uv 时，若 u 和 v 已在同一组，加入它一定成环。否则选入并合并两组，实际编程时可用并查集。'],
      ['什么时候可以停？', '每选一条边，连通分量就少一个。从 n 个分量减到 1 个，恰好选 n − 1 条。若图不连通，遍历完所有边只能得到最小生成森林。'],
      ['权值相同，树一定不同吗？', '不一定。这里 BD、CE 都能用相同成本连接两组，所以可以互换。如果原图本来就是一棵树，即使所有边等权，也只有一种生成树。']
    ],
    quiz: [
      {q: '已选 AB、BC，下一条 AC 权值只有 3。为什么要跳过它？', options: ['权值必须是偶数','A 和 C 已连通','A 已经用过一次'],correct: 1,why: 'A 经 B 已可到达 C。此时再加 AC，会得到环 A−B−C−A。顶点可以多次作为端点。'},
      {q: '一张有 9 个顶点的连通无向图，已按 Kruskal 选了 5 条边。还需要选几条？', options: ['3 条','4 条','取决于边权'],correct: 0,why: '最终要选 9 − 1 = 8 条，已经选了 5 条，还差 3 条。被跳过的边不计入。'},
      {q: '在演示图里，把 BD 与 CE 的考察顺序调换，结果会怎样？',options: ['总权值变大','两条边都要选','树的边集改变，总权值仍为 19'],correct: 2,why: '两条边均重 7，任意一条就能接通两侧。前四条的成本为 12，加上 7 得 19。'}
    ],
    cases: [makeCase('BD'), makeCase('CE')]
  };
})();
