// 第 6.3 课：项目 · 编辑与排序。
export default {
  id: '6-3-edit-sequence',
  stage: 6,
  order: 3,
  title: '编辑与排序：8–12 张的顺序就是故事',
  status: 'ready',
  durationMin: 35,
  prereq: ['6-2-contact-sheet'],
  sections: [
    {
      type: 'question',
      prompt: '一组照片的“排序”为什么重要？',
      options: ['排序决定观者先看到什么、怎么理解整组', '只是为了导出方便', '排序不影响观感'],
      answer: 0,
      reveal:
        '同样的 10 张照片，换一个顺序，就是另一个故事。第一张定调，最后一张收束，中间需要有呼吸和变化。',
    },
    {
      type: 'prose',
      html: `
        <p><strong>编辑（edit）是在选片之后做减法</strong></p>
        <ul>
          <li><strong>先定“一定要有”的 3 张</strong>：最强的主图、交代环境的开头、收束的结尾。</li>
          <li><strong>再补中间</strong>：人物、细节、空景、变化；每加一张都问“它带来了什么新信息？”</li>
          <li><strong>删掉重复的</strong>：两张很像的只留更强的那张；宁可 8 张都强，不要 12 张里有 4 张凑数。</li>
          <li><strong>统一影调</strong>：整组在白平衡、对比、饱和度上保持一致；一组里不要一张冷调一张暖调一张黑白（除非是有意的结构）。</li>
        </ul>
        <p><strong>排序的常用结构</strong></p>
        <ul>
          <li><strong>开场</strong>：交代地点/氛围的远景或空景。</li>
          <li><strong>发展</strong>：人物、动作、细节；远景和近景交替，亮和暗交替，形成节奏。</li>
          <li><strong>高潮</strong>：最有力量或最核心的一张，放在中后段。</li>
          <li><strong>结尾</strong>：收束情绪——空街、背影、远去的车、平静的水面。</li>
        </ul>
        <p>下面的排序器是演示，6 张照片被打乱了。没有唯一正确答案，点“←/→”调到你满意，再点每一张想想：它为什么该在这个位置？</p>
      `,
    },
    {
      type: 'widget',
      id: 'sequence-demo',
      widget: 'sequence-sorter',
      config: {
        prompt: '把打乱的 6 张排成有开场、发展、结尾的小系列（没有唯一答案）',
        items: [
          { id: 'dawn', src: 'figures/time-dawn.jpg', alt: '清晨站台' },
          { id: 'noon', src: 'scenes/street-noon.jpg', alt: '正午街头' },
          { id: 'backlit', src: 'scenes/backlit-subject.jpg', alt: '逆光主体' },
          { id: 'bw', src: 'figures/bw-street-musician.jpg', alt: '街头乐手' },
          { id: 'blue', src: 'figures/time-blue.jpg', alt: '蓝调城堡' },
          { id: 'night', src: 'scenes/night-street.jpg', alt: '夜景街头' },
        ],
        initialOrder: ['blue', 'bw', 'night', 'dawn', 'backlit', 'noon'],
      },
    },
    {
      type: 'keyidea',
      text: '编辑先做减法：留强图、删重复；排序有开场、发展、高潮、结尾，远景近景与明暗交替形成节奏，整组影调统一。',
    },
    {
      type: 'assignment',
      card: {
        goal: '从 15–20 张候选里选出 8–12 张，完成第一版排序并导出小图检查。',
        constraints: [
          '按“开场—发展—高潮—结尾”排出一版顺序，至少改过两版',
          '每两张相邻的照片问一次：重复了吗？变化够吗？',
          '整组统一影调和白平衡，导出 8–12 张长边 1080 的小图，按顺序放进一个文件夹',
          '请一个人看一遍，问：你觉得这是关于什么的？哪张最喜欢？',
        ],
        shots: 10,
        spot: '家里电脑前',
        minutes: 50,
        checklist: [
          '最终留下 8–12 张，删掉了重复和凑数',
          '第一张能交代地点/氛围，最后一张有收束感',
          '相邻照片之间有远近、明暗或内容的变化',
          '整组影调统一，别人能说出这是“一组”',
          '至少改过两版顺序，能说出为什么最后这样排',
        ],
      },
    },
    { type: 'quiz', ids: ['q-edit-1', 'q-edit-2', 'q-edit-3', 'q-edit-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-edit-1',
      prompt: '一组 8–12 张的组照，第一张通常用来？',
      options: ['交代地点或氛围，定下基调', '放最模糊的一张', '放技术参数表'],
      answer: 0,
      explain: '开场照片负责把观者带进场景、定下情绪；它不一定要最强，但要有代入感。',
    },
    {
      id: 'q-edit-2',
      prompt: '两张几乎一样的照片在同一组里，应该？',
      options: ['只留更强的那张', '两张都留，凑数量', '把两张拼成一张'],
      answer: 0,
      explain: '组照里重复的画面会分散注意力，只留更好的一张，让每一张都有存在理由。',
    },
    {
      id: 'q-edit-3',
      prompt: '组照排序里“节奏”主要靠什么形成？',
      options: ['远近、明暗、动静的交替变化', '全部用同一焦距同一光线', '按照片文件大小排'],
      answer: 0,
      explain: '远景接近景、亮接暗、静接动，观者的注意力被自然带着走，这就是组照的节奏。',
    },
    {
      id: 'q-edit-4',
      prompt: '一组彩色街头照片里，有一张影调偏暖、其余偏冷，最好？',
      options: ['把它调成和整组一致，或为了节奏换掉/调整它', '不用管，越不一样越好', '把整组都删掉'],
      answer: 0,
      explain: '组照的影调统一让 8–12 张看起来是一个整体；个别照片的色温/对比要服从整组。',
    },
  ],
  fieldGuide: [
    {
      topic: '编辑与排序',
      rows: [
        ['编辑', '先留强图、删重复；8 张都强好过 12 张凑数'],
        ['开场', '远景/空景交代地点与氛围'],
        ['发展', '人物/动作/细节；远近、明暗交替'],
        ['高潮', '最有力或最核心的一张放中后段'],
        ['结尾', '空街、背影、远去的车、平静水面'],
        ['统一', '整组白平衡、对比、饱和度一致'],
      ],
    },
  ],
};
