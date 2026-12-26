// 第 4.1 课：从 RAW 到成片。
export default {
  id: '4-1-raw-workflow',
  stage: 4,
  order: 1,
  title: '从 RAW 到成片：Lightroom Classic 的五个动作',
  status: 'ready',
  durationMin: 35,
  prereq: ['3-9-flash-filters'],
  sections: [
    {
      type: 'question',
      prompt: '照片已经拍成 RAW+JPEG 了，为什么还要在电脑上“修”？',
      options: ['后期能找回曝光、白平衡和影调的余量，把当时的判断做得更完整', '因为 RAW 不能直接看', '因为修过的照片一定更假'],
      answer: 0,
      reveal:
        '相机里定的是“拍下来”，后期做的是“把它变成你想让人看到的样子”。主计划里说过：后期是必修，不是作弊。',
    },
    {
      type: 'prose',
      html: `
        <p>{{raw}}像一卷没冲洗的底片，记录了最多的原始数据；{{jpeg}}像相机替你冲好、裁好的照片，方便但改不动多少。Lightroom Classic 的流程可以压成五个动作：</p>
        <ol>
          <li><strong>{{catalog}}与{{import}}</strong>：先建好项目文件夹，把卡里的照片复制进来，再导入 Lightroom（不要移动原片）。</li>
          <li><strong>筛选与评级</strong>：用旗标和 1–5 星留下候选，删掉明显失焦、重复的。</li>
          <li><strong>修改照片</strong>：先调曝光和白平衡，再调对比、高光/阴影、颜色；最后按需要局部调整和锐化。</li>
          <li><strong>导出</strong>：按用途选尺寸、色彩空间、压缩和锐化，生成成片。</li>
          <li><strong>备份</strong>：原片、目录、导出成片各自都有备份。</li>
        </ol>
        <p>Lightroom 的修改是非破坏性的：原片永远不改，所有调整都记在目录里，随时能改回去。</p>
      `,
    },
    {
      type: 'widget',
      id: 'raw-workflow',
      widget: 'workflow-steps',
      config: {
        steps: [
          { id: 'import', title: '导入', text: '把存储卡的照片复制进项目文件夹，再导入 Lightroom；原片保持不动。' },
          { id: 'cull', title: '筛选', text: '用旗标和星级留下候选，删掉明显失焦和重复的照片。' },
          { id: 'edit', title: '修改照片', text: '先曝光、白平衡，再对比、高光/阴影、颜色，最后局部和锐化。' },
          { id: 'export', title: '导出', text: '按用途选尺寸、色彩空间（屏幕用 sRGB）、压缩和输出锐化。' },
          { id: 'backup', title: '备份', text: '原片、Lightroom 目录、导出成片各自都有备份，才算结束。' },
        ],
        initial: 0,
      },
    },
    {
      type: 'prose',
      html: `
        <p>点一遍“导入 → 筛选 → 修改照片 → 导出 → 备份”：每一步只解决一个问题，不要一上来就拉滑块。先看直方图和主体，再决定要动什么。</p>
      `,
    },
    {
      type: 'keyidea',
      text: 'RAW 是底片，Lightroom 是非破坏编辑：先整理再修图，最后按用途导出，原片永远不动。',
    },
    {
      type: 'assignment',
      card: {
        goal: '把一组 RAW+JPEG 导入 Lightroom Classic，挑一张 RAW 完成第一次修改并导出。',
        constraints: [
          '用前面作业拍的或新拍的 RAW+JPEG 各 1 张，导入第 0.4 课建好的项目文件夹',
          '在 Lightroom 里对比同一张的 JPEG 和 RAW，调曝光、白平衡、对比和高光/阴影',
          '导出为 sRGB JPEG，长边 2048 左右，放到 exports/ 文件夹',
        ],
        shots: 2,
        spot: '家里电脑前',
        minutes: 40,
        checklist: [
          'Lightroom 目录里有这组照片，原片没有被移动',
          '能说出 RAW 比 JPEG 多找回了什么（曝光/白平衡/高光）',
          '导出的成片在 exports/ 里，原片和目录都完好',
          '知道 Lightroom 的调整不会改原片',
        ],
      },
    },
    { type: 'quiz', ids: ['q-raw-1', 'q-raw-2', 'q-raw-3', 'q-raw-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-raw-1',
      prompt: 'Lightroom Classic 的“目录”（.lrcat）存的是？',
      options: ['照片的调整记录和位置索引，不是照片原文件', '照片原文件的副本', '打印好的照片'],
      answer: 0,
      explain: '目录是数据库，记录照片在哪里、做过什么调整；原片仍在你导入时选的目标文件夹里。',
    },
    {
      id: 'q-raw-2',
      prompt: '在 Lightroom 里修改照片，原片会怎样？',
      options: ['不会变，调整是非破坏性记录在目录里的', '会被直接改掉', '会被自动删除'],
      answer: 0,
      explain: 'Lightroom 的修改是非破坏性的：原片文件不动，调整存在目录里，随时可以还原。',
    },
    {
      id: 'q-raw-3',
      prompt: '导入照片时推荐用“复制”而不是“移动”，因为？',
      options: ['卡上还留着原片，多一份保险', '复制出来的照片更清晰', '复制速度更快'],
      answer: 0,
      explain: '复制会在电脑上生成副本，卡上原片还在；等确认备份完成再格式化卡更稳妥。',
    },
    {
      id: 'q-raw-4',
      prompt: '修改照片一般先动哪两样？',
      options: ['曝光和白平衡', '锐化和暗角', '饱和度和水印'],
      answer: 0,
      explain: '曝光和白平衡定下画面的明暗和基调，其他调整都在它们之后。',
    },
  ],
  fieldGuide: [
    {
      topic: 'RAW 到成片：五个动作',
      rows: [
        ['1 导入', '复制到项目文件夹 → 导入 Lightroom；原片不动'],
        ['2 筛选', '旗标 + 星级，删失焦和重复'],
        ['3 修改', '曝光 → 白平衡 → 对比/高光阴影 → 颜色 → 局部/锐化'],
        ['4 导出', '按用途选尺寸和色彩空间（屏幕用 sRGB）'],
        ['5 备份', '原片、目录、成片各有备份'],
      ],
    },
  ],
};
