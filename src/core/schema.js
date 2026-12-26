// 课文数据的校验。`npm test` 会给每一课跑一遍，不通过就不要提交。
// 这里只查结构和引用，不查内容写得好不好。纯函数，Node 和浏览器都能跑。

export const LESSON_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const QUESTION_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SECTION_TYPES = Object.freeze(['question', 'prose', 'figure', 'widget', 'keyidea', 'assignment', 'quiz', 'table']);
// 段落的“角色”（可省略）：标出三条副线和阶段收尾课里的段落，让它们能被程序检查（D-46，docs/STAGES-2-6.md 3.4）
export const SECTION_ROLES = Object.freeze(['sideline-a', 'sideline-b', 'history', 'review']);
export const STATUSES = Object.freeze(['draft', 'ready']);

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isPositive = (v) => typeof v === 'number' && v > 0;
const isId = (v) => typeof v === 'string' && QUESTION_ID.test(v);
const isAssetPath = (v) => typeof v === 'string' && /^(figures|scenes|manual)\/[^\s]+\.(jpe?g|png|webp)$/i.test(v) && !v.includes('..');

/**
 * 校验一课，返回错误信息数组；空数组表示合法。
 * opts.glossary    术语表（查 {{术语}} 引用）
 * opts.lessons     全部课文的对象（查前置课和题目 id 是否重复）
 * opts.assetExists (rel) => boolean（status 为 ready 的课文，引用的图片必须真的存在）
 */
