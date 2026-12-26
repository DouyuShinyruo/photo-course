// 第 1.4 课：ISO（亮度 + 噪点）。
export default {
  id: '1-4-iso',
  stage: 1,
  order: 4,
  title: 'ISO：把水放大，噪点也跟着放大',
  status: 'ready',
  durationMin: 35,
  prereq: ['1-3-shutter'],
  sections: [
    {
      type: 'question',
      prompt: '把 ISO 从 100 调到 6400，进光量和噪点会怎样？',
      options: ['进光变多，噪点不变', '进光不变，噪点变多', '进光变少，噪点变少'],
      answer: 1,
      reveal:
        'ISO 不是水龙头，它只是把已有的水“放大”显示：进光量不变，亮度变亮，噪点也跟着被放大。',
    },
    {
      type: 'prose',
      html: `
        <p>还记得水桶吗？光圈和快门决定桶里接到多少水（{{light}}），{{iso}}决定把水位显示多高。水只有那么多，放大倍率越高，水面的晃动（{{noise}}）也越显眼。</p>
        <p>ISO 每升一挡，亮度就亮一挡（信号放大两倍），但进光量一点都不多。所以：</p>
        <ul>
          <li><strong>噪点来自进光少。</strong>ISO 越高，暗部越容易看到颗粒。</li>
          <li><strong>同样的亮度下，高 ISO 噪点更多</strong>，因为为了维持亮度，进光量其实更少。</li>
          <li>Z5II 的 ISO 范围是 100–64000；第 0.3 课已经把自动 ISO 上限先设成 6400。</li>
        </ul>
        <p>夜景的顺序是：先想办法进光——光圈开到 f/4、快门放慢到能稳住、找栏杆靠住；还不够亮再升 ISO。宁可要一张亮度合适的高 ISO，也不要把欠曝的照片后期硬拉亮，那样噪点会被放大两遍。</p>
      `,
    },
    {
      type: 'widget',
      id: 'iso-lab',
      widget: 'camera-lab',
      config: {
        sceneId: 'night-street',
        initial: { mode: 'A', apertureLabel: 'f/4', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
        missions: [
          {
            id: 'night-usable',
            title: '夜景可用：快门够快，噪点别太重',
            conditions: [
              { type: 'settings', mode: 'A', shutterMax: 0.0625, isoMin: 3200, isoMax: 6400 },
              { type: 'noise', maxSigma: 0.25 },
            ],
            hint: '按住 ISO 键转主指令拨盘，把 ISO 升到 3200–6400，看看快门和噪点怎么变。',
          },
        ],
      },
    },
    {
      type: 'prose',
      html: `
        <p>模拟器停在 A 挡、f/4、ISO 100：夜景很暗，相机给出的快门慢到 3.2 秒，手持根本拿不住。按住 ISO 键一格格转主指令拨盘把 ISO 升上去，快门会一挡挡变快，画面亮度几乎不变——因为 A 挡里相机用快门配平，ISO 换来的只是更快的快门和更明显的噪点。</p>
        <p>任务要求快门不慢于 1/15 秒、ISO 在 3200–6400 之间、噪点也别太重。你会发现在这张夜景里，ISO 3200 时快门还慢半拍，ISO 5000–6400 刚刚好，再高噪点就过了。这就是“够用就好”的平衡点。</p>
      `,
    },
    {
      type: 'keyidea',
      text: 'ISO 只放大亮度，不增加进光；噪点来自进光少，被 ISO 放大。夜景先争取进光，再升 ISO，尽量不欠曝。',
    },
    {
      type: 'assignment',
      card: {
        goal: '同一夜景拍三张：ISO 100、1600、6400，比较噪点和快门。',
        constraints: [
          '用 A 挡固定光圈（比如 f/4），让相机自动配快门；三张只改 ISO',
          'ISO 100 那张快门会很慢，把相机靠在窗台、栏杆或包上，别用手硬端',
          '选有灯的路口或窗外夜景，三张构图尽量一样',
        ],
        shots: 3,
        spot: '家里窗边对着夜晚的窗外，或楼下有路灯、店灯的路口',
        minutes: 30,
        checklist: [
          '三张亮度看起来接近',
          'ISO 6400 那张暗部颗粒最明显',
          'ISO 1600 那张快门比 ISO 100 快了多少挡，能说出来（答案：4 挡）',
          '知道下次夜景可以先动什么、再动 ISO',
        ],
      },
    },
    { type: 'quiz', ids: ['q-iso-1', 'q-iso-2', 'q-iso-3', 'q-iso-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-iso-1',
      prompt: 'ISO 从 100 升到 200，进光量和亮度怎么变？',
      options: ['进光 +1 挡，亮度 +1 挡', '进光不变，亮度 +1 挡', '进光 +1 挡，亮度不变'],
      answer: 1,
      explain: 'ISO 只放大信号，不往桶里加水。进光量不变，亮度亮一挡，噪点更明显。',
    },
    {
      id: 'q-iso-2',
      prompt: '噪点最根本的来源是什么？',
      options: ['进到像素里的光太少', 'ISO 刻度太多', '镜头太重'],
      answer: 0,
      explain: '光越少，光子起伏的比例越大。ISO 只是把这份起伏一起放大。',
    },
    {
      id: 'q-iso-3',
      prompt: '拍夜景时，下面哪个顺序更合理？',
      options: ['先把 ISO 拉到 64000，再管别的', '先开大光圈、放慢快门或找支撑争取进光，不够再升 ISO', '把照片拍得很暗，回家再拉亮'],
      answer: 1,
      explain: '进光量是根本。先争取进光，再升 ISO；欠曝后硬拉会把噪点放大得更厉害。',
    },
    {
      id: 'q-iso-4',
      prompt: '为什么说“欠曝后后期拉亮”会让噪点更难看？',
      options: ['因为提亮会同时放大原本很弱的噪点', '因为提亮会让照片变清晰', '因为 Lightroom 不支持欠曝照片'],
      answer: 0,
      explain: '欠曝时进光少，噪点在原始数据里已经占了更大比例；后期再拉亮等于把它再放大一次。',
    },
  ],
  fieldGuide: [
    {
      topic: 'ISO',
      rows: [
        ['记住', 'ISO 只放大亮度，不增加进光；越高噪点越明显'],
        ['起步', '晴天户外 ISO 100'],
        ['上限', '先用 6400（菜单里可改）'],
        ['夜景顺序', '先开大光圈 / 放慢快门 / 找支撑，不够再升 ISO'],
        ['一句话', '宁可亮度合适的高 ISO，也别欠曝后硬拉'],
      ],
    },
  ],
};
