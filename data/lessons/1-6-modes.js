// 第 1.6 课：挡位 P/S/A/M。
export default {
  id: '1-6-modes',
  stage: 1,
  order: 6,
  title: '挡位 P / S / A / M：谁来决定什么',
  status: 'ready',
  durationMin: 35,
  prereq: ['1-5-equivalence'],
  sections: [
    {
      type: 'question',
      prompt: 'P 挡下转主指令拨盘，会改变什么？',
      options: ['光圈和快门一起换一组，亮度不变', '只把快门调快，光圈保持不动', '只把 ISO 调高，让画面变亮一些'],
      answer: 0,
      reveal:
        '这就是{{program}}：相机先按程序线给一组光圈快门，你转主拨盘，它把光圈和快门一起往一个方向换，亮度保持不变。',
    },
    {
      type: 'prose',
      html: `
        <p>相机上有四个常用的曝光挡位（{{mode-dial}}）：</p>
        <ul>
          <li><strong>{{program-auto}}</strong>：相机定光圈和快门；主指令拨盘做柔性程序，换组合不换亮度。适合随手拍、还没想好要什么效果时。</li>
          <li><strong>{{shutter-priority}}</strong>：你定快门，相机配光圈；主指令拨盘调快门。画面里有动作、你要决定凝固还是拖影时用它。</li>
          <li><strong>{{aperture-priority}}</strong>：你定光圈，相机配快门；副指令拨盘调光圈。你要决定哪里清晰、背景虚不虚时用它。</li>
          <li><strong>{{manual-mode}}</strong>：光圈和快门都由你定；主拨盘调快门，副拨盘调光圈。曝光指示告诉你比测光建议亮或暗多少。两个都想锁住时用它。</li>
        </ul>
        <p>ISO 键和 ± 键在任何挡位都能用：按住 ISO 键转主拨盘调 ISO，按住 ± 键转拨盘调曝光补偿。拍照前先问自己“这一张我最想控制什么”：动作→S，清晰范围→A，两个都要→M，懒得管→P。</p>
      `,
    },
    {
      type: 'widget',
      id: 'modes-lab',
      widget: 'camera-lab',
      config: {
        sceneId: 'backlit-subject',
        unlock: { modes: ['P', 'S', 'A', 'M'], controls: ['aperture', 'shutter', 'program', 'iso'] },
        initial: { mode: 'P', apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
        missions: [
          {
            id: 'flexible-program',
            title: '柔性程序：换个组合，亮度不变',
            conditions: [
              { type: 'settings', mode: 'P' },
              { type: 'settings', apertureMax: 5.6 },
              { type: 'brightness', withinStops: 0.67 },
            ],
            hint: '初始程序线给的是 f/8、1/80；转主指令拨盘“+”，看光圈和快门一起变、亮度不变，直到光圈开到 f/5.6 或更大。',
          },
        ],
      },
    },
    {
      type: 'prose',
      html: `
        <p>在模拟器里先看 P 挡：四个挡位这次都能用了，P 挡下的主指令拨盘（柔性程序）也刚开锁。转主指令拨盘，光圈从 f/8 一格格开到 f/7.1、f/6.3、f/5.6，快门同时从 1/80 变快到 1/100、1/125、1/160——亮度几乎不动，这就是柔性程序。再点模式拨盘切到 S、A、M，分别转两个拨盘，体会“谁在动、谁被相机接管”。± 键在实验室里还锁着，下一课专门讲它。</p>
      `,
    },
    {
      type: 'keyidea',
      text: 'P 挡相机配组合、主拨盘换组合；S 挡你管快门；A 挡你管光圈；M 挡两个都你管。先想清楚这一张最想控制什么，再选挡位。',
    },
    {
      type: 'assignment',
      card: {
        goal: '同一场景用 P、S、A、M 四个挡位各拍一张，亮度接近，记下每个挡位是谁在决定参数。',
        constraints: [
          '选一个室内静物或窗外街景，光线不要变',
          'P / S / A / M 各拍一张：P 直接拍；S 定 1/60 左右；A 定 f/5.6 左右；M 按前面看的数值设',
          '每张拍完看一眼回放，确认亮度差不多',
        ],
        shots: 4,
        spot: '家里窗边、阳台',
        minutes: 30,
        checklist: [
          '能说出 S 挡里你定了什么、相机定了什么',
          '能说出 A 挡里你定了什么、相机定了什么',
          'M 挡那张能对着曝光指示把指针调到 0 附近',
          '知道 P 挡主拨盘转起来发生了什么',
        ],
      },
    },
    { type: 'quiz', ids: ['q-mode-1', 'q-mode-2', 'q-mode-3', 'q-mode-4'], review: 2 },
  ],
  questions: [
    {
      id: 'q-mode-1',
      prompt: 'S 挡下转主指令拨盘，改变的是什么？',
      options: ['快门速度，光圈由相机配', '光圈，快门由相机配', 'ISO，亮度和噪点跟着变'],
      answer: 0,
      explain: 'S 挡是快门优先：你用主指令拨盘定快门，相机自动配光圈把亮度配平。想调光圈得切到 A 挡，用副指令拨盘。',
    },
    {
      id: 'q-mode-2',
      prompt: 'A 挡下转副指令拨盘，改变的是什么？',
      options: ['快门速度，相机替你配光圈', '光圈，快门由相机去配', '曝光补偿，画面整体变亮或变暗'],
      answer: 1,
      explain: 'A 挡是光圈优先：副指令拨盘调的是光圈，相机按你定的光圈自动配快门。曝光补偿要按住 ± 键再转拨盘，直接转是不动的。',
    },
    {
      id: 'q-mode-3',
      prompt: 'P 挡转主指令拨盘发生的事，叫什么？',
      options: ['柔性程序，换一组等效曝光', '自动 ISO，光线不够时抬 ISO', '曝光补偿，让画面亮一点或暗一点'],
      answer: 0,
      explain: 'P 挡下相机先给一组光圈快门，你转主指令拨盘，它把两个一起往同一个方向换，亮度不变，这叫柔性程序。它既不碰 ISO，也不改变亮度，所以不是曝光补偿。',
    },
    {
      id: 'q-mode-4',
      prompt: 'M 挡、固定 ISO、不开自动 ISO 时，按住 ± 键转拨盘，改变的是什么？',
      options: ['照片的实际亮度，会亮一挡或暗一挡', '只改变曝光指示的读数，照片亮度不变', '相机会退出 M 挡，切回 P 挡去配'],
      answer: 1,
      explain: '说明书里 M 挡固定 ISO 时的曝光补偿只影响曝光指示；照片亮度由你定的光圈、快门和 ISO 决定，不会因为转了 ± 键就变亮变暗。',
    },
  ],
  fieldGuide: [
    {
      topic: '挡位 P / S / A / M',
      rows: [
        ['P 程序自动', '相机配光圈快门；主拨盘 = 柔性程序'],
        ['S 快门优先', '你定快门（主拨盘），相机配光圈'],
        ['A 光圈优先', '你定光圈（副拨盘），相机配快门'],
        ['M 手动', '光圈快门都你定；曝光指示看偏差'],
        ['怎么选', '动作→S；清晰范围→A；都要锁→M；随手→P'],
      ],
    },
  ],
};
