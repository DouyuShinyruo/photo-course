// 第 5.1 课：类型实战 · 街头。
export default {
  id: '5-1-street',
  stage: 5,
  order: 1,
  title: '街头摄影：在普通的街上等一件不普通的事',
  status: 'ready',
  durationMin: 45,
  prereq: ['4-5-output'],
  sections: [
    {
      type: 'question',
      prompt: '街头摄影最难的部分是？',
      options: ['找到好的相机', '在普通场景里预判和等待一个瞬间', '把照片修得很艳'],
      answer: 1,
      reveal:
        '街头不缺景，缺的是“等一等”。好照片常来自先选好背景和光，再等一个人、一只猫、一束光走进来。',
    },
    {
      type: 'prose',
      html: `
        <p><strong>类型约定：街头摄影</strong></p>
        <ul>
          <li><strong>拍什么</strong>：公共空间里的人、人与环境的关系、光影、偶然的巧合。</li>
          <li><strong>核心能力</strong>：观察（背景、光、线条）+ 预判（人往哪走）+ 等待（站定不动）。</li>
          <li><strong>拍法</strong>：{{leading-lines}}把视线引向主体，{{negative-space}}留出呼吸；先站好位置，把构图框好，等人走进来。用 35–50mm 最接近人眼，70–120mm 适合隔远一点拍不打扰。</li>
          <li><strong>参数起点</strong>：A 挡或 S 挡，快门 1/250 以上（行人 1/500 更稳），f/5.6–f/8，Auto ISO 上限 6400。</li>
          <li><strong>伦理与法律</strong>：在公共场所拍摄他人要注意当地法律与对方意愿，不偷拍隐私、不挑衅、不把他人当笑话；拍到清楚可辨认的人并打算公开，先征得同意更稳妥。</li>
        </ul>
        <p><strong>三位街头大师，带着问题去看</strong></p>
        <ul>
          <li><a href="https://www.henricartierbresson.org/" target="_blank" rel="noopener">亨利·卡蒂埃-布列松（Henri Cartier-Bresson）</a>：看他的“{{documentary}}几何”——人物、线条、影子怎么在瞬间排好；问自己：我愿意为这一秒站多久？</li>
          <li><a href="https://www.vivianmaier.com/" target="_blank" rel="noopener">薇薇安·迈尔（Vivian Maier）</a>：看她的街头自拍与倒影——摄影师怎么把自己放进画面；问自己：我敢不敢把镜头对准自己？</li>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Fan_Ho" target="_blank" rel="noopener">何藩（Fan Ho）</a>：看他 1950–60 年代香港街头的斜光、楼梯、市场；问自己：我住的城市有哪些“只有这里才有”的光？</li>
        </ul>
      `,
    },
    {
      type: 'table',
      caption: '读片清单',
      head: ['摄影师', '重点看什么', '去哪里看'],
      rows: [
        ['亨利·卡蒂埃-布列松', '几何构图、时机、人与环境的关系', 'https://www.henricartierbresson.org/'],
        ['薇薇安·迈尔', '街头自拍、倒影、低角度双反视角', 'https://www.vivianmaier.com/'],
        ['何藩', '香港街头的光影、楼梯、几何与雾气', 'https://commons.wikimedia.org/wiki/Category:Fan_Ho'],
      ],
    },
    {
      type: 'keyidea',
      text: '街头摄影 = 好背景 + 好光 + 等一个人走进来；快门 1/250 以上，站定不动，尊重被拍的人。',
    },
    {
      type: 'assignment',
      card: {
        goal: '用 1 小时在一条街或一个街区走一圈（不换地点），拍 20 张，最后自己选出 3 张。',
        constraints: [
          '固定一条街：外滩后街、南京西路小巷、老城厢、苏州河步道或你家附近都行',
          '设置 S 挡 1/250 以上 + Auto ISO，用 35–70mm 先练习“站定等一个人走进画面”',
          '拍满 20 张后，不看删除键，回家在大屏幕上选出 3 张并各写一句选它的理由',
          '拍清楚可辨认的人若要发到网上，先想好要不要征得同意',
        ],
        shots: 20,
        spot: '外滩后街、南京西路、老城厢、苏州河步道或你家附近的一条街',
        minutes: 60,
        checklist: [
          '20 张里大部分对焦清楚、快门够快',
          '至少 5 张是“先等背景，再等人走进来”',
          '能说出选出的 3 张各自好在哪（光 / 时机 / 关系）',
          '没有拍摄他人隐私部位或尴尬瞬间',
        ],
      },
    },
    { type: 'quiz', ids: ['q-street-1', 'q-street-2', 'q-street-3', 'q-street-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-street-1',
      prompt: '街头抓拍行人的起步快门是？',
      options: ['1/30 秒', '1/250 秒以上', '1/2 秒'],
      answer: 1,
      explain: '行人步速需要 1/250 以上才能冻住；走得快或跑动用 1/500–1/1000 更保险。',
    },
    {
      id: 'q-street-2',
      prompt: '“先找好背景，再等人物走进来”体现的是？',
      options: ['运气', '预判与等待', '镜头够贵'],
      answer: 1,
      explain: '街头好照片常来自预先构图，再耐心等合适的人或光进入画面，是主动的预判与等待。',
    },
    {
      id: 'q-street-3',
      prompt: '在街头拍到清楚可辨认的路人并打算公开发布，比较稳妥的做法是？',
      options: ['直接发，不用管', '征得对方同意，或避免把对方置于尴尬/被嘲笑的语境', '把脸 P 成搞笑表情'],
      answer: 1,
      explain: '公开传播他人肖像要尊重意愿和隐私，征得同意或避免伤害性语境是基本伦理。',
    },
    {
      id: 'q-street-4',
      prompt: '下面哪个焦段最适合“站远一点、不打扰地拍街头”的人与环境关系？',
      options: ['14mm 超广角贴脸', '70–120mm', '只用手动对焦微距'],
      answer: 1,
      explain: '70–120mm 可以隔着一条街压缩空间、把人和背景拉近，同时保持距离不打扰。',
    },
  ],
  fieldGuide: [
    {
      topic: '街头摄影',
      rows: [
        ['拍什么', '公共空间的人、人与环境、光与巧合'],
        ['参数', 'S / A 挡 · 快门 1/250+ · f/5.6–8 · Auto ISO 上限 6400'],
        ['焦段', '35–50mm 人眼视角 · 70–120mm 隔远压缩'],
        ['练习', '先框好背景和光，站定等一个人走进来'],
        ['伦理', '公共场所也尊重意愿与隐私；发网上先想同意'],
      ],
    },
  ],
};
