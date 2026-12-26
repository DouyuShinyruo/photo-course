// 第 5.2 课：类型实战 · 建筑与室内。
export default {
  id: '5-2-architecture',
  stage: 5,
  order: 2,
  title: '建筑与室内：把垂直线拍直，把空间拍清楚',
  status: 'ready',
  durationMin: 45,
  prereq: ['5-1-street'],
  sections: [
    {
      type: 'question',
      prompt: '站在楼下仰拍一栋高楼，大楼为什么会“倒”？',
      options: ['相机向上倾斜，透视让竖线往顶部汇聚', '镜头坏了', '楼本来就是斜的'],
      answer: 0,
      reveal:
        '相机向上抬时，传感器不再垂直于墙面，垂直线在画面里会往高处汇聚。让相机保持水平，或后期用几何校正，是建筑摄影的第一课。',
    },
    {
      type: 'prose',
      html: `
        <p><strong>类型约定：建筑与室内</strong></p>
        <ul>
          <li><strong>拍什么</strong>：建筑的外形、立面节奏、结构线条、光影，以及室内空间与人使用它的方式。</li>
          <li><strong>第一原则：垂直线要直</strong>。把相机放平（不向上仰），让建筑竖线和画面边缘平行；想拍全高楼就退远、用 24–35mm 或后期轻微裁切。仰拍会有汇聚，除非你是有意表现“高耸”。</li>
          <li><strong>等光</strong>：侧光、斜阳能显出立面的凹凸；阴天适合拍细节和结构；蓝调时刻室内外亮度接近，窗户不会一片死白。</li>
          <li><strong>没有三脚架怎么办</strong>：把相机贴在墙、柱子、栏杆上，或放在包/书上；开延时 2 秒自拍，用 f/8 和 Auto ISO 拍室内。</li>
          <li><strong>礼貌</strong>：商场、展览、私人建筑内部先看能否拍照；三脚架和闪光灯常被限制。</li>
        </ul>
        <p><strong>三位建筑大师，带着问题去看</strong></p>
        <ul>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Berenice_Abbott" target="_blank" rel="noopener">贝伦尼斯·阿博特（Berenice Abbott）</a>：看她的《Changing New York》——正面、平视、系统记录一座城市的建筑；问自己：我最想把上海的哪一类建筑拍成一本“档案”？</li>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Julius_Shulman" target="_blank" rel="noopener">朱利叶斯·舒尔曼（Julius Shulman）</a>：看现代主义住宅里的空间与人的关系；问自己：我拍室内时，会不会放一个小小的人或物件做尺度参照？</li>
          <li><a href="https://www.iwanbaan.com/" target="_blank" rel="noopener">伊万·巴安（Iwan Baan）</a>：看当代建筑与真实生活混在一起的样子；问自己：我的建筑照里有没有“使用它的人”？</li>
        </ul>
      `,
    },
    {
      type: 'table',
      caption: '读片清单',
      head: ['摄影师', '重点看什么', '去哪里看'],
      rows: [
        ['贝伦尼斯·阿博特', '正面平视、城市建筑档案、系统感', 'https://commons.wikimedia.org/wiki/Category:Berenice_Abbott'],
        ['朱利叶斯·舒尔曼', '现代主义住宅、室内尺度、傍晚灯光', 'https://commons.wikimedia.org/wiki/Category:Julius_Shulman'],
        ['伊万·巴安', '当代建筑与人的日常使用', 'https://www.iwanbaan.com/'],
      ],
    },
    {
      type: 'keyidea',
      text: '建筑摄影先保证垂直线直、相机水平；再找光、找线条、找尺度参照。室内贴墙稳机 + f/8 + Auto ISO，不一定要三脚架。',
    },
    {
      type: 'assignment',
      card: {
        goal: '拍一组 5 张建筑照片：2 张外观 + 3 张室内或空间细节，垂直线要尽量直。',
        constraints: [
          '外观选一栋你喜欢的建筑，站远一点用 24–35mm 平拍，检查竖线和画面边缘平行',
          '室内或细节拍 3 张：门把、楼梯、窗格、墙面光影都可以，至少一张有人作为尺度',
          '相机贴稳在墙/栏杆/桌上，或用 2 秒自拍 + f/8 + Auto ISO 拍室内',
          '不要使用禁止拍照的场所，不带三脚架进入限制区域',
        ],
        shots: 5,
        spot: '外滩万国建筑、武康大楼、上海展览中心、苏州河沿岸或你住处附近的建筑',
        minutes: 50,
        checklist: [
          '至少 4 张的竖线基本是直的，没有明显“楼往一边倒”',
          '有一张利用了侧光或斜阳',
          '室内至少一张曝光合理：窗外没有大片死白、室内也不死黑',
          '能说出这组 5 张为什么放在一起',
        ],
      },
    },
    { type: 'quiz', ids: ['q-arch-1', 'q-arch-2', 'q-arch-3', 'q-arch-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-arch-1',
      prompt: '建筑外观拍歪了、竖线往上收，最主要的原因是？',
      options: ['相机向上倾斜造成透视汇聚', 'ISO 太高', '白平衡错了'],
      answer: 0,
      explain: '仰拍时传感器不垂直墙面，平行竖线会在画面里向顶部汇聚；保持相机水平就能改善。',
    },
    {
      id: 'q-arch-2',
      prompt: '没有三脚架时，室内建筑摄影可以用什么稳住相机？',
      options: ['把相机贴墙/栏杆，或放在书堆和包上 + 2 秒延时', '把快门降到 1/15 手持', '把 ISO 固定 100 然后硬拍'],
      answer: 0,
      explain: '利用墙、栏杆、桌面或背包支撑，加上 2 秒自拍避免按快门抖动；再配合 f/8 与 Auto ISO。',
    },
    {
      id: 'q-arch-3',
      prompt: '下午的侧光对建筑立面最主要的好处是？',
      options: ['让墙面颜色更蓝', '显出立面的凹凸和纹理', '让垂直线变直'],
      answer: 1,
      explain: '侧光在凹凸处产生明暗阴影，立面的柱、窗、材质层次更清楚；顺光会让立面显得平。',
    },
    {
      id: 'q-arch-4',
      prompt: '想表现一栋建筑的“高耸”，下面哪种做法更有意为之？',
      options: ['把相机放平拍中段，避开楼顶', '用 24mm 从楼脚仰拍，让线条强烈汇聚', '把曝光压到全黑'],
      answer: 1,
      explain: '仰拍汇聚可以是缺点，也可以成为表现高耸、压迫感的手段——关键是知道自己为什么这么做。',
    },
  ],
  fieldGuide: [
    {
      topic: '建筑与室内',
      rows: [
        ['第一原则', '相机水平，竖线和画面边缘平行；想拍全就退远或用 24–35mm'],
        ['光', '侧光/斜阳显质感；阴天拍细节；蓝调时刻窗内外亮度接近'],
        ['稳机', '贴墙/栏杆/桌面 + 2 秒自拍 + f/8 + Auto ISO'],
        ['尺度', '放一个人、椅子或门做大小参照'],
        ['礼貌', '室内先确认能否拍；三脚架/闪光灯常受限'],
      ],
    },
  ],
};
