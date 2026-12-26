// 第 6.2 课：项目 · 拍摄与联系表。
export default {
  id: '6-2-contact-sheet',
  stage: 6,
  order: 2,
  title: '拍摄与联系表：先看整体，再决定留哪张',
  status: 'ready',
  durationMin: 40,
  prereq: ['6-1-proposal'],
  sections: [
    {
      type: 'question',
      prompt: '拍完一个项目，面对几百张照片，第一步应该？',
      options: ['一张张放大挑最喜欢的', '先缩成小图排成联系表看整体', '全部修一遍再选'],
      answer: 1,
      reveal:
        '{{contact-sheet}}把照片按顺序缩成小图排在一起，让你一眼看到：主题有没有跑偏、哪些画面重复、哪几张在整组里真的站得住。',
    },
    {
      type: 'prose',
      html: `
        <p><strong>拍摄阶段要做的</strong></p>
        <ul>
          <li><strong>按提案拍，也允许意外</strong>：每次出门先拍“必须有的”画面（环境、人物、细节），再拍偶然遇到的。</li>
          <li><strong>用 RAW+JPEG 拍</strong>：JPEG 方便快速回看，RAW 留给后期。</li>
          <li><strong>每次都换一点</strong>：同一地点不同时间、不同天气、不同焦段；同一主题要拍出层次，而不是 50 张一样。</li>
          <li><strong>回来立刻备份</strong>：原片复制到电脑和另一块硬盘/云端，再导入 Lightroom。</li>
        </ul>
        <p><strong>怎么做、怎么读联系表</strong></p>
        <ul>
          <li>在 Lightroom 的“图库”里选中一次拍摄的 30–60 张，用“打印 → 草稿纸/联系表”或导出小图拼版，就能生成联系表。</li>
          <li><strong>第一遍看整体</strong>：眯起眼睛看，哪几张在一堆小图里跳出来？主题是否统一？</li>
          <li><strong>第二遍标记号</strong>：给候选打 3 星，明显的废片（失焦、重复、光线不对）直接舍弃。</li>
          <li><strong>比例</strong>：100 张里先留 20–30 张，再留 8–12 张；舍得的程度决定成片的质量。</li>
        </ul>
      `,
    },
    {
      type: 'widget',
      id: 'contact-sheet-demo',
      widget: 'contact-sheet',
      config: {
        title: '模拟联系表：从这 8 张里留下你要的',
        images: [
          { id: 'dawn', src: 'figures/time-dawn.jpg', alt: '清晨站台的粉色朝霞' },
          { id: 'white', src: 'scenes/white-facade.jpg', alt: '白色建筑立面' },
          { id: 'noon', src: 'scenes/street-noon.jpg', alt: '正午街头' },
          { id: 'window', src: 'scenes/window-still.jpg', alt: '窗光静物' },
          { id: 'bw', src: 'figures/bw-street-musician.jpg', alt: '黑白街头乐手' },
          { id: 'backlit', src: 'scenes/backlit-subject.jpg', alt: '逆光主体' },
          { id: 'blue', src: 'figures/time-blue.jpg', alt: '蓝调时刻的城堡' },
          { id: 'night', src: 'scenes/night-street.jpg', alt: '夜景街头' },
        ],
        columns: 4,
      },
    },
    {
      type: 'prose',
      html: `
        <p>这 8 张来自不同主题，只是演示工具：点每张的按钮决定保留或舍弃，再点“生成联系表”看它们排在一起的样子。试着只留 4 张——你会先扔掉哪些？为什么？</p>
      `,
    },
    {
      type: 'keyidea',
      text: '拍摄按提案走、允许意外，每次回来先备份。联系表先看整体再看细节，逐轮筛选：100 张 → 20–30 张 → 8–12 张。',
    },
    {
      type: 'assignment',
      card: {
        goal: '完成项目的主要拍摄（累计至少 60 张候选），并给自己做一张联系表，圈出 15–20 张候选。',
        constraints: [
          '按第 6.1 课的提案拍，至少出门 3 次，累计 60 张以上 RAW+JPEG',
          '每次回来立刻备份原片，再导入 Lightroom',
          '在 Lightroom 生成一张联系表（或导出小图拼成一张），打印或存成图片',
          '在联系表上标出 15–20 张候选，写一句你注意到的问题（比如“缺少人的画面”）',
        ],
        shots: 20,
        spot: '提案里写的地点',
        minutes: 120,
        checklist: [
          '累计有 60 张以上可挑选的候选',
          '原片有备份，Lightroom 目录里有记录',
          '有一张联系表，并从上面选出 15–20 张候选',
          '能说出项目目前缺什么、下一步补拍什么',
        ],
      },
    },
    { type: 'quiz', ids: ['q-cs-1', 'q-cs-2', 'q-cs-3', 'q-cs-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-cs-1',
      prompt: '联系表（contact sheet）最初是什么？',
      options: ['把整卷底片按顺序印在一张相纸上，方便挑选', '一张放大的单张照片', '相机的说明书'],
      answer: 0,
      explain: '联系表源自胶片时代：把整卷底片小图印在一张纸上，用来整体审片和选片。',
    },
    {
      id: 'q-cs-2',
      prompt: '读联系表的第一遍应该看？',
      options: ['整体：哪几张跳出来、主题是否统一', '每一张的噪点', '每张照片的拍摄参数'],
      answer: 0,
      explain: '缩成小图就是为了看整体关系和指向性；细节放大留到第二轮。',
    },
    {
      id: 'q-cs-3',
      prompt: '拍完一次回来，第一件事最好是？',
      options: ['先备份原片，再导入 Lightroom', '先删掉一半', '只留 JPEG，删 RAW'],
      answer: 0,
      explain: '先备份原片避免卡丢失或误删，再导入整理；RAW 是后期依据，别急着删。',
    },
    {
      id: 'q-cs-4',
      prompt: '从 100 张候选到最终 8–12 张，比较合理的筛选节奏是？',
      options: ['一次直接挑 10 张', '100 → 20–30 → 8–12，分两轮', '全部保留'],
      answer: 1,
      explain: '分轮筛选：先看整体留 20–30 张，再比较留 8–12 张，既有挑选余地又不至于眼花。',
    },
  ],
  fieldGuide: [
    {
      topic: '拍摄与联系表',
      rows: [
        ['拍摄', '按提案拍 + 允许偶然；同一地点不同时间/天气/焦段'],
        ['格式', 'RAW+JPEG；回来立刻备份原片'],
        ['联系表', 'Lightroom 图库选 30–60 张 → 打印 → 草稿纸/联系表，或导出小图拼版'],
        ['读法', '先眯眼看整体（哪些跳出来），再放大看细节'],
        ['筛选', '100 → 20–30 → 8–12；标星 + 舍弃重复/失焦'],
      ],
    },
  ],
};
