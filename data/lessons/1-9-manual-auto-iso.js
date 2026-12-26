// 第 1.9 课：M 挡 + 自动 ISO。
export default {
  id: '1-9-manual-auto-iso',
  stage: 1,
  order: 9,
  title: 'M 挡 + 自动 ISO：锁住两个，把亮度交给相机',
  status: 'ready',
  durationMin: 40,
  prereq: ['1-8-histogram'],
  sections: [
    {
      type: 'question',
      prompt: 'M 挡下同时打开了自动 ISO，转主拨盘改快门，画面亮度会变吗？',
      options: ['会，马上变亮或变暗', '通常不变，相机用 ISO 补回来（除非 ISO 到头）', '相机会自动切回 P 挡'],
      answer: 1,
      reveal:
        '{{manual-mode}}加上{{auto-iso}}，光圈和快门由你锁住，相机用 ISO 把亮度补齐；除非 ISO 已经到上限或下限，才会出现过曝或欠曝。',
    },
    {
      type: 'prose',
      html: `
        <p>M 挡的意思是：光圈和快门都听你的。机背和取景器里的{{exposure-indicator}}会告诉你，当前设定比测光建议亮多少、暗多少：0 是刚好，正数偏亮，负数偏暗。</p>
        <p>如果完全手动，光线一变你就得重新调参数。街头的傍晚、外滩的蓝调时刻，天一分钟一个样，来不及。这时打开自动 ISO：</p>
        <ul>
          <li>你在 M 挡定好光圈和快门（比如 f/4、1/60 凝固行人）。</li>
          <li>相机从这个基准 ISO 往高自动加，把亮度补到测光认为的刚好。</li>
          <li>光线变暗，ISO 自己升；光线变亮，ISO 自己降（不会低于你设定的基准 ISO）。</li>
          <li>代价是 ISO 高了噪点多，所以第 0.3 课设了上限 6400。</li>
        </ul>
        <p>按住 ISO 键转副拨盘可以开关自动 ISO。想要剪影、想把夜景拍暗一点，就关掉自动 ISO 固定 ISO，或者按住 ± 键转拨盘给自动 ISO 一个负的补偿。</p>
      `,
    },
    {
      type: 'widget',
      id: 'm-auto-iso-lab',
      widget: 'camera-lab',
      config: {
        sceneId: 'window-still',
        initial: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
        missions: [
          {
            id: 'lock-and-let-iso',
            title: '锁住光圈快门，亮度稳住',
            conditions: [
              { type: 'settings', mode: 'M' },
              { type: 'brightness', withinStops: 0.67 },
              { type: 'noise', maxSigma: 0.05 },
            ],
            hint: '按住 ISO 键转副指令拨盘打开自动 ISO；再转主拨盘改快门，看 ISO 会不会自动补上。',
          },
        ],
      },
    },
    {
      type: 'prose',
      html: `
        <p>模拟器一开始是 M 挡、f/4、1/60、ISO 100，自动 ISO 关着：亮度 −2 挡，画面偏暗。按住 ISO 键（点一下可以锁定按住状态）转副指令拨盘，把自动 ISO 打开：ISO 自动跳到 320，亮度回到 0 附近。</p>
        <p>接着用主拨盘把快门从 1/60 改到 1/25：快门慢了，ISO 又自己从 320 降到 125，亮度几乎不动。你只负责“锁住光圈和快门”，亮度交给相机。注意看任务里的噪点条件，ISO 高的时候噪点会跟着涨。</p>
      `,
    },
    {
      type: 'keyidea',
      text: 'M 挡 + 自动 ISO：光圈快门你锁，亮度让相机用 ISO 补。适合光线会变的场合；代价是 ISO 和噪点，所以要有上限。',
    },
    {
      type: 'assignment',
      card: {
        goal: '傍晚去外滩拍一组：锁定光圈和快门，开自动 ISO，让天色变暗时亮度保持稳定。',
        constraints: [
          'M 挡，光圈定 f/4 或 f/5.6，快门定 1/60 左右（拍车流可以 1/15，靠栏杆）',
          '打开自动 ISO，上限 6400，最小快门速度 1/60',
          '从太阳还亮拍到天色暗下来，拍 6 张，记下每张的 ISO',
        ],
        shots: 6,
        spot: '外滩、北外滩滨江',
        minutes: 50,
        checklist: [
          '全程在 M 挡，光圈和快门没有动过',
          'ISO 随天色变暗自动升高，画面亮度看起来一致',
          '知道哪张 ISO 最高、噪点最明显',
          '想拍得更暗更有气氛时，知道该关自动 ISO 还是减曝光补偿',
        ],
      },
    },
    { type: 'quiz', ids: ['q-m-1', 'q-m-2', 'q-m-3', 'q-m-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-m-1',
      prompt: 'M 挡、关掉自动 ISO，转动主拨盘和副拨盘，相机会自动帮你改什么？',
      options: ['什么都不自动改', '自动改 ISO', '自动改快门'],
      answer: 0,
      explain: 'M 挡固定 ISO 时，光圈、快门、ISO 全由你定；相机只显示曝光指示。',
    },
    {
      id: 'q-m-2',
      prompt: 'M 挡 + 自动 ISO 下，转主拨盘把快门调快一挡，通常会发生什么？',
      options: ['画面暗一挡', 'ISO 自动高约一挡，亮度基本不变', '光圈自动开大一挡'],
      answer: 1,
      explain: '相机用 ISO 把快门变快少的进光补回来，亮度保持不变，不过噪点会多一点。',
    },
    {
      id: 'q-m-3',
      prompt: '什么时候应该关掉自动 ISO？',
      options: ['想故意拍剪影、固定暗调画面的时候', '光线一直在变的时候', '手持拍傍晚街头的时候'],
      answer: 0,
      explain: '要剪影或固定亮度氛围时，让相机别再用 ISO 把画面提亮；光线多变的场合反而更适合自动 ISO。',
    },
    {
      id: 'q-m-4',
      prompt: 'M 挡 + 自动 ISO 下，按住 ± 键转拨盘加曝光补偿，会怎样？',
      options: ['没有作用', '相机会把 ISO 再抬高一些，画面变亮', '相机退出 M 挡'],
      answer: 1,
      explain: '自动 ISO 工作时，曝光补偿会改变相机补光的目标：加补偿，ISO 抬高、画面更亮；减补偿则更暗。',
    },
  ],
  fieldGuide: [
    {
      topic: 'M 挡 + 自动 ISO',
      rows: [
        ['M 挡', '光圈快门都由你定；曝光指示看偏差（正亮负暗）'],
        ['打开自动 ISO', '按住 ISO 键转副指令拨盘'],
        ['自动 ISO 补光', '从你设的基准 ISO 往高补，不往低'],
        ['别忘了', 'ISO 上限先设 6400'],
        ['适合', '傍晚、蓝调、室内窗边等光线会变的场合'],
        ['想拍暗', '关自动 ISO 固定 ISO，或减曝光补偿'],
      ],
    },
  ],
};
