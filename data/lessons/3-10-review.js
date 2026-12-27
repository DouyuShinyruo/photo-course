// 第 3.10 课：阶段收尾（回看 + 摄影史）。
// 【重做，施工中】这是占位的壳：由任务 R2x 按 docs/STAGES-2-6.md 7.2 节的规格卡整篇重写，按 6.5 节的统一结构。
export default {
  id: '3-10-review',
  stage: 3,
  order: 10,
  title: '阶段 3 收尾：回看这一阶段的作业（施工中）',
  status: 'draft',
  durationMin: 35,
  prereq: ['3-9-flash-filters'],
  questions: [
    {
      id: 'q-3-10-review-1',
      prompt: '（施工中的占位题）重评之前的作业时，先看什么？',
      options: ['照片里的主体清不清楚', '光圈是不是开到了最大', 'ISO 是不是调到了最低'],
      answer: 0,
      explain: '施工中的占位题，重写时替换成跨课的综合题。',
    },
    {
      id: 'q-3-10-review-2',
      prompt: '（施工中的占位题）发现大部分作业都不满意，最该做的是什么？',
      options: ['换一支更好的镜头', '把相机送回去检修', '回到流程，按步骤重拍一次'],
      answer: 2,
      explain: '施工中的占位题，重写时替换成跨课的综合题。',
    },
  ],
  sections: [
    {
      type: 'question',
      prompt: '（施工中的占位题）',
      options: ['甲', '乙', '丙'],
      answer: 1,
      reveal: '施工中的占位题，重写时替换。',
    },
    { type: 'prose', html: '<p>这一课正在重写。</p>' },
    { type: 'quiz', ids: ['q-3-10-review-1', 'q-3-10-review-2'], review: 6 },
  ],
};
