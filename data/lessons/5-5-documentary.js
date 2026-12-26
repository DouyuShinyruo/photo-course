// 第 5.5 课：类型实战 · 纪实小专题。
export default {
  id: '5-5-documentary',
  stage: 5,
  order: 5,
  title: '纪实小专题：用 10 张照片讲清楚一件事',
  status: 'ready',
  durationMin: 45,
  prereq: ['5-4-closeup-still-life'],
  sections: [
    {
      type: 'question',
      prompt: '一组纪实照片要“讲清楚一件事”，最先要想清楚的是？',
      options: ['用哪支镜头', '主题是什么、给谁看、想让人知道什么', '把 20 张都修成黑白'],
      answer: 1,
      reveal:
        '{{documentary}}不是“随手拍很多张”，而是围绕一个具体的问题：谁、在哪里、做什么、为什么值得被看见。',
    },
    {
      type: 'prose',
      html: `
        <p><strong>类型约定：纪实小专题</strong></p>
        <ul>
          <li><strong>规模</strong>：8–12 张成组，有开头、过程、细节和结尾；不是 12 张同一角度。</li>
          <li><strong>完整性</strong>：第一张交代“在哪、什么环境”，中间拍人物/动作/细节，结尾给一个收束画面（空景、背影、远景）。</li>
          <li><strong>文字</strong>：为每张记录谁、何时、何地、发生了什么；这让你以后写图说和做项目陈述时有依据。</li>
          <li><strong>伦理</strong>：先说明来意、征得同意；不摆拍苦难、不编造故事、不把被拍者当成“素材”。被拒绝就离开，并尊重对方“不要发”的要求。</li>
          <li><strong>选题方法</strong>：从你住的地方开始——“我家一公里内的早餐店”“苏州河边晨练的人”“一条正在拆迁的老街”。近、具体、能反复去，才拍得完。</li>
        </ul>
        <p><strong>三位纪实大师，带着问题去看</strong></p>
        <ul>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Walker_Evans" target="_blank" rel="noopener">沃克·埃文斯（Walker Evans）</a>：看《美国照片》里正面、平静、克制的记录；问自己：我能不能不靠花哨，只靠画面本身说话？</li>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Dorothea_Lange" target="_blank" rel="noopener">多萝西娅·兰格（Dorothea Lange）</a>：看大萧条时期的人与处境，以及她的文字记录；问自己：我有没有写清楚“这是谁、发生了什么”？</li>
          <li><a href="https://www.magnumphotos.com/photographer/josef-koudelka/" target="_blank" rel="noopener">约瑟夫·寇德卡（Josef Koudelka）</a>：看《吉普赛人》与布拉格 1968——长期进入一个群体、保持距离与尊重；问自己：我愿意为一个主题回去几次？</li>
        </ul>
      `,
    },
    {
      type: 'table',
      caption: '读片清单',
      head: ['摄影师', '重点看什么', '去哪里看'],
      rows: [
        ['沃克·埃文斯', '正面平视、克制、细节叙事', 'https://commons.wikimedia.org/wiki/Category:Walker_Evans'],
        ['多萝西娅·兰格', '人与处境、照片与文字记录', 'https://commons.wikimedia.org/wiki/Category:Dorothea_Lange'],
        ['约瑟夫·寇德卡', '长期专题、现场与边缘人群、黑白影调', 'https://www.magnumphotos.com/photographer/josef-koudelka/'],
      ],
    },
    {
      type: 'keyidea',
      text: '纪实专题 = 具体主题 + 8–12 张有结构的照片 + 真实文字记录 + 被拍者的同意与尊重。选题从你家一公里内开始。',
    },
    {
      type: 'assignment',
      card: {
        goal: '做一个 8–12 张的纪实小专题：同一个主题、至少出门 2 次、配每张一行的文字记录。',
        constraints: [
          '主题缩小到你住的地方一公里内：一家早餐店、一条街、一群晨练的人、一个菜市场岗位都可以',
          '至少出门 2 次（不同天气或时段更好），拍 60 张以上，最后选 8–12 张',
          '先说明来意并征得同意；如果对方拒绝或要求不发布，尊重对方',
          '为每张写一行记录：谁 / 何时 / 何地 / 发生了什么；按“开头—过程—细节—结尾”排序',
        ],
        shots: 10,
        spot: '你家一公里内（菜市场、老街、河边、早餐店）',
        minutes: 90,
        checklist: [
          '8–12 张围绕一个具体主题，不是散片拼凑',
          '有环境交代、有人物/动作、有细节、有结尾',
          '每张都有一行真实文字记录',
          '取得被拍者同意，没有摆拍苦难或编造故事',
        ],
      },
    },
    { type: 'quiz', ids: ['q-doc-1', 'q-doc-2', 'q-doc-3', 'q-doc-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-doc-1',
      prompt: '一组纪实小专题通常需要多少张？',
      options: ['1 张就够', '8–12 张', '100 张以上'],
      answer: 1,
      explain: '8–12 张足以讲一个有开头、过程、细节、结尾的完整小故事，又不至于让观者疲劳。',
    },
    {
      id: 'q-doc-2',
      prompt: '纪实拍摄时被对方明确拒绝，应该？',
      options: ['尊重对方，停止拍摄并离开', '躲起来偷拍', '假装没听见继续拍'],
      answer: 0,
      explain: '尊重被拍者意愿是纪实摄影的底线；被拒绝就停止，不偷拍、不强行拍摄。',
    },
    {
      id: 'q-doc-3',
      prompt: '为什么建议给每张照片记一行“谁/何时/何地/发生了什么”？',
      options: ['为了以后写图说和陈述时有真实依据', '为了让照片变大', '为了凑字数'],
      answer: 0,
      explain: '真实、具体的文字记录是纪实作品的一部分，能避免事后凭记忆编造，也让读者更理解画面。',
    },
    {
      id: 'q-doc-4',
      prompt: '下面哪个选题最适合作为第一个纪实专题？',
      options: ['“我住的一公里内，清晨 6 点的早餐店”', '“全世界所有城市”', '“明天拍完上海”'],
      answer: 0,
      explain: '近、具体、可重复到达的选题才拍得完、拍得深；范围太大容易变成散片。',
    },
  ],
  fieldGuide: [
    {
      topic: '纪实小专题',
      rows: [
        ['规模', '8–12 张：环境 → 人物/动作 → 细节 → 结尾'],
        ['选题', '家附近一公里，具体、能反复去'],
        ['文字', '每张记谁/何时/何地/发生了什么'],
        ['伦理', '说明来意、征得同意；拒绝就离开；不摆拍苦难'],
        ['节奏', '至少出门 2 次，拍 60+ 选 8–12'],
      ],
    },
  ],
};
