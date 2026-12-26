// 第 1.2 课：光圈（进光 + 景深）。
export default {
  id: '1-2-aperture',
  stage: 1,
  order: 2,
  title: '光圈：进光的第二扇门，还管着景深',
  status: 'ready',
  durationMin: 35,
  prereq: ['1-1-exposure'],
  sections: [
    {
      type: 'question',
      prompt: '同样距离、同一个焦段，想把背景拍虚，光圈应该往哪边调？',
      options: ['f/4 这边（开大）', 'f/16 这边（收小）', '和光圈没关系'],
      answer: 0,
      reveal:
        '光圈开大（f 值变小）进光更多，清晰的距离范围（景深）更浅，背景更虚。不过你这支 24-120 f/4 想虚化，长焦和靠近比光圈更管用，阶段 2 会细讲。',
    },
    {
      type: 'prose',
      html: `
        <p>上一课把光圈比作水龙头。它其实同时管两件事：<strong>开多大</strong>决定进光，<strong>开多大</strong>也决定画面里哪一段距离是清楚的。</p>
        <p>光圈用{{fnumber}}表示，写法像 f/4、f/8。记住一个反直觉的地方：<strong>数字越小，孔越大</strong>。你的 NIKKOR Z 24-120mm f/4 S 是恒定 f/4，最小能收到 f/22：</p>
        <p class="mono">f/4 → f/5.6 → f/8 → f/11 → f/16 → f/22</p>
        <p>每一格差一挡，相邻还能再分三小格（1/3 挡）。从 f/4 收到 f/8 是少两挡光（只剩四分之一）。反过来，从 f/8 开到 f/5.6 是多一挡。</p>
        <p>开大光圈：进光多、{{dof}}浅，主体清楚背景虚。收小光圈：进光少、{{dof}}深，前后都更清楚。{{dof}}就是“看起来清晰的前后距离范围”。</p>
      `,
    },
    {
      type: 'widget',
      id: 'aperture-lab',
      widget: 'camera-lab',
      config: {
        sceneId: 'window-still',
        initial: { mode: 'A', apertureLabel: 'f/11', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
        missions: [
          {
            id: 'blur-bg',
            title: '把背景拍虚',
            conditions: [
              { type: 'backgroundBlur', minPx: 7 },
              { type: 'brightness', withinStops: 0.67 },
              { type: 'settings', mode: 'A' },
            ],
            hint: '用副指令拨盘往“−”转，把光圈开到 f/5.6 附近；相机自动配快门，亮度基本不变。',
          },
        ],
      },
    },
    {
      type: 'prose',
      html: `
        <p>在模拟器里，初始是 A 挡、f/11，窗边的书清楚，远处的窗也还算清楚。转动副指令拨盘把光圈开大：数字越变越小，背景的窗越来越糊；任务面板的“背景虚化”条件会亮灯。往反方向收小光圈，前后又会变清楚。</p>
        <p>A 挡里你只管光圈，相机自动配快门，所以画面亮度变化不大——除非光圈到头、快门也配不上了。</p>
      `,
    },
    {
      type: 'keyidea',
      text: 'f 值越小，光圈越大：进光多、景深浅；收小光圈前后更清楚。你的镜头虚化配方是“120 端 + 靠近 + f/4”，光圈只是其中一项。',
    },
    {
      type: 'assignment',
      card: {
        goal: '同一主体拍两张：f/4 和 f/16，对比背景的虚化程度。',
        constraints: [
          '找一个离背景有距离的主体（窗台盆栽、桌上的杯子，背景在 2 米以外）',
          '用 A 挡，固定焦段（比如 50 mm），人不要动',
          '一张光圈 f/4，一张 f/16；ISO 用自动或固定都行，让两张亮度接近',
        ],
        shots: 2,
        spot: '家里窗边、阳台，或楼下长椅',
        minutes: 25,
        checklist: [
          '两张的焦段和位置一样，只有光圈不同',
          'f/4 那张背景明显更虚',
          'f/16 那张前后都更清楚',
          '能说出 f/4 到 f/16 差了几挡（答案：4 挡）',
        ],
      },
    },
    { type: 'quiz', ids: ['q-ap-1', 'q-ap-2', 'q-ap-3', 'q-ap-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-ap-1',
      prompt: 'f/4 和 f/16 相比，哪个光圈孔更大？',
      options: ['f/4', 'f/16', '一样大'],
      answer: 0,
      explain: 'f 值是焦距除以孔径，数字越小，孔径越大。f/4 比 f/16 开得大得多。',
    },
    {
      id: 'q-ap-2',
      prompt: '把光圈从 f/8 收到 f/11，进光量怎么变？',
      options: ['多一挡', '少一挡', '不变'],
      answer: 1,
      explain: '收小光圈挡光，f/8 到 f/11 是一挡，进光减半。',
    },
    {
      id: 'q-ap-3',
      prompt: '光圈从 f/8 开到 f/5.6，进光量变化多少？',
      options: ['多一挡', '少一挡', '多两挡'],
      answer: 0,
      explain: 'f/5.6 比 f/8 大一挡，进光翻倍。',
    },
    {
      id: 'q-ap-4',
      prompt: '用 24-120mm f/4 想尽量把背景拍虚，最有效的组合是？',
      options: ['24 mm 端、离主体很远、f/4', '120 mm 端、靠近主体、f/4', '24 mm 端、靠近主体、f/16'],
      answer: 1,
      explain: '虚化主要靠长焦端和靠近主体，光圈排第三。24 mm 端即使 f/4，背景也比较清楚。',
    },
  ],
  fieldGuide: [
    {
      topic: '光圈',
      rows: [
        ['记住', 'f 值越小 = 光圈越大 = 进光越多、景深越浅'],
        ['你的镜头', 'f/4 到 f/22，恒定 f/4'],
        ['背景虚化', '120 端 + 靠近 + f/4'],
        ['前后都清晰', 'f/8 – f/11'],
        ['街头常用', 'f/5.6 – f/8，容错高'],
      ],
    },
  ],
};
