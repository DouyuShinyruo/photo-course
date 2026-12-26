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
      options: ['白墙变灰', '白墙更白', '没有任何影响'],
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
      type: 'prose',
      html: `
        <p>白墙那张：一开始矩阵测光把白墙拍成了灰（亮度 −1.6 挡）。按住 ± 键转主拨盘加曝光补偿，加 1 挡时还偏暗，加到 1 挡多（4 格）白墙亮起来、高光又没溢出；再加一格，高光就溢出了——“白加”也要有度。</p>
        <p>逆光那张：矩阵测光按亮背景来曝光，人影糊成一团。切到{{spot-metering}}按主体测光，或者加 1 挡补偿，主体就显出来了；代价是背景会更亮，这就是逆光要做的取舍。</p>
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
    { type: 'quiz', ids: ['q-meter-1', 'q-meter-2', 'q-meter-3', 'q-meter-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-meter-1',
      prompt: '用矩阵测光拍雪景，0 补偿，雪为什么会变灰？',
      options: ['测光表把画面当成中灰来曝光，把亮的东西压暗了', '雪太冷', '镜头没擦干净'],
      answer: 0,
      explain: '测光表的目标是把测到的区域拍成中灰，大面积亮的东西就会被压暗。所以要加曝光补偿。',
    },
    {
      id: 'q-meter-2',
      prompt: '“白加黑减”里的“黑减”是指什么？',
      options: ['拍深色物或夜景时减曝光补偿，让画面按你想要的暗度出现', '把黑色物体涂白', '减少 ISO'],
      answer: 0,
      explain: '深色物和夜景会被测光表提亮，减曝光补偿才能还原现场该有的暗。',
    },
    {
      id: 'q-meter-3',
      prompt: '逆光拍一个人或雕塑，想让主体有亮度，哪种做法最直接？',
      options: ['用点测光测主体，或加 1 挡左右曝光补偿', '用亮部重点测光再减补偿', '把 ISO 调到 100'],
      answer: 0,
      explain: '点测光按主体亮度来曝光；或者直接加曝光补偿让整体变亮，两种都能把主体提起来。',
    },
    {
      id: 'q-meter-4',
      prompt: 'Z5II 的“亮部重点测光”有什么特点？',
      options: ['优先保住高光，画面会整体偏暗', '只测中央一个点', '让暗部自动变亮'],
      answer: 0,
      explain: '亮部重点测光会按最亮的区域来定曝光，避免高光溢出，所以画面通常偏暗一些。',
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
