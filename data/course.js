// 课程阶段。顺序固定，进度弹性。
export const STAGES = Object.freeze([
  Object.freeze({ id: 0, title: '开篇', subtitle: '眼力与相机' }),
  Object.freeze({ id: 1, title: '相机与曝光', subtitle: '先信屏幕，再懂原理' }),
  Object.freeze({ id: 2, title: '镜头与对焦', subtitle: '镜头是一扇窗' }),
  Object.freeze({ id: 3, title: '光与色彩', subtitle: '光像水' }),
  Object.freeze({ id: 4, title: '影调与后期', subtitle: '后期是暗房' }),
  Object.freeze({ id: 5, title: '类型实战', subtitle: '街头 · 建筑 · 城市风光 · 静物 · 纪实' }),
  Object.freeze({ id: 6, title: '项目', subtitle: '办一个小展览：8–12 张加 200 字，做成一本小册子' }),
]);

export const stageTitle = (stageId) => {
  const s = STAGES.find((x) => x.id === stageId);
  return s ? s.title : '未分类';
};
