// 第 1.1 课：曝光是什么。贯穿比喻：像素是水桶。
export default {
  id: '1-1-exposure',
  stage: 1,
  order: 1,
  title: '曝光是什么：像素是水桶',
  status: 'ready',
  durationMin: 30,
  prereq: ['0-4-files'],
  sections: [
    {
      type: 'question',
      prompt: '照片拍出来太暗，最直接的原因是什么？',
      options: ['进到像素里的光太少，或者显示时放大得不够', '镜头脏了', '对焦没对上'],
      answer: 0,
      reveal:
        '曝光由三件事决定：光圈（水龙头开多大）、快门（放水多久）、ISO（把水面放大多少）。这一课用一个比喻把它们串起来。',
    },
    {
      type: 'prose',
      html: `
        <p>把照片里的每个像素想成一只小水桶。按一次快门，就是给所有水桶接一次水。</p>
        <ul>
          <li><strong>光圈</strong>是水龙头开多大：开得越大，水流越粗（{{aperture}}）。</li>
          <li><strong>快门速度</strong>是放水的时间：放得越久，接的水越多（{{shutter}}）。</li>
          <li><strong>进光量</strong>就是桶里实际接到了多少水（{{light}}），由光圈和快门共同决定。</li>
          <li><strong>亮度</strong>是照片看起来有多亮（{{brightness}}）。水不够时，用 {{iso}} 把水位“放大”显示出来。</li>
        </ul>
        <p>所有计量都用一个单位：{{stop}}。加一挡就是光翻倍，减一挡就是光减半。记住这一句，后面的课都好办。</p>
      `,
    },
    {
      type: 'widget',
      id: 'bucket',
      widget: 'bucket-demo',
      config: { initial: { apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100 } },
    },
    {
      type: 'prose',
      html: `
        <p>在演示里动手试三件事：</p>
        <ul>
          <li>只把 ISO 从 100 调到 200：进光量没变，亮度 +1 挡，噪点开始变大。</li>
          <li>把光圈从 f/5.6 开大一格到 f/5：进光量多 1/3 挡，画面变亮一点。</li>
          <li>把快门放慢三格到 1/30：进光量多一挡，画面再亮一挡。</li>
        </ul>
        <p>水漫过桶沿（亮度超过 +2.5 挡）是<strong>溢出</strong>，照片白成一片；水面低于桶底是<strong>见底</strong>，黑成一片。水越少，水面晃得越厉害——那就是{{noise}}噪点。</p>
      `,
    },
    {
      type: 'keyidea',
      text: '光圈和快门决定接到多少水（进光量），ISO 决定把水显示多高。水少时靠 ISO 抬亮，噪点会更明显。',
    },
    { type: 'quiz', ids: ['q-exp-1', 'q-exp-2', 'q-exp-3', 'q-exp-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-exp-1',
      prompt: '提高 ISO 一挡，进光量和亮度会怎么变？',
      options: ['进光量 +1 挡，亮度 +1 挡', '进光量不变，亮度 +1 挡', '进光量 −1 挡，亮度不变'],
      answer: 1,
      explain: 'ISO 只负责把水“放大”，不负责往桶里加水。所以进光量不变，亮度变亮一挡，噪点也更明显。',
    },
    {
      id: 'q-exp-2',
      prompt: '光圈从 f/5.6 开到 f/4，进光量大约变化多少？',
      options: ['多一挡（光翻倍）', '少一挡（光减半）', '不变'],
      answer: 0,
      explain: 'f/5.6 到 f/4 正好是一挡，光翻倍。数字越小，光圈开得越大。',
    },
    {
      id: 'q-exp-3',
      prompt: '快门从 1/60 改到 1/30，进光量怎么变？',
      options: ['多一挡', '少一挡', '不变'],
      answer: 0,
      explain: '1/30 秒是 1/60 秒的两倍长，曝光时间翻倍，所以多进一挡光。',
    },
    {
      id: 'q-exp-4',
      prompt: '同一张照片，暗部噪点很明显。最根本的原因是什么？',
      options: ['进到像素里的光太少', '镜头口径太大', '像素数量太多'],
      answer: 0,
      explain: '噪点来自进光少：光子越少，起伏比例越大。ISO 只是把它放大，让噪点更显眼。',
    },
  ],
  fieldGuide: [
    {
      topic: '曝光基础',
      rows: [
        ['一挡', '光翻倍或减半；所有刻度按 1/3 挡一步'],
        ['进光量', '由光圈和快门共同决定（桶里接到多少水）'],
        ['亮度', '进光量 + ISO 放大（水面显示多高）'],
        ['ISO', '只放大亮度，不增加进光；越高噪点越明显'],
      ],
    },
  ],
};
