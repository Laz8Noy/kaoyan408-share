(() => {
  'use strict';
  // 图中第 0 位在最右侧。c[i] 是送入第 i 位的进位，c[8] 是最后的进位。
  const hex = n => n.toString(16).toUpperCase().padStart(2, '0') + 'H';
  const signed = n => n < 128 ? n : n - 256;
  const bit = (n, i) => (n >> i) & 1;

  function diagram(a, b, c, i) {
    const ink = '#173c35', teal = '#126657', red = '#b43f19';
    const pieces = ['<g font-size="20" font-weight="600" text-anchor="middle">'];
    const label = (x, y, value, color = ink, size = 20) =>
      pieces.push(`<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${value}</text>`);
    const center = n => 510 - n * 51;
    ['位号','进位','A','+ B','结果'].forEach((word, row) => label(49, 32 + row * 46, word));
    pieces.push('<path d="M20 184H540" stroke="#72978a" stroke-width="2"/>');
    for (let n = 7; n >= 0; n--) {
      const x = center(n);
      const active = i === n, done = i >= n;
      pieces.push(`<rect x="${x - 22}" y="9" width="44" height="225" rx="8" fill="${active ? '#ffdfca' : done ? '#d6ebe0' : '#fffefa'}" stroke="${active ? red : '#adcbbf'}"/>`);
      label(x, 32, n === 7 ? '符号' : n, n === 7 ? red : teal, 17);
      label(x, 78, c[n] ?? '·', i + 1 === n ? red : teal, 22);
      label(x, 124, bit(a, n), ink, 26);
      label(x, 170, bit(b, n), ink, 26);
      label(x, 217, done ? bit(a + b, n) : '·', active ? red : teal, 26);
    }
    if (i >= 0 && i <= 7) {
      const x = center(i);
      pieces.push(`<path class="trace" pathLength="1" d="M${x} 58q-24 -33 -48 -5" stroke="${red}" fill="none" stroke-width="3"/>
        <path d="M${x - 52} 57l3 -11 8 7Z" fill="${red}"/>`);
    }
    if (i >= 7) {
      label(83, 78, c[8], red, 23);
      label(280, 279, `CF = ${c[8]}，OF = ${c[7]} ⊕ ${c[8]} = ${c[7] ^ c[8]}`, ink, 24);
    } else {
      label(280, 279, i < 0 ? '从最右边的第 0 位开始，初始进位为 0' : `第 ${i} 位写 ${bit(a + b, i)}，向左进 ${c[i + 1]}`, teal, 21);
    }
    return pieces.join('') + '</g>';
  }

  function makeCase(a, b) {
    const result = (a + b) & 255, name = hex(a) + ' + ' + hex(b);
    const c = [0], frames = [];
    function add(i, title, text, calc) {
      frames.push({title, text, calc, alt: name + '。' + title + '。' + calc, svg: diagram(a, b, c, i)});
    }
    add(-1, '先写成八位二进制', '一位十六进制数正好能写成四位二进制数。把两个数右对齐。最左边这一列，按补码解释时就是符号位。', `A = ${hex(a)}，B = ${hex(b)}，初始进位为 0`);
    for (let i = 0; i <= 7; i++) {
      const x = bit(a, i), y = bit(b, i), s = x + y + c[i];
      c.push(s >> 1);
      const note = i === 6 ? '这次送入符号位的进位要记下，稍后用它判断溢出。'
        : i === 7 ? '符号位也照常相加。送出的进位就是 CF，不再写入八位结果。'
        : `这一列加上右边传来的 ${c[i]}，合计是 ${s}。本列写 ${s % 2}，再把 ${c[i + 1]} 送到左边一列。`;
      add(i, i === 7 ? '算到符号位' : `计算第 ${i} 位`, note, `${x} + ${y} + ${c[i]} = ${s}，写 ${s % 2} 进 ${c[i + 1]}`);
    }
    const cf = c[8], of = c[7] ^ cf;
    add(8, '按无符号数读结果', `${a} + ${b} = ${a + b}，${cf ? '超过了 255，八位装不下。舍去最高进位后只剩' : '在 0 到 255 之间，八位可以直接表示'} ${result}。看最高位送出的进位就能判断。`, `CF = ${cf}，低八位为 ${hex(result)}`);
    add(9, '按补码读同一组位', `数学和为 ${signed(a) + signed(b)}，${of ? '超出' : '落在'} −128 到 127 的范围${of ? '，所以发生有符号溢出' : '内'}。低八位 ${hex(result)} 读作 ${signed(result)}。符号位的进位与出位${of ? '不同' : '相同'}。`, `OF = ${c[7]} ⊕ ${cf} = ${of}，CF = ${cf}`);
    return {name, given: `用八位加法器计算 ${name}。写出低八位，并判断进位标志 CF 和溢出标志 OF。`, frames};
  }

  window.lessons.flags = {
    title: '补码加法与溢出',
    question: '没有最高进位，为什么也可能溢出？',
    intro: '这里使用 8 位加法器，H 表示十六进制，⊕ 表示异或。进位与溢出都由同一次加法得到，判断时要先读清数据类型。',
    source: ['Arm · 加法中的进位与溢出', 'https://developer.arm.com/community/arm-community-blogs/b/architectures-and-processors-blog/posts/condition-codes-1-condition-flags-and-codes'],
    notes: [
      ['无符号加法看 CF', '八位无符号数的范围是 0 到 255。若第 7 位向外进 1，CF = 1，数学和超出范围。低八位保存的是数学和除以 256 的余数。'],
      ['补码加法看 OF', '八位补码的范围是 −128 到 127。同号相加而结果变号，就发生了溢出。硬件用送入符号位的进位与符号位的出位做异或，两者不同时 OF = 1。'],
      ['一组位，两种读法', '例如 FFH 作为无符号数是 255，作为补码是 255 − 256 = −1。两种读法下，加法器算出的低八位完全相同。本例只讨论加法。']
    ],
    quiz: [
      {q:'八位加法 40H + 40H，CF 和 OF 各是多少？',options:['1 和 1','1 和 0','0 和 1'],correct:2,why:'64 + 64 = 128，无符号数可以表示，补码的正数上限却是 127。结果为 80H，CF = 0，OF = 1。'},
      {q:'八位加法 FEH + 02H 的低八位和标志位是？',options:['00H，CF = 0，OF = 1','00H，CF = 1，OF = 0','FFH，CF = 1，OF = 0'],correct:1,why:'254 + 2 = 256，有最高进位。按补码读则为 −2 + 2 = 0，没有有符号溢出。'},
      {q:'符号位的进位为 0，出位为 1。哪种说法正确？',options:['CF 和 OF 都为 1','只有 CF 为 1','只有 OF 为 1'],correct:0,why:'CF 直接取出位，OF 取 0 ⊕ 1。二者可以同时为 1，例如 80H + 80H。'}
    ],
    cases: [makeCase(127,1), makeCase(255,1), makeCase(128,128), makeCase(35,27)]
  };
})();
