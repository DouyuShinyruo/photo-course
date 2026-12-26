// 第 4.5 课：输出与打印。
export default {
  id: '4-5-output',
  stage: 4,
  order: 5,
  title: '输出与打印：让照片离开屏幕',
  status: 'ready',
  durationMin: 30,
  prereq: ['4-4-black-white'],
  sections: [
    {
      type: 'question',
      prompt: '同一张照片，发到手机上看的和拿去打印的，导出设置要一样吗？',
      options: ['不一样：屏幕用 sRGB JPEG 合适尺寸；打印要考虑分辨率、纸张和色彩空间', '完全一样', '打印只要把文件改大就行'],
      answer: 0,
      reveal:
        '输出是照片的最后一步：{{color-space}}、尺寸、压缩、锐化，按用途选，不是一套参数走天下。',
    },
    {
      type: 'prose',
      html: `
        <p><strong>发到屏幕（手机 / 网页 / 微信 / 社交平台）</strong></p>
        <ul>
          <li>色彩空间选 <strong>sRGB</strong>（绝大多数屏幕和 App 都按 sRGB 显示）。</li>
          <li>尺寸按用途：微信/社交长边 1080–2048 像素足够；网页更小。</li>
          <li>JPEG 品质 70–80% 通常看不出差别，文件更小；作品集可以 85–90%。</li>
          <li>加一点“输出锐化”让人眼在手机上看更清楚，但别过量。</li>
        </ul>
        <p><strong>打印</strong></p>
        <ul>
          <li>问打印店要多大尺寸（6 寸约 15×10 cm），按 300 ppi 算需要的像素：长边约 1800 像素就够 6 寸。</li>
          <li>打印前先确认文件尺寸和颜色：一般打印店接受 sRGB 的 JPEG，专业打印可用 Adobe RGB 或 TIFF。</li>
          <li>屏幕是发光的、纸是反射的，打印出来通常会比屏幕略暗、略灰，这是正常的；重要作品先打一张小样确认。</li>
        </ul>
        <p><strong>整理与备份</strong>：导出成片和原片、目录分开存；文件名写清楚日期和主题；至少一份备份放在另一块硬盘或云端。原片永远保留。</p>
      `,
    },
    {
      type: 'widget',
      id: 'export-checklist',
      widget: 'checklist',
      config: {
        title: '导出前检查',
        items: [
          { id: 'size', text: '尺寸：长边和用途匹配（屏幕 2048 左右，6 寸打印约 1800 像素）' },
          { id: 'space', text: '色彩空间：屏幕用 sRGB' },
          { id: 'quality', text: '压缩：JPEG 品质 70–85%，文件大小合适' },
          { id: 'sharpen', text: '输出锐化：加一点，但不过量' },
          { id: 'raw', text: '原片和目录保留，没有被覆盖' },
          { id: 'backup', text: '成片有备份（另一块硬盘或云端）' },
        ],
      },
    },
    {
      type: 'prose',
      html: `
        <p>逐项点一遍“导出前检查”：六件事都确认了，再点导出。</p>
      `,
    },
    {
      type: 'keyidea',
      text: '输出按用途选参数：屏幕用 sRGB 合适尺寸，打印看分辨率与纸张；原片永远保留，成片也要备份。',
    },
    {
      type: 'assignment',
      card: {
        goal: '把第 4.3 课的一张成片导出并打印出来，拿在手里看。',
        constraints: [
          '在 Lightroom 导出长边约 1800–2048 像素的 sRGB JPEG，放进 exports/',
          '选一张你喜欢的成片，用打印店或家用打印机打一张 6 寸或明信片大小',
          '把打印件放在屏幕旁边对比：亮度、颜色、细节哪不一样',
        ],
        shots: 1,
        spot: '家里电脑前 + 附近打印店（或家用打印机）',
        minutes: 30,
        checklist: [
          '导出的 JPEG 是 sRGB，尺寸和用途匹配',
          '拿到了实体打印件',
          '能说出打印件和屏幕的至少一处差别（亮度/颜色/细节）',
          '原片和目录完好，成片有备份位置',
        ],
      },
    },
    { type: 'quiz', ids: ['q-out-1', 'q-out-2', 'q-out-3', 'q-out-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-out-1',
      prompt: '发到微信或社交平台的成片，色彩空间一般选？',
      options: ['sRGB', 'Adobe RGB', 'CMYK'],
      answer: 0,
      explain: '屏幕和 App 基本按 sRGB 显示，用别的色彩空间可能被误读而变灰或偏色。',
    },
    {
      id: 'q-out-2',
      prompt: '按 300 ppi 打印一张 6 寸照片（约 15 cm 长边），长边大约需要多少像素？',
      options: ['约 1800 像素', '约 300 像素', '约 30000 像素'],
      answer: 0,
      explain: '15 cm ≈ 5.9 英寸，5.9 × 300 ≈ 1770 像素，长边约 1800 像素就够。',
    },
    {
      id: 'q-out-3',
      prompt: '打印件通常比屏幕上看起来？',
      options: ['略暗、略灰', '更亮更鲜艳', '完全一样'],
      answer: 0,
      explain: '屏幕发光、纸张反光，打印件常比屏幕暗一点、灰一点；重要作品先打小样。',
    },
    {
      id: 'q-out-4',
      prompt: '导出成片后，原片和 Lightroom 目录应该？',
      options: ['保留并备份，不覆盖', '删掉省空间', '只留导出的小 JPEG'],
      answer: 0,
      explain: '原片和目录是以后重新调整、重新导出的依据，永远保留并备份。',
    },
  ],
  fieldGuide: [
    {
      topic: '输出与打印',
      rows: [
        ['屏幕', 'sRGB · 长边 1080–2048 · JPEG 70–85% · 少量输出锐化'],
        ['打印', '6 寸 ≈ 1800 px 长边（300 ppi）· 先打小样 · 常比屏幕略暗'],
        ['色彩空间', '屏幕 sRGB；专业打印按店家要求'],
        ['备份', '原片 + 目录 + 成片分开存，至少一份异地'],
        ['命名', '日期 + 主题，方便以后找'],
      ],
    },
  ],
};
