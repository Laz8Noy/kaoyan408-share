// RFC 791 §3.2。场景均为无选项的完整 IPv4 数据报，按每次尽量装满的规则分片。
(() => {
  'use strict';
  const header = 20;
  const ink = '#173c35', green = '#126657', pale = '#cce7dc';
  const hot = '#c24921', peach = '#ffdfca', paper = '#fffefa';

  // 只用本文件内的固定文案和数字构图。坐标对应播放器的 560 × 310 画布。
  const label = (x, y, str, size = 21, color = ink, align = 'middle', weight = 600) =>
    `<text x="${x}" y="${y}" text-anchor="${align}" font-size="${size}" fill="${color}" font-weight="${weight}">${str}</text>`;
  const box = (x, y, w, h, fill, r = 8) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const heading = (y, title, value) => label(26, y, title, 21, ink, 'start')
    + label(534, y, value, 21, green, 'end');
  const pulse = body => `<g class="pulse">${body}</g>`;

  function buildCase(name, total, mtu) {
    const data = total - header;
    const capacity = mtu - header;
    const units = Math.floor(capacity / 8);
    const aligned = units * 8;
    const spare = capacity - aligned;
    const parts = [];
    // 先判断剩余数据能否整包发出。末片允许利用对齐后余下的 0～7 B 空间。
    for (let start = 0; start < data;) {
      const remaining = data - start;
      const mf = Number(remaining > capacity);
      const size = mf ? aligned : remaining;
      parts.push({ start, size, offset: start / 8, mf, length: size + header });
      start += size;
    }
    const frames = [];
    const add = (title, text, calc, alt, svg) => frames.push({ title, text, calc, alt, svg });

    // 包结构图突出首部占用，后面的数据轴才按字节等比绘制。
    const packet = (y, value, fill) => box(26, y, 126, 56, pale)
      + label(89, y + 36, '首部 20 B', 20)
      + box(157, y, 377, 56, fill) + label(345, y + 36, value, 23, paper);
    add('先扣掉原包首部',
      `原包总长超过下一跳的 MTU，且 DF 为 0，允许分片。只给数据部分编号，原包的首部不参与编号。`,
      `${total} − 20 = ${data} B 数据`,
      `原包总长 ${total} B，其中数据 ${data} B。下一跳每个 IP 包最多 ${mtu} B，包含首部。`,
      heading(38, '原始 IPv4 数据报', `总长 ${total} B`) + packet(54, `数据 ${data} B`, green)
      + heading(155, '下一跳能装多少？', `MTU ${mtu} B`) + packet(171, '剩余空间待计算', hot)
      + label(280, 274, '结构示意，首部和数据未按比例绘制', 18, green));

    const group = Array.from({ length: 8 }, (_, i) =>
      box(26 + 64 * i, 62, 60, 54, green) + label(56 + 64 * i, 96, '1 B', 20, paper)).join('');
    add('非末片按 8 B 对齐',
      `每片都要留出 20 B 首部。片偏移以 8 B 为单位，非末片必须装整组，下一片才能写出整数偏移。${spare ? `这里先空出 ${spare} B。` : '这里刚好整除。'}`,
      `⌊${capacity} ÷ 8⌋ × 8 = ${aligned} B`,
      `每片数据上限 ${capacity} B。分成 ${units} 个 8 B 的整组，还剩 ${spare} B。`,
      heading(40, '一组数据', '8 B') + group
      + heading(159, '每片数据上限', `${mtu} − 20 = ${capacity} B`)
      + pulse(box(26, 178, 322, 61, pale) + label(187, 217, `${units} 组 × 8 B`, 24)
      + box(355, 178, 179, 61, peach) + label(445, 217, `余 ${spare} B`, 24))
      + label(280, 282, `非末片最多装 ${aligned} B 数据`, 22, green));

    // 数据轴上标的是边界，区间左闭右开。表格和动画取自同一个分片序列。
    function board(isVisible, active, receiving) {
      const axis = n => 30 + 500 * n / data;
      let svg = heading(32, receiving ? '接收端重组' : '原数据字节位置', `共 ${data} B`);
      const xs = [55, 155, 267, 383, 489];
      ['片号', '数据/B', '总长/B', '片偏移', 'MF'].forEach((s, i) => {
        svg += label(xs[i], 149, s, 19, green);
      });
      parts.forEach((p, i) => {
        const shown = isVisible(i);
        const x = axis(p.start), width = axis(p.start + p.size) - x;
        const y = 162 + i * 46;
        const fill = i === active ? hot : shown ? green : pale;
        const bar = box(x + 1.5, 48, width - 3, 44, fill, 6)
          + label(x + width / 2, 77, shown ? `第 ${i + 1} 片` : receiving ? '待接收' : '待切分', 20, shown ? paper : ink);
        // 尚未切出的部分连成一段，避免提前透露后面的切分点。
        if (shown || receiving) {
          svg += i === active ? pulse(bar) : bar;
          svg += label(x, 116, p.start, 18, i === active ? hot : ink);
        } else if (i === active + 1) {
          svg += box(x + 1.5, 48, 530 - x - 3, 44, pale, 6)
            + label((x + 530) / 2, 77, '待切分', 20) + label(x, 116, p.start, 18);
        }
        const fields = shown ? [i + 1, p.size, p.length, p.offset, p.mf] : [i + 1, '—', '—', '—', '—'];
        svg += box(18, y, 524, 42, i === active ? peach : paper);
        fields.forEach((v, j) => { svg += label(xs[j], y + 29, v, 22, ink, 'middle', i === active ? 700 : 500); });
      });
      return svg + label(530, 116, data, 18);
    }
    const describe = p => `数据 ${p.size} B，总长 ${p.length} B，片偏移 ${p.offset}，MF 为 ${p.mf}。`;
    parts.forEach((p, i) => {
      const details = i === 0
        ? `从字节 0 开始，取到字节 ${p.size - 1}。填总长时加回 20 B 首部，后面还有数据，所以 MF 置 1。`
        : p.mf
          ? `前面已发送 ${p.start} B 数据。从字节 ${p.start} 开始再取 ${p.size} B，仍有剩余。计算片偏移时跳过所有首部。`
          : `余下 ${p.size} B，能装进 ${capacity} B 的空间。末片后面没有数据，MF 置 0，长度无需凑成 8 的倍数。`;
      add(p.mf ? `写出第 ${i + 1} 片` : '末片直接装余量', details,
        `片偏移 = ${p.start} ÷ 8 = ${p.offset}`,
        `第 ${i + 1} 片覆盖字节 ${p.start} 至 ${p.start + p.size - 1}。${describe(p)}`,
        board(j => j <= i, i, false));
    });

    const last = parts.at(-1);
    add('末片先到，能交付吗？',
      `接收端按源地址、目的地址、协议和标识匹配同一组分片。先收到 MF 为 0 的末片，就能推算原数据长度，但前面还有空缺。`,
      `${last.offset} × 8 + ${last.size} = ${data} B`,
      `只收到末片，字节 0 至 ${last.start - 1} 仍缺失。`,
      board(i => i === parts.length - 1, parts.length - 1, true));
    add('按偏移放回首片',
      `首片的偏移为 0，直接放到最左侧。现在两端都有数据，中间仍缺一段，必须继续等待。`,
      `还缺 ${last.start} − ${aligned} = ${last.start - aligned} B`,
      `已收到首片和末片，字节 ${aligned} 至 ${last.start - 1} 仍缺失。`,
      board(i => i === 0 || i === parts.length - 1, 0, true));
    const sum = parts.reduce((n, p) => n + p.length, 0);
    add('填满空缺，核对总长',
      `第 2 片补齐中间的空缺，重组后总长仍为 ${total} B。链路上每片各带一个首部，所以各片总长之和多出 ${sum - total} B。`,
      `${parts.map(p => p.length).join(' + ')} = ${sum} B`,
      `数据已连续。各片的片偏移依次为 ${parts.map(p => p.offset).join('、')}，总数据量 ${data} B。`,
      board(() => true, 1, true));
    return { name, given: `原包总长 ${total} B，首部 20 B，允许分片。MTU 为 ${mtu} B，求各片总长、片偏移和 MF。`, frames };
  }

  window.lessons.ipv4 = {
    title: 'IPv4 分片',
    question: '算片偏移时，为什么要先去掉首部再除以 8？',
    intro: '原包未分片，DF = 0，首部均为 20 B。每次尽量装满，字节从 0 编号。',
    source: ['RFC 791 · Internet Protocol §3.2', 'https://www.rfc-editor.org/rfc/rfc791.html#section-3.2'],
    notes: [
      ['先看能否直接发送', 'MTU 限制整个 IP 包的长度。若总长不超过 MTU，直接发送。若超长且 DF = 1，路由器必须丢弃该包。'],
      ['非末片和末片分开算', '设每片可用空间 C = MTU − 首部长度。非末片最多装 ⌊C ÷ 8⌋ × 8 B。只要剩余数据不超过 C，就能作为末片发出。'],
      ['片偏移始终参照原包', '片偏移 = 本片起始数据字节编号 ÷ 8。若分片再次被切开，子片偏移还要计入父片偏移，最后一个子片继承父片的 MF。']
    ],
    quiz: [
      { q: '首部 20 B，MTU 为 1000 B。非末片最多能装多少数据？',
        options: ['980 B', '976 B', '1000 B'], correct: 1,
        why: '先减首部得到 980 B，最多放 122 组，每组 8 B。122 × 8 = 976 B，另有 4 B 用不上。' },
      { q: '前两片总长各为 820 B，每片首部 20 B。连续切分时第 3 片的片偏移是多少？',
        options: ['200', '205', '1600'], correct: 0,
        why: '前两片共有 2 × (820 − 20) = 1600 B 数据。片偏移字段以 8 B 为单位，所以填 200。' },
      { q: '一片的 MF = 1，片偏移为 100。再次分成两片，第一子片带 400 B 数据。第二子片的片偏移和 MF 是多少？',
        options: ['50，1', '150，0', '150，1'], correct: 2,
        why: '父片从原数据的第 800 号字节开始。再走 400 B，偏移为 (800 + 400) ÷ 8 = 150。父片后仍有数据，第二子片的 MF 仍是 1。' }
    ],
    // 前两例只改 MTU。第三例的末片可放满 1381 B，按 1376 B 直接向上取整会多算一片。
    cases: [buildCase('整组装满', 4023, 1500), buildCase('余出 5 B', 4023, 1401), buildCase('末片用满', 4153, 1401)]
  };
})();
