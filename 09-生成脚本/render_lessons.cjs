/**
 * 用原始教学数据渲染图解短片。需 Node、Playwright 及含 libx264 的 FFmpeg。
 * 运行 node 09-生成脚本/render_lessons.cjs [输出目录]，默认写入 lessons。
 * 只渲染隔离页面里的图形和字幕。不会录屏、读取个人浏览器资料或访问外网。
 */
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const {chromium} = require('playwright');
const source = path.resolve(__dirname, '../lessons');
const out = process.argv[2] ? path.resolve(process.argv[2]) : source;
const template = `<!doctype html><html lang="zh-CN"><meta charset="UTF-8">
<style>
  *{box-sizing:border-box;margin:0}
  body{background:#fffefa;color:#173c35;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
  header,main,section,footer{padding:0 66px}
  header,footer{display:flex;align-items:center;justify-content:space-between;font-size:30px;font-weight:600}
  header{height:100px;background:#115f50;color:white}
  main{height:240px;display:flex;flex-direction:column;justify-content:center;gap:14px}
  h1{font-size:55px;letter-spacing:-1px}
  p{font-size:32px;line-height:1.55}
  article{display:grid;place-items:center;background:#eff5f0;height:586px}
  svg{width:968px;fill:#173c35}
  section{height:420px;padding-top:32px}
  h2{font-size:43px;line-height:1.3;margin-bottom:16px}
  h2 span{color:#b84217;font-size:34px;margin-right:22px}
  #copy{font-size:35px;height:184px;line-height:1.6}
  #calc{padding:17px 26px;background:#e1efe6;color:#115f50;font-size:35px;font-weight:700;border-radius:15px}
  footer{height:94px;gap:12px;font-size:25px;color:#406b5e}
  footer i{height:9px;border-radius:8px;flex:1;background:#cdded3}
  footer span{margin-left:14px}
</style>
<header>408 Share <span id="subject"></span></header>
<main><h1></h1><p id="problem"></p></main>
<article><svg viewBox="0 0 560 310"></svg></article>
<section><h2></h2><p id="copy"></p><p id="calc"></p></section>
<footer></footer></html>`;

async function render(page, key, name) {
  const frames = await page.evaluate(([key, name]) => {
    const lesson = window.lessons[key];
    document.querySelector('h1').textContent = lesson.title;
    document.querySelector('#subject').textContent = name + '  /  原创例题';
    document.querySelector('#problem').textContent = lesson.cases[0].given;
    return lesson.cases[0].frames.length;
  }, [key, name]);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '.frames-' + key + '-'));
  let duration = 0, last;
  const list = [];
  const fps = 16;
  for (let i = 0; i < frames; i++) {
    const seconds = await page.evaluate(([key, i, frames]) => {
      const f = window.lessons[key].cases[0].frames[i];
      const $ = tag => document.querySelector(tag);
      const art = $('svg');
      const previous = art.querySelector('[data-hand]')?.dataset.hand;
      art.innerHTML = f.svg;
      const hand = art.querySelector('[data-hand]');
      if (hand && previous != null) {
        const from = Number(previous), delta = (Number(hand.dataset.hand) - from + 4) % 4;
        hand.style.transformOrigin = '155px 155px';
        hand.animate([from, from + delta].map(n => ({transform:'rotate(' + n * 90 + 'deg)'})),
          {duration:550,easing:'cubic-bezier(.16,1,.3,1)',fill:'forwards'});
      }
      $('h2').innerHTML = '<span>第 ' + (i+1) + ' 步</span>' + f.title;
      $('#copy').textContent = f.text;
      $('#calc').textContent = f.calc;
      $('footer').innerHTML = '<i style="background:#126657"></i>'.repeat(i+1) + '<i></i>'.repeat(frames-i-1)
        + '<span>' + (i+1) + ' / ' + frames + '</span>';
      // 明确锁定每帧的相对时间，使截图速度不改变动画时长。
      $('#copy').animate([{transform:'translateY(14px)',opacity:.4},{transform:'none',opacity:1}],
        {duration:350,easing:'ease-out',fill:'both'});
      document.getAnimations().forEach(a=>{a.pause();a.currentTime=0});
      if ($('#copy').scrollHeight > $('#copy').clientHeight || $('#calc').getBoundingClientRect().bottom > 1355
        || $('h2').offsetHeight>70 || $('#problem').offsetHeight>125) throw Error('请缩短字幕：' + key + i);
      return Math.max(4, Math.ceil(f.text.length/9)) + (i === 0 ? 2 : 0);
    }, [key, i, frames]);
    for (let tick = 0; tick <= 12; tick++) {
      await page.evaluate(ms => document.getAnimations().forEach(a => a.currentTime = ms), tick * 1000 / fps);
      last = i + '-' + tick + '.png';
      await page.screenshot({path:path.join(tmp,last)});
      list.push('file ' + last, 'option framerate 16', 'duration ' + (tick === 12 ? seconds - 12/fps : 1/fps));
    }
    duration += seconds;
  }
  list.push('file ' + last, 'option framerate 16');
  fs.writeFileSync(path.join(tmp,'list.txt'), list.join('\n') + '\n');
  const result = spawnSync(process.env.FFMPEG || 'ffmpeg', [
    '-hide_banner','-loglevel','error','-f','concat','-safe','0','-i','list.txt','-r',String(fps),
    // 先把不等时长的 PNG 变为恒定帧率，补足片尾停留，再截取目标时长。
    '-vf','fps=16,tpad=stop_mode=clone:stop_duration=10','-t',String(duration),
    '-an','-map_metadata','-1','-c:v','libx264','-threads','3','-crf','20','-pix_fmt','yuv420p',
    '-movflags','+faststart','-y',path.join(out,key+'.mp4')
  ], {cwd:tmp,stdio:'inherit',windowsHide:true});
  if (result.status !== 0) throw result.error || Error('编码失败，退出码 ' + result.status);
  console.log(key, frames, duration + ' s');
  // 仅清理本次生成的、名称严格受控的帧文件，保留异常现场供定位问题。
  for (const file of fs.readdirSync(tmp)) {
    if (/^(?:\d+-\d+\.png|list\.txt)$/.test(file)) fs.unlinkSync(path.join(tmp,file));
  }
  fs.rmdirSync(tmp);
}

(async () => {
  fs.mkdirSync(out,{recursive:true});
  const browser = await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1080,height:1440},offline:true});
    const names = {kruskal:'数据结构',flags:'计算机组成原理',clock:'操作系统',ipv4:'计算机网络'};
    await page.setContent(template);
    await page.evaluate(()=>window.lessons={});
    const css = fs.readFileSync(path.join(source,'site.css'),'utf8');
    await page.addStyleTag({content:css.slice(css.indexOf('.trace {'),css.indexOf('.transport {border'))});
    for (const [key, name] of Object.entries(names)) {
      await page.addScriptTag({path:path.join(source,key+'.js')});
      await render(page,key,name);
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
