// 第 5.4 课：类型实战 · 近摄与静物。
export default {
  id: '5-4-closeup-still-life',
  stage: 5,
  order: 4,
  title: '近摄与静物：在窗边把一件小东西拍好',
  status: 'ready',
  durationMin: 40,
  prereq: ['5-3-cityscape-night'],
  sections: [
    {
      type: 'question',
      prompt: '用 24-120mm 镜头拍桌上的小物件，想让它尽量大、背景尽量虚，应该？',
      options: ['拧到 120mm 端，靠近到最近对焦距离', '拧到 24mm 端贴近拍', '站远再用数码变焦'],
      answer: 0,
      reveal:
        'NIKKOR Z 24-120mm f/4 S 在 120mm 端最大放大倍率约 0.39 倍，最近对焦距离全焦段约 0.35 米——长端靠近拍，小东西才够大、背景才够虚。',
    },
    {
      type: 'prose',
      html: `
        <p><strong>类型约定：近摄与静物</strong></p>
        <ul>
          <li><strong>拍什么</strong>：花、叶子、食物、杯子、旧物、材质细节——在安静的环境里，把一件普通东西拍成主角。</li>
          <li><strong>镜头用法</strong>：变焦到 85–120mm，离主体 0.35–0.6 米；光圈 f/8–f/11 保证前后都清楚（{{texture}}要清晰），只在对焦堆叠不成立时用 f/4–f/5.6 拍浅景深特写。</li>
          <li><strong>光</strong>：窗边侧光（45°）最能显出形状和纹理；阴天柔光适合花和织物；用白纸/白泡沫板从另一侧补光，黑卡纸压暗背景。</li>
          <li><strong>背景</strong>：一块纯色纸、木板、墙面或窗外远处虚化；清掉桌面的杂物，画面只留主体和陪体。</li>
          <li><strong>稳</strong>：把相机放桌上/书堆上，开 2 秒延时，或把手机夹在书堆上打光；对焦点放在主体最重要的那一处（比如花蕊、叶脉）。</li>
        </ul>
        <p><strong>三位大师，带着问题去看</strong></p>
        <ul>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Karl_Blossfeldt" target="_blank" rel="noopener">卡尔·布洛斯菲尔德（Karl Blossfeldt）</a>：看《自然的艺术形式》里植物像建筑一样的结构；问自己：一片叶子能不能拍出雕塑感？</li>
          <li><a href="https://www.edward-weston.com/" target="_blank" rel="noopener">爱德华·韦斯顿（Edward Weston）</a>：看他拍的青椒和贝壳——极致的影调和形状；问自己：我有没有把一件东西各个角度都看一遍？</li>
          <li><a href="https://www.irvingpenn.org/" target="_blank" rel="noopener">欧文·佩恩（Irving Penn）</a>：看他在简洁背景前的静物与肖像——克制、干净、质感；问自己：背景少一点，主体会更强吗？</li>
        </ul>
      `,
    },
    {
      type: 'table',
      caption: '读片清单',
      head: ['摄影师', '重点看什么', '去哪里看'],
      rows: [
        ['卡尔·布洛斯菲尔德', '植物近摄的结构感、对称与纹理', 'https://commons.wikimedia.org/wiki/Category:Karl_Blossfeldt'],
        ['爱德华·韦斯顿', '青椒/贝壳的影调、形状和纯黑背景', 'https://www.edward-weston.com/'],
        ['欧文·佩恩', '简洁背景、克制构图、材质', 'https://www.irvingpenn.org/'],
      ],
    },
    {
      type: 'keyidea',
      text: '静物靠控制：控制背景、控制光、控制一个焦点。120mm 端 + 靠近 + 窗边侧光 + 白卡补光，f/8 起步。',
    },
    {
      type: 'assignment',
      card: {
        goal: '在家里窗边拍 3 组静物（每组 2–3 张），只用窗光和家里能找到的纸/布做背景。',
        constraints: [
          '选 3 样不同的东西：一个有纹理的（叶子/木头）、一个有反光的（杯子/玻璃）、一个日常食物',
          '全部用窗边自然光，不用台灯直打；至少用一次白纸补光',
          '85–120mm 端，f/8 起步，最近对焦 0.35 米；相机放稳 + 2 秒延时',
          '每组导出 1 张成片，共 3 张，放在一起比较',
        ],
        shots: 3,
        spot: '家里窗边的桌子',
        minutes: 40,
        checklist: [
          '3 张背景都干净，没有杂物抢眼',
          '主体对焦清楚，纹理看得见',
          '能说出每一张的主光方向',
          '有一张比另外两张更喜欢，能说出原因',
        ],
      },
    },
    { type: 'quiz', ids: ['q-still-1', 'q-still-2', 'q-still-3', 'q-still-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-still-1',
      prompt: '用 24-120mm 拍小物件想最大放大，应该？',
      options: ['用 120mm 端并靠近到 0.35 米左右', '用 24mm 端站在远处', '用 24mm 端贴到 0.05 米'],
      answer: 0,
      explain: '24-120mm 在 120mm 端放大倍率最高（约 0.39×），最近对焦距离约 0.35 米；24mm 端贴近也拍不了那么近。',
    },
    {
      id: 'q-still-2',
      prompt: '静物想保证主体前后都清楚，光圈一般用？',
      options: ['f/1.4', 'f/8–f/11', 'f/22 永远最好'],
      answer: 1,
      explain: '近摄景深很浅，f/8–f/11 能让主体前后都清楚；f/22 衍射会让画面发虚，不是越小小越好。',
    },
    {
      id: 'q-still-3',
      prompt: '窗边拍玻璃杯，怎么避免难看的大反光？',
      options: ['换个角度或移动杯子，让反光成为细边或暗背景', '用闪光灯直打', '把曝光拉到最亮'],
      answer: 0,
      explain: '玻璃的反光角度很敏感，稍微移动相机/杯子或用黑卡纸挡光，就能把反光变成勾边或压掉。',
    },
    {
      id: 'q-still-4',
      prompt: '用白纸或白泡沫板放在主体暗侧，作用通常是？',
      options: ['补光，让暗部有细节', '让背景更黑', '让快门更快'],
      answer: 0,
      explain: '白卡纸把窗光反射到主体的阴影侧，降低光比、保留暗部细节；黑卡纸则用来压暗。',
    },
  ],
  fieldGuide: [
    {
      topic: '近摄与静物',
      rows: [
        ['镜头', '85–120mm 端 · 最近对焦约 0.35 m · 120mm 放大倍率约 0.39×'],
        ['光圈', 'f/8–f/11 保证清楚；浅景深特写才用大光圈'],
        ['光', '窗边 45° 侧光；白卡补暗侧，黑卡压背景'],
        ['稳', '相机放桌上/书堆 · 2 秒延时 · 对焦在关键点'],
        ['背景', '纯色纸/木板/远处虚化，清掉杂物'],
      ],
    },
  ],
};
