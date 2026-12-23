# 四科考点推演

[回到在线课堂](https://laz8noy.github.io/kaoyan408-share/) · [排序算法演示](https://laz8noy.github.io/kaoyan408-share/11-408专业课交互课件/排序算法可视化.html)

四组原创讲解面向 408 复习。先在纸上写下预测，再点“下一步”核对。用空格播放或暂停，方向键单步，R 回到起点。点放大键可在大图中继续前进或回退。切换情境只改变题目条件，随堂题按学科保留到刷新为止。

## 数据结构 · 哪条边会成环？

[从跳过 AC 这一步开始](https://laz8noy.github.io/kaoyan408-share/#kruskal/1/4)。纸上先只画已选边，别把原图里的边都算进去。AB 和 BC 已选，A 可以经 B 走到 C，所以不能再加 AC。最终左右两组内部花费分别为 1 + 2 和 4 + 5。连接两组只需再花 7，总计 19。BD 和 CE 任取一条即可。

核对 [Princeton Algorithms · KruskalMST](https://algs4.cs.princeton.edu/code/edu/princeton/cs/algs4/KruskalMST.java.html) 的排序、并查集与停止条件。

## 计算机组成原理 · 两种溢出判断

[对照 FFH + 01H](https://laz8noy.github.io/kaoyan408-share/#flags/2/11)。八位加法的低八位为 00H。无符号算式是 255 + 1 = 256，超出范围，所以 CF = 1。补码算式是 −1 + 1 = 0，结果可表示，所以 OF = 0。四组 (CF, OF) 依次为 (0, 1)、(1, 0)、(1, 1)、(0, 0)。

参见 [Arm 对进位与有符号溢出的区分](https://developer.arm.com/community/arm-community-blogs/b/architectures-and-processors-blog/posts/condition-codes-1-condition-flags-and-codes)。页面用 CF、OF 标注加法进位和有符号溢出，分别对应文中的 C、V。最高位进位与出位的异或见 [Oakland University 加法器讲义](https://www.secs.oakland.edu/~llamocca/Courses/ECE4710/Notes%20-%20Unit%202.pdf#page=9)。

## 操作系统 · 一次缺页能扫过几格？

[从第一圈清零结束开始](https://laz8noy.github.io/kaoyan408-share/#clock/1/6)。把指针当作下一格的检查标记。初始四个 R 都是 1，前四次检查只清零，第五次检查才能换出页 1。这五次检查由同一次缺页引起。在访问串 5、2、6、1 上，只有页 2 命中。把初始 R 换成 1、0、1、0 后，第一次缺页就换走页 2，四次访问全都缺页。

采用基本 CLOCK，命中置位且指针不动。参见 [OSTEP 第 22 章](https://pages.cs.wisc.edu/~remzi/OSTEP/vm-beyondphys-policy.pdf#page=12)。

## 计算机网络 · 片偏移怎么填？

[看 MTU 为 1401 B 时的末片](https://laz8noy.github.io/kaoyan408-share/#ipv4/3/5)。减去 20 B 首部后，每片能装 1381 B 数据。非末片只能用 172 组共 1376 B，第三片从原数据的第 2752 号字节开始，偏移字段填 344。末片可以用满 1381 B。MF 表示后面还有分片，只有末片取 0。DF 置 1 表示禁止分片。

模型为无选项、允许分片的普通数据报，参见 [RFC 791 §3.2](https://www.rfc-editor.org/rfc/rfc791.html#section-3.2)。

## 维护

- 每科脚本都把情境、每一步的 SVG、文字描述和测验放在同一份数据里。新增 / 修改例题后，核对上面的最终结果与练习解释。
- 链接使用 `#科目标识/情境号/步骤号`，两个号码均从 1 开始。加 `/quiz` 可定位该科练习。答题选择不会写入分享链接。
- 短片以各科情境 1 为准，1080 × 1440，无声。重新导出需 Node.js、Playwright 可用的 Chromium 和支持 libx264 的 FFmpeg。先备份已有短片，在仓库根目录运行 `node 09-生成脚本/render_lessons.cjs`，也可以追加输出目录，避免直接覆盖。环境变量 `FFMPEG` 可指定可执行文件，`CHROME_CHANNEL` 可指定已安装的浏览器通道。
