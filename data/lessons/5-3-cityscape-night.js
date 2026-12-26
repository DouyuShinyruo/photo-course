// 第 5.3 课：类型实战 · 城市风光与夜景。
export default {
  id: '5-3-cityscape-night',
  stage: 5,
  order: 3,
  title: '城市风光与夜景：等天空刚好看的那一刻',
  status: 'ready',
  durationMin: 45,
  prereq: ['5-2-architecture'],
  sections: [
    {
      type: 'question',
      prompt: '城市夜景最美、也最好拍的时段是？',
      options: ['正午十二点', '日落后的 20–40 分钟（蓝调时刻）', '凌晨三点全黑时'],
      answer: 1,
      reveal:
        '{{blue-hour}}里天空还留着深蓝色，城市灯光已经亮起，天空和地面的亮度接近，相机不用在“天空死白”和“地面死黑”之间二选一。',
    },
    {
      type: 'prose',
      html: `
        <p><strong>类型约定：城市风光与夜景</strong></p>
        <ul>
          <li><strong>拍什么</strong>：天际线、桥梁、河流与城市灯光的整体关系，以及夜晚的湿路面、倒影、雾和光晕。</li>
          <li><strong>时间</strong>：日落前 20 分钟到日落后 40 分钟是黄金窗口（{{golden-hour}} 与 {{blue-hour}}）；雨后路面反光是加分项。</li>
          <li><strong>参数起点</strong>：A 挡 f/8、ISO 100–400、曝光补偿 −0.7 到 −1（保护灯光高光）；快门不够时把相机靠在桥栏杆或背包上，用 2 秒延时，最多 1–2 秒；再慢需要三脚架。</li>
          <li><strong>构图</strong>：找前景（栏杆、水面、路面线条）制造层次，天空留出 1/3 左右；不要只拍“到此一游”的天际线，试着加入人的剪影、船或伞。</li>
          <li><strong>安全</strong>：江边夜间注意脚下和财物，不翻越栏杆，不站到车道上。</li>
        </ul>
        <p><strong>三位大师，带着问题去看</strong></p>
        <ul>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Brassa%C3%AF" target="_blank" rel="noopener">布拉塞（Brassaï）</a>：看《Paris by Night》——湿路面、雾气和路灯怎么把城市变成舞台；问自己：夜晚除了灯，还有什么在发光？</li>
          <li><a href="https://commons.wikimedia.org/wiki/Category:Bernd_and_Hilla_Becher" target="_blank" rel="noopener">贝歇夫妇（Bernd &amp; Hilla Becher）</a>：看他们用网格系统记录工业建筑——重复与秩序；问自己：我能不能把同一座桥或同一片天际线拍成一组“类型学”？</li>
          <li><a href="https://www.michaelkenna.com/" target="_blank" rel="noopener">迈克尔·肯纳（Michael Kenna）</a>：看他的黑白长曝光——极简、安静、留白；问自己：城市里哪些东西去掉颜色、拉长曝光之后反而更有味道？</li>
        </ul>
      `,
    },
    {
      type: 'table',
      caption: '读片清单',
      head: ['摄影师', '重点看什么', '去哪里看'],
      rows: [
        ['布拉塞', '夜巴黎的雾、湿路面、路灯与夜生活', 'https://commons.wikimedia.org/wiki/Category:Brassa%C3%AF'],
        ['贝歇夫妇', '工业建筑的网格排列、重复与类型学', 'https://commons.wikimedia.org/wiki/Category:Bernd_and_Hilla_Becher'],
        ['迈克尔·肯纳', '黑白长曝光、极简构图、水面与桥', 'https://www.michaelkenna.com/'],
      ],
    },
    {
      type: 'keyidea',
      text: '城市夜景的黄金时间是蓝调时刻：天空有蓝色，灯光刚亮，亮度差最小。f/8、ISO 100–400、曝光补偿 −0.7 到 −1 起步，靠栏杆稳机。',
    },
    {
      type: 'assignment',
      card: {
        goal: '在蓝调时刻拍一组 5 张上海城市风光：包含 1 张天际线、1 张桥或河面、1 张有人的街头夜景。',
        constraints: [
          '日落前 20 分钟到场，拍到日落后 40 分钟，带阻尼的栏杆/桥面可以利用（不要翻越）',
          'A 挡 f/8、ISO 100–400、曝光补偿 −0.7 到 −1；快门慢于 1/30 就靠稳并开 2 秒延时',
          '构图上至少 3 张有前景或人物剪影，不全是“到此一游”',
          '注意江边安全与随身物品，不站到车道和危险位置',
        ],
        shots: 5,
        spot: '外滩、北外滩滨江、苏州河上的桥、陆家嘴滨江',
        minutes: 60,
        checklist: [
          '拍摄时间在蓝调时刻，天空有颜色而不是全黑',
          '灯光没有大面积过曝成一团白',
          '5 张之间有变化：远景、近景、有人的场景',
          '能说出为什么某一刻比全黑之后更好看',
        ],
      },
    },
    { type: 'quiz', ids: ['q-city-1', 'q-city-2', 'q-city-3', 'q-city-4'], review: 1 },
  ],
  questions: [
    {
      id: 'q-city-1',
      prompt: '蓝调时刻大概是什么时候？',
      options: ['日落后 20–40 分钟，天空呈深蓝、灯光已亮', '正午太阳最高时', '午夜零点整'],
      answer: 0,
      explain: '日落前后天空从橙金过渡到深蓝，城市灯光刚亮，天地亮度接近，是城市夜景最佳窗口。',
    },
    {
      id: 'q-city-2',
      prompt: '夜景里想让亮着的招牌和路灯不过曝，常用？',
      options: ['曝光补偿 −0.7 到 −1', '曝光补偿 +2', '把 ISO 拉到 25600'],
      answer: 0,
      explain: '夜景的高光在灯光上，适当负补偿能保住灯光颜色和细节，暗部稍后再提。',
    },
    {
      id: 'q-city-3',
      prompt: '没有三脚架，夜晚想用 1 秒快门，最现实的做法是？',
      options: ['靠桥栏杆/背包稳机 + 2 秒延时，多拍几张挑清楚的', '手持 1 秒直接拍', '把光圈开到 f/1.4'],
      answer: 0,
      explain: '1 秒手持几乎必糊；借助稳固支撑和延时减少抖动，拍多张提高成功率。更长曝光需要三脚架。',
    },
    {
      id: 'q-city-4',
      prompt: '城市风光加入“前景”的主要作用是？',
      options: ['让画面有层次和纵深，引导视线', '让照片文件更大', '为了让天空过曝'],
      answer: 0,
      explain: '前景、中景、远景形成层次，画面更有纵深；栏杆、水面、路面线条都是常用前景。',
    },
  ],
  fieldGuide: [
    {
      topic: '城市风光与夜景',
      rows: [
        ['最佳时间', '日落前 20 分钟到日落后 40 分钟（蓝调时刻），雨后有倒影'],
        ['起点参数', 'A 挡 f/8 · ISO 100–400 · 曝光补偿 −0.7 到 −1 · 2 秒延时'],
        ['构图', '前景（栏杆/水面/路面）+ 中景建筑 + 天空 1/3；加入人或伞'],
        ['慢门', '1/30 以下靠稳；1–2 秒靠栏杆+延时；更长要三脚架'],
        ['安全', '不翻越栏杆、不站车道，夜间注意随身物品'],
      ],
    },
  ],
};
