// 第 1.7 课：测光与曝光补偿。
export default {
  id: '1-7-metering',
  stage: 1,
  order: 7,
  title: '测光与曝光补偿：相机觉得对，不一定是你想要的',
  status: 'ready',
  durationMin: 40,
  prereq: ['1-6-modes'],
  sections: [
    {
      type: 'question',
      prompt: '拍一大面白墙，按相机测光、0 补偿拍出来会怎样？',
      options: ['白墙被拍成灰色，比眼见的暗', '白墙被拍得更白，几乎接近纯白', '和眼睛看到的一样，测光本来就很准'],
      answer: 0,
      reveal:
        '{{metering}}表把测到的区域都当成{{mid-gray}}（中灰）来曝光。雪、白墙这种大面积浅色会被压暗成灰；深色建筑、夜景又会被提亮。所以要“白加黑减”。',
    },
    {
      type: 'prose',
      html: `
        <p>相机不会思考，它只会测光：算一算画面里有多亮，然后给你一组“刚好”的设定。Z5II 有四种{{metering}}模式（模拟器里用“测光”按钮切换）：</p>
        <ul>
          <li><strong>矩阵测光</strong>：看全画面，日常默认。</li>
          <li><strong>中央重点测光</strong>：更看重画面中央一块。</li>
          <li><strong>{{spot-metering}}</strong>：只测中央小圆，逆光拍主体时用它。</li>
          <li><strong>亮部重点测光</strong>：优先保住高光，画面会整体偏暗。</li>
        </ul>
        <p>问题在于：测光表永远想把测到的区域拍成中灰。所以雪景和白墙会被拍灰，夜里的黑色建筑会被拍亮。解决办法是{{ec}}：</p>
        <ul>
          <li><strong>白加</strong>：雪、白墙、浅色衣服，加上 +1 到 +2 挡。</li>
          <li><strong>黑减</strong>：深色建筑、夜景、想让画面暗一点，往下减 −1 到 −2 挡。</li>
        </ul>
        <p>曝光补偿在 P、S、A 挡直接改变亮度；M 挡固定 ISO 时只影响{{exposure-indicator}}。补偿范围是 ±5 挡，1/3 挡一步。</p>
      `,
    },
    {
      type: 'widget',
      id: 'white-wall-lab',
      widget: 'camera-lab',
      config: {
        sceneId: 'white-facade',
        unlock: { modes: ['P', 'S', 'A', 'M'], controls: ['aperture', 'shutter', 'program', 'iso', 'ec', 'metering'] },
        initial: { mode: 'P', apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
        missions: [
          {
            id: 'make-white-white',
            title: '让白墙白起来',
            conditions: [
              { type: 'settings', mode: 'P' },
              { type: 'brightness', withinStops: 0.67 },
              { type: 'luma', region: 'subject', min: 0.58 },
              { type: 'noClipHigh', maxFraction: 0.08 },
            ],
            hint: '按住 ± 键转主指令拨盘，加 1 挡多（4 格左右）的曝光补偿；别加过头，白墙高光会溢出。',
          },
        ],
      },
    },
    {
      type: 'widget',
      id: 'backlit-lab',
      widget: 'camera-lab',
      config: {
        sceneId: 'backlit-subject',
        unlock: { modes: ['P', 'S', 'A', 'M'], controls: ['aperture', 'shutter', 'program', 'iso', 'ec', 'metering'] },
        initial: { mode: 'P', apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
        missions: [
          {
            id: 'lift-subject',
            title: '让逆光的主体亮起来',
            conditions: [
              { type: 'settings', mode: 'P' },
              { type: 'luma', region: 'subject', min: 0.18 },
              { type: 'noClipHigh', maxFraction: 0.05 },
            ],
            hint: '两种办法任选：点两次“测光”按钮切到点测光，让相机按主体测光；或者按住 ± 键转主拨盘加 1 挡曝光补偿。',
          },
        ],
      },
    },
    {
      type: 'widget',
      id: 'black-lab',
      widget: 'camera-lab',
      config: {
        sceneId: 'night-street',
        unlock: { modes: ['P', 'S', 'A', 'M'], controls: ['aperture', 'shutter', 'program', 'iso', 'ec', 'metering'] },
        initial: { mode: 'P', apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
        missions: [
          {
            id: 'make-black-black',
            title: '黑物要黑：把夜景拍回夜里',
            conditions: [
              { type: 'exposure', min: -2.33, max: -0.33 },
              { type: 'noClipLow', maxFraction: 0.25 },
              { type: 'noClipHigh', maxFraction: 0.02 },   // 压暗的同时亮部也不能死白
            ],
            hint: '按住 ± 键转主指令拨盘，一格一格往下减。减到 6 到 8 格之间才过：不减太亮，减过 9 格暗部就死黑了。',
          },
        ],
      },
    },
    {
      type: 'prose',
      html: `
        <p>从这一课起，实验室里的 ± 键和“测光”按钮开锁了（自动 ISO 还锁着，到 1.9 才开）。三个任务各用一张场景，每张下面有自己的任务面板。</p>
        <p>白墙那张：一开始矩阵测光把白墙拍成了灰（亮度 −1.6 挡）。按住 ± 键转主拨盘加曝光补偿，加 1 挡时还偏暗，加到 1 挡多（4 格）白墙亮起来、高光又没溢出；再加一格，高光就溢出了——“白加”也要有度。</p>
        <p>逆光那张：矩阵测光按亮背景来曝光，人影糊成一团。切到{{spot-metering}}按主体测光，或者加 1 挡补偿，主体就显出来了；代价是背景会更亮，这就是逆光要做的取舍。</p>
        <p>夜景那张是“黑减”的另一半。夜里的画面大部分是黑的和暗的，测光表照样想把它拍成中灰：一开始 0 补偿，相机给了 f/4、3.2 秒，夜景被提亮了 1.67 挡，夜不像夜。按住 ± 键转主指令拨盘往下减：减 2 挡（6 格）时亮度 −0.33，暗部溢出 4%；减 2.33 挡（7 格）时 −0.67、14%；减 2.67 挡（8 格）时 −1.00、21%；减到 3 挡（9 格），暗部溢出 27%，黑成一片，又过头了。所以这个任务的窗口是 6 到 8 格，7 格站在中间：<strong>黑物要黑，但黑里还要有东西。</strong>“暗部溢出”就是已经黑到看不出细节的像素占画面的比例，下一课的直方图会讲怎么看它。</p>
      `,
    },
    {
      type: 'keyidea',
      text: '测光表把测到的区域拍成中灰：白要加、黑要减。逆光主体用点测光或加曝光补偿；拿不准就拍一张，看直方图和回放再调。',
    },
    {
      type: 'assignment',
      card: {
        goal: '拍一组“会骗测光表”的场景：白色建筑立面，和一处逆光的主体。',
        constraints: [
          '找一面大面积的白色或浅色建筑立面，拍 3 张：0 补偿、+1、+2 挡各一张',
          '找一处逆光的主体（公园里的树、滨江的雕塑或建筑剪影），分别用矩阵测光和点测光各拍一张',
          '每张拍完都看一眼回放和直方图，确认高光有没有闪',
        ],
        shots: 6,
        spot: '武康大楼或外滩老建筑、杨浦滨江的白色厂房；公园或滨江的逆光树',
        minutes: 50,
        checklist: [
          '白墙那张加了曝光补偿，墙面亮起来了，回放里高光不闪',
          '能说出 0 补偿和白墙该有的亮度差了几挡',
          '逆光那张主体能看清（或者你故意要剪影）',
          '能说出矩阵测光和点测光拍出来差在哪',
        ],
      },
    },
    { type: 'quiz', ids: ['q-meter-1', 'q-meter-2', 'q-meter-3', 'q-meter-4'], review: 3 },
  ],
  questions: [
    {
      id: 'q-meter-1',
      prompt: '用矩阵测光拍雪景，0 补偿，雪为什么会变灰？',
      options: ['雪地反射的光线太杂，测光表根本测不准', '0 补偿的时候，相机默认会稍微欠曝一点', '测光表想把画面拍成中灰，就把雪压暗了'],
      answer: 2,
      explain: '测光表的目标是把测到的区域拍成中灰，大面积亮的东西就会被压暗，雪也一样。所以要加曝光补偿，把白加回来。',
    },
    {
      id: 'q-meter-2',
      prompt: '“白加黑减”里的“黑减”是指什么？',
      options: ['画面里黑色占得太多时，把 ISO 降一两挡', '拍深色的东西和夜景时，减一点曝光补偿', '用点测光对着画面里最黑的地方测一次'],
      answer: 1,
      explain: '深色的东西和夜景会被测光表提亮成中灰，减曝光补偿才能还原现场该有的暗。它调的是补偿，不是 ISO；对黑处测光反而会把黑拍得更亮。',
    },
    {
      id: 'q-meter-3',
      prompt: '逆光拍一个人或雕塑，想让主体有亮度，哪种做法最直接？',
      options: ['用点测光按主体测光，或者加 1 挡左右的补偿', '用亮部重点测光，先把背景的亮处保住', '把 ISO 固定在 100，让画面更干净'],
      answer: 0,
      explain: '点测光按主体亮度来曝光；或者直接加曝光补偿让整体变亮，两种都能把主体提起来。保住背景亮处、或者固定 ISO，都不会让黑着的主体变亮。',
    },
    {
      id: 'q-meter-4',
      prompt: 'Z5II 的“亮部重点测光”有什么特点？',
      options: ['只测画面正中央很小的一个点', '优先提亮暗部，画面整体会偏亮', '优先保住高光，画面整体会偏暗'],
      answer: 2,
      explain: '亮部重点测光按画面里最亮的部分来定曝光，高光不容易溢出，代价是其余部分会暗一些。只测中央一个点的是点测光；它也不会提亮暗部。',
    },
  ],
  fieldGuide: [
    {
      topic: '测光与曝光补偿',
      rows: [
        ['四种测光', '矩阵（默认）· 中央重点 · 点测光 · 亮部重点'],
        ['白加', '雪、白墙、浅色：+1 到 +2 挡'],
        ['黑减', '深色建筑、夜景：−1 到 −2 挡'],
        ['逆光主体', '点测光，或加 1 挡左右补偿'],
        ['范围', '±5 挡，1/3 挡一步'],
        ['M 挡固定 ISO', '曝光补偿只改曝光指示，不改亮度'],
      ],
    },
  ],
};