export function validateLesson(lesson, opts = {}) {
  const { glossary = null, lessons = null, assetExists = null } = opts;
  const errors = [];
  const bad = (m) => errors.push(`${lesson && lesson.id ? lesson.id : '(无 id)'}: ${m}`);

  if (!isObj(lesson)) return ['(不是对象)'];
  if (!isId(lesson.id)) bad('id 只能是小写字母、数字和连字符');
  if (!Number.isInteger(lesson.stage) || lesson.stage < 0) bad('stage 必须是不小于 0 的整数');
  if (!Number.isInteger(lesson.order) || lesson.order < 1) bad('order 必须是正整数');
  if (!isText(lesson.title)) bad('title 不能为空');
  if (!STATUSES.includes(lesson.status)) bad(`status 只能是 ${STATUSES.join(' 或 ')}`);
  if (!isPositive(lesson.durationMin)) bad('durationMin 必须是正数');

  if (!Array.isArray(lesson.prereq)) bad('prereq 必须是数组（没有前置课就写空数组）');
  else {
    if (lesson.prereq.includes(lesson.id)) bad('prereq 不能写自己');
    if (lessons) for (const p of lesson.prereq) if (!lessons[p]) bad(`prereq 指向不存在的课: ${p}`);
  }

  const questions = Array.isArray(lesson.questions) ? lesson.questions : [];
  const questionIds = new Set(questions.map((q) => q && q.id));
  if (lessons && lessons[lesson.id] === lesson) {
    for (const q of questions) {
      const elsewhere = Object.values(lessons).some((l) => l !== lesson && (l.questions || []).some((x) => x.id === q.id));
      if (elsewhere) bad(`题目 id 和别的课重复: ${q.id}`);
    }
  }

  const widgetIds = new Set();
  if (!Array.isArray(lesson.sections) || !lesson.sections.length) bad('sections 不能为空');
  else {
    lesson.sections.forEach((s, i) => {
      const at = `第 ${i + 1} 段（${s && s.type}）`;
      if (!isObj(s)) return bad(`${at} 不是对象`);
      if (!SECTION_TYPES.includes(s.type)) return bad(`${at} 未知的段落类型`);
      if (s.role != null && !SECTION_ROLES.includes(s.role)) bad(`${at} role 只能是 ${SECTION_ROLES.join(' / ')}`);
      switch (s.type) {
        case 'question':
          if (!isText(s.prompt)) bad(`${at} 缺 prompt`);
          if (!Array.isArray(s.options) || s.options.length < 2 || !s.options.every(isText)) bad(`${at} options 至少两项，且都不能为空`);
          if (!Number.isInteger(s.answer) || s.answer < 0 || s.answer >= (s.options || []).length) bad(`${at} answer 超出范围`);
          if (!isText(s.reveal)) bad(`${at} 缺 reveal`);
          break;
        case 'prose':
          if (!isText(s.html)) bad(`${at} 缺 html`);
          break;
        case 'figure':
          if (!isAssetPath(s.src)) bad(`${at} src 必须是 figures/、scenes/ 或 manual/ 下的图片路径`);
          if (!isText(s.alt)) bad(`${at} 缺 alt`);
          if (s.caption != null && !isText(s.caption)) bad(`${at} caption 必须是非空文字`);
          break;
        case 'widget':
          if (!isId(s.id)) bad(`${at} 缺 id（小写字母、数字、连字符）`);
          else if (widgetIds.has(s.id)) bad(`${at} 组件 id 重复: ${s.id}`);
          else widgetIds.add(s.id);
          if (!isId(s.widget)) bad(`${at} 缺 widget 类型`);
          if (!isObj(s.config)) bad(`${at} 缺 config（没有配置就写空对象）`);
          break;
        case 'keyidea':
          if (!isText(s.text)) bad(`${at} 缺 text`);
          break;
        case 'assignment': {
          const c = s.card;
          if (!isObj(c)) return bad(`${at} 缺 card`);
          if (!isText(c.goal)) bad(`${at} 缺 goal`);
          if (!Array.isArray(c.constraints) || !c.constraints.every(isText)) bad(`${at} constraints 必须是文字数组`);
          if (!isPositive(c.shots)) bad(`${at} shots 必须是正数`);
          if (!isText(c.spot)) bad(`${at} 缺 spot`);
          if (!isPositive(c.minutes)) bad(`${at} minutes 必须是正数`);
          if (!Array.isArray(c.checklist) || !c.checklist.length || !c.checklist.every(isText)) bad(`${at} checklist 至少一项`);
          break;
        }
        case 'quiz':
          if (!Array.isArray(s.ids) || !s.ids.length) bad(`${at} ids 至少一道题`);
          else for (const id of s.ids) if (!questionIds.has(id)) bad(`${at} 引用了本课没有的题目: ${id}`);
          if (s.review != null && (!Number.isInteger(s.review) || s.review < 0)) bad(`${at} review 必须是不小于 0 的整数`);
          break;
        case 'table':
          if (s.caption != null && !isText(s.caption)) bad(`${at} caption 必须是非空文字`);
          if (s.head != null && (!Array.isArray(s.head) || !s.head.every(isText))) bad(`${at} head 必须是文字数组`);
          if (!Array.isArray(s.rows) || !s.rows.length) bad(`${at} rows 至少一行`);
          else if (s.head) {
            if (!s.rows.every((r) => Array.isArray(r) && r.length === s.head.length)) bad(`${at} 每行的格数要和 head 一样`);
          } else if (!s.rows.every((r) => Array.isArray(r))) bad(`${at} rows 的每一行必须是数组`);
          break;
      }
    });
  }

  for (const q of questions) {
    if (!isObj(q)) return bad('questions 里有不是对象的项目');
    const at = `题目 ${q.id || '(无 id)'}`;
    if (!isId(q.id)) bad(`${at} 的 id 只能是小写字母、数字、连字符`);
    if (!isText(q.prompt)) bad(`${at} 缺 prompt`);
    if (!Array.isArray(q.options) || q.options.length < 2 || !q.options.every(isText)) bad(`${at} options 至少两项`);
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options || []).length) bad(`${at} answer 超出范围`);
    if (!isText(q.explain)) bad(`${at} 缺 explain`);
  }

  if (lesson.fieldGuide != null) {
    if (!Array.isArray(lesson.fieldGuide)) bad('fieldGuide 必须是数组');
    else {
      lesson.fieldGuide.forEach((g, i) => {
        if (!isObj(g) || !isText(g.topic)) return bad(`fieldGuide[${i}] 缺 topic`);
        if (!Array.isArray(g.rows) || !g.rows.length) return bad(`fieldGuide[${i}] rows 至少一行`);
        if (!g.rows.every((r) => Array.isArray(r) && r.length >= 2 && r.every(isText))) bad(`fieldGuide[${i}] 每行至少两格，且都不能为空`);
      });
    }
  }

  if (glossary) {
    for (const id of termIds(lesson)) if (!glossary[id]) bad(`{{${id}}} 不是术语表里的术语`);
  }

  const missing = assetRefs(lesson).filter((ref) => assetExists && !assetExists(ref));
  if (lesson.status === 'ready' && assetExists && missing.length) bad(`图片不存在: ${missing.join('、')}`);

  return errors;
}

/** 课文里引用的图片路径（figure 的 src，以及组件配置里所有叫 src 的字段），去重。 */
export function assetRefs(lesson) {
  const refs = new Set();
  const visit = (v) => {
    if (!isObj(v)) return;
    for (const [k, x] of Object.entries(v)) {
      if (k === 'src' && typeof x === 'string') refs.add(x);
      else if (Array.isArray(x)) x.forEach(visit);
      else visit(x);
    }
  };
  for (const s of lesson.sections || []) {
    if (!isObj(s)) continue;
    if (s.type === 'figure' && typeof s.src === 'string') refs.add(s.src);
    if (s.type === 'widget') visit(s.config);
  }
  return [...refs];
}

/** 课文里用到的术语 id（{{术语}} 写法）。正文、直觉题的解析、小测的解析都算——这三处的术语都会渲染成可点的词。 */
export function termIds(lesson) {
  const ids = new Set();
  const collect = (text) => {
    if (typeof text !== 'string') return;
    for (const m of text.matchAll(/\{\{([a-z0-9-]+)\}\}/g)) ids.add(m[1]);
  };
  for (const s of lesson.sections || []) {
    if (!isObj(s)) continue;
    if (s.type === 'prose') collect(s.html);
    if (s.type === 'question') collect(s.reveal);
  }
  for (const q of lesson.questions || []) if (isObj(q)) collect(q.explain);
  return ids;
}
