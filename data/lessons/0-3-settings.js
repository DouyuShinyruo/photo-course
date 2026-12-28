// 第 0.3 课：一次做好的设置。清单里每项都链到 Z5II 中文参考指南的对应页。
export default {
  id: '0-3-settings',
  stage: 0,
  order: 3,
  title: '一次做好的设置：拿到相机先改这六项',
  status: 'ready',
  durationMin: 30,
  prereq: ['0-2-z5ii'],
  sections: [
    {
      type: 'question',
      prompt: '相机里有一项设置，能让一张卡坏了照片还在。它是哪一项？',
      options: ['把白平衡调到最准，颜色不出错', '把第二个卡槽设成备份', '把屏幕亮度调到最高，看得更清'],
      answer: 1,
      reveal:
        '把插槽 2 设为“备份”：每张照片同时写进两张卡，坏掉一张还有另一张。这一课把六项一次设好，以后出门前只要检查电池和卡。',
    },
    {
      type: 'prose',
      html: `
        <p>相机里有一部分设置，设一次能用很久，平时不用再动。这一课把它们一次设好，给后面的拍摄打好底子。下面的清单每一项都链到说明书的对应页，拿不准就点“看说明”。</p>
        <h2>六项设置，一次设好</h2>
        <p><strong>1. 双卡槽设为备份。</strong>Z5II 有两个{{sd-card}}卡槽。把插槽 2 的作用设为“备份”，每张照片同时写进两张卡；坏掉一张，另一张还在。</p>
        <p><strong>2. 图像品质设成 RAW + JPEG。</strong>{{raw}}给后期留最多余地，{{jpeg}}方便马上看和分享。两种一起存，卡要选大一点、快一点的。</p>
        <p><strong>3. 白平衡先用自动。</strong>{{wb}}先设“自动（A）”，大多数场景都够用；到第 3 阶段再学怎么手动调。</p>
        <p><strong>4. 减震打开。</strong>Z5II 的{{vr}}在机身里，设成 Normal。以后用三脚架时按说明书建议关掉减震。</p>
        <p><strong>5. 自动 ISO 设一个上限。</strong>在 ISO 感光度设定里打开{{auto-iso}}：上限先设 6400，最小快门速度先设 1/60。数值不用背，讲 ISO 时会明白为什么。</p>
        <p><strong>6. 即时取景显示设定效果。</strong>在自定义设定 d10 里选“显示设定效果”，屏幕看到的亮度就接近成片。{{liveview}}这一项设好，下一课学曝光时心里有底。</p>
      `,
    },
    {
      type: 'widget',
      id: 'first-setup',
      widget: 'checklist',
      config: {
        title: '第一次拿到相机：六项设置',
        items: [
          {
            id: 'slot2',
            text: '双卡槽：插槽 2 的作用设为“备份”',
            url: 'https://onlinemanual.nikonimglib.com/z5II/zh-cn/psm_secondary_slot_function_123.html',
          },
          {
            id: 'quality',
            text: '图像品质：RAW + JPEG',
            url: 'https://onlinemanual.nikonimglib.com/z5II/zh-cn/psm_image_quality_126.html',
          },
          {
            id: 'wb',
            text: '白平衡：自动（A）',
            url: 'https://onlinemanual.nikonimglib.com/z5II/zh-cn/psm_white_balance_130.html',
          },
          {
            id: 'vr',
            text: '减震：Normal（上三脚架时关闭）',
            url: 'https://onlinemanual.nikonimglib.com/z5II/zh-cn/psm_vibration_reduction_154.html',
          },
          {
            id: 'iso-auto',
            text: 'ISO 感光度设定：自动 ISO 上限 6400，最小快门速度 1/60',
            url: 'https://onlinemanual.nikonimglib.com/z5II/zh-cn/psm_iso_sensitivity_settings_129.html',
          },
          {
            id: 'liveview',
            text: '自定义设定 d10：显示设定效果',
            url: 'https://onlinemanual.nikonimglib.com/z5II/zh-cn/csmd_view_mode_photo_lv_239.html',
          },
        ],
      },
    },
    {
      type: 'table',
      caption: '六项设置速查',
      head: ['项目', '设成什么', '在菜单哪里'],
      rows: [
        ['插槽 2 的作用', '备份', '照片拍摄菜单 → 插槽 2 中存储卡的作用'],
        ['图像品质', 'RAW + JPEG', '照片拍摄菜单 → 图像品质'],
        ['白平衡', '自动（A）', '照片拍摄菜单 → 白平衡'],
        ['减震', 'Normal', '照片拍摄菜单 → 减震'],
        ['自动 ISO', '上限 6400，最小快门速度 1/60', '照片拍摄菜单 → ISO 感光度设定'],
        ['即时取景显示', '显示设定效果', '自定义设定菜单 → d10'],
      ],
    },
    {
      type: 'keyidea',
      text: '这六项设一次，以后出门前只要检查电池和存储卡。设置不是越多越好，先把底线设稳。',
    },
    {
      type: 'assignment',
      card: {
        goal: '在自己的 Z5II 上把这六项逐一设好，再拍一张测试照，确认一切正常。',
        constraints: [
          '对着上面的清单逐项改，每改一项就勾掉一项',
          '改完把相机调到 P 挡，用自动对焦拍 1 张测试照',
          '拍完按播放键：能看到照片，并且知道这一张同时存了 RAW 和 JPEG',
        ],
        shots: 1,
        spot: '家里、窗边',
        minutes: 25,
        checklist: [
          '六项设置都在相机里亲眼确认过',
          '两张存储卡都插好，插槽 2 已设为备份',
          '拍了一张测试照，回放能看到',
          '知道插槽 2、图像品质、减震这三项在菜单哪里找',
        ],
      },
    },
    { type: 'quiz', ids: ['q-set-1', 'q-set-2', 'q-set-3', 'q-set-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-set-1',
      prompt: '为什么把插槽 2 设为“备份”？',
      options: ['写入速度更快，连拍不容易卡住', '一张卡坏了，另一张上还有同一张照片', '两张卡轮流存，容量变成原来的两倍'],
      answer: 1,
      explain: '备份模式下，每张照片同时写进两张卡；一张卡出问题，另一张还有完整的照片。它不会更快，也不增加容量，两张卡存的是一样的东西。',
    },
    {
      id: 'q-set-2',
      prompt: '图像品质设成 RAW + JPEG 的好处是什么？',
      options: ['RAW 留给后期，JPEG 方便马上看', '文件小很多，同一张卡能多存一倍数量的照片', '相机会自动把两张都调到它认为最好看'],
      answer: 0,
      explain: 'RAW 保留最多的原始数据，适合后期调整；JPEG 是相机处理好的，手机上直接能看、能发。两种一起存的代价是占空间，所以卡要选大一点、快一点的。',
    },
    {
      id: 'q-set-3',
      prompt: '即时取景显示设成“显示设定效果”后，屏幕上的亮度……',
      options: ['只是方便构图，和成片亮度没关系', '永远比成片亮一挡，要按回放看才算数', '会跟着光圈快门变，接近成片的亮度'],
      answer: 2,
      explain: '“显示设定效果”会让屏幕和取景器按当前的光圈、快门、ISO 显示亮度，所见接近所得。以后调曝光可以先信屏幕，但高光有没有溢出，还是要看直方图。',
    },
    {
      id: 'q-set-4',
      prompt: '自动 ISO 的“最小快门速度”限制的是什么？',
      options: ['光圈最大只能开到哪一挡，再大也不开', '光线不够时，先保证快门不慢于它，再抬 ISO', 'ISO 最高只能升到哪一挡，到了那里就不再往上'],
      answer: 1,
      explain: '设了最小快门速度后，相机发现快门要慢过它，就先自动抬高 ISO 把快门保住，避免手持拍糊。ISO 能升到多高由另一个设置管，我们设的上限是 6400。',
    },
  ],
  fieldGuide: [
    {
      topic: '第一次拿到相机：六项设置',
      rows: [
        ['插槽 2', '备份'],
        ['图像品质', 'RAW + JPEG'],
        ['白平衡', '自动（A）'],
        ['减震', 'Normal（三脚架时关闭）'],
        ['自动 ISO', '开启，上限 6400，最小快门速度 1/60'],
        ['即时取景显示（d10）', '显示设定效果'],
      ],
    },
  ],
};
