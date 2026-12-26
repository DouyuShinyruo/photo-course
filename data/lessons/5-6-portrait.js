// 第 5.6 课：选修 · 人像。
export default {
  id: '5-6-portrait',
  stage: 5,
  order: 6,
  title: '选修：人像，从给家人朋友拍一张窗边照开始',
  status: 'ready',
  durationMin: 40,
  prereq: ['5-5-documentary'],
  sections: [
    {
      type: 'question',
      prompt: '在家给家人拍人像，最省事又好看的光是？',
      options: ['头顶的吸顶灯', '窗边的侧光', '手机闪光灯直打'],
      answer: 1,
      reveal:
        '窗光是一块很大的柔光板：让人站在窗边约 1 米，脸朝窗户转 45°，侧面受光、另一侧有柔和阴影，鼻子和脸的立体感就出来了。',
    },
    {
      type: 'prose',
      html: `
        <p>本课是选修：你当前的主线是街头、建筑、城市风光，不拍陌生人像。但给家人朋友拍一张像样的照片，是很好的练习——也可以用来测试自己是否对{{portfolio}}里的“人”感兴趣。建议先从熟悉的人开始。</p>
        <p><strong>类型约定：人像</strong></p>
        <ul>
          <li><strong>焦段与光圈</strong>：85–120mm 端，f/4–f/5.6；离被摄者 1.5–2.5 米，背景自然虚化，脸不会因广角变形。</li>
          <li><strong>对焦</strong>：用眼部侦测 AF（Eye AF），对焦在离镜头近的那只眼睛；光圈大时拍 3–5 张挑最清楚的。</li>
          <li><strong>光</strong>：窗边 45° 侧光最稳；阴天户外或屋檐下也可以；用白墙/白纸从暗侧补一点光，别让眼睛失去高光。</li>
          <li><strong>沟通</strong>：先聊天让对方放松，告诉他“看窗户边那个杯子”比“笑一下”自然；连拍抓表情，不要只拍一张。</li>
          <li><strong>同意与边界</strong>：拍家人朋友前先问一句“我可以把这张发出去吗？”；不拍对方不想公开的状态。</li>
        </ul>
        <p><strong>三位肖像大师，带着问题去看</strong></p>
        <ul>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Julia_Margaret_Cameron" target="_blank" rel="noopener">朱丽亚·玛格丽特·卡梅隆（Julia Margaret Cameron）</a>：看 1860 年代的自然光肖像——柔焦、近距离、长曝光下的神情；问自己：照片一定要“锐”吗？</li>
          <li><a href="https://www.richardavedon.com/" target="_blank" rel="noopener">理查德·阿维顿（Richard Avedon）</a>：看白背景前直视镜头的人——表情和状态；问自己：去掉环境之后，人的脸在说什么？</li>
          <li><a href="https://www.karsh.org/" target="_blank" rel="noopener">优素福·卡什（Yousuf Karsh）</a>：看戏剧性的侧光和手部姿态——性格肖像；问自己：我的光有没有帮被摄者“说话”？</li>
        </ul>
      `,
    },
    {
      type: 'table',
      caption: '读片清单',
      head: ['摄影师', '重点看什么', '去哪里看'],
      rows: [
        ['朱丽亚·玛格丽特·卡梅隆', '自然光、柔焦、近景神情', 'https://commons.wikimedia.org/wiki/Category:Julia_Margaret_Cameron'],
        ['理查德·阿维顿', '白背景、直视镜头、表情与状态', 'https://www.richardavedon.com/'],
        ['优素福·卡什', '戏剧性布光、手部与性格', 'https://www.karsh.org/'],
      ],
    },
    {
      type: 'keyidea',
      text: '人像起点：85–120mm、f/4–f/5.6、窗边 45° 侧光、Eye AF 对近眼、连拍抓表情，并征得对方同意。',
    },
    {
      type: 'assignment',
      card: {
        goal: '（选修）给一位家人或朋友拍 3 张窗边自然光人像，并让对方挑出最喜欢的一张。',
        constraints: [
          '只用窗边自然光，不用吸顶灯；被摄者离窗约 1 米，脸朝窗转 30–45°',
          '用 85–120mm 端、f/4–f/5.6，开眼部侦测 AF，连拍多张挑眼神最清楚的',
          '拍完和被摄者一起看，问对方最喜欢哪张、为什么',
          '发到任何地方之前，先征得被摄者同意',
        ],
        shots: 3,
        spot: '家里窗边',
        minutes: 40,
        checklist: [
          '3 张里眼睛都对焦清楚、有眼神光',
          '背景干净不杂乱，人从背景里分离出来',
          '能说出主光从哪边来',
          '被摄者看过并同意你保留/分享这几张',
        ],
      },
    },
    { type: 'quiz', ids: ['q-port-1', 'q-port-2', 'q-port-3', 'q-port-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-port-1',
      prompt: '用 24-120mm 拍半身人像，最合适的焦段和光圈起点是？',
      options: ['24mm f/4', '85–120mm f/4–f/5.6', '120mm f/22'],
      answer: 1,
      explain: '长焦端压缩背景、脸不变形，f/4–f/5.6 保证整张脸清楚又有适度背景虚化。',
    },
    {
      id: 'q-port-2',
      prompt: '窗边人像为什么让脸朝窗转 30–45°？',
      options: ['产生侧光，让脸有立体感，同时暗侧仍有柔和细节', '让背景全黑', '为了让快门更快'],
      answer: 0,
      explain: '正对窗是平光，脸会平；侧转 45° 后一侧受光、一侧形成柔和阴影，五官更立体。',
    },
    {
      id: 'q-port-3',
      prompt: '大光圈拍人像，最容易出错的地方是？',
      options: ['景深太浅，眼睛没对上焦', '颜色变黑白', '照片没有 EXIF'],
      answer: 0,
      explain: 'f/1.8 之类大光圈景深只有几厘米，眼睛稍微偏一点就虚；用 Eye AF 并多拍几张挑清楚的。',
    },
    {
      id: 'q-port-4',
      prompt: '想把给朋友拍的照片发到社交平台，应该？',
      options: ['先问对方可不可以发', '直接发，不用问', '打上水印再发'],
      answer: 0,
      explain: '肖像涉及被摄者意愿和隐私，发布前先征得同意是最基本的礼貌和边界。',
    },
  ],
  fieldGuide: [
    {
      topic: '人像（选修）',
      rows: [
        ['器材设置', '85–120mm · f/4–f/5.6 · Eye AF 对近眼 · 连拍'],
        ['光', '窗边 45° 侧光；暗侧用白墙/白纸补光；保留眼神光'],
        ['背景', '干净简单，离被摄者远一点自然虚化'],
        ['沟通', '聊天气氛放松，给动作指令（“看杯子”）代替“笑一下”'],
        ['同意', '拍前/发前问一句；尊重对方不想公开的照片'],
      ],
    },
  ],
};
