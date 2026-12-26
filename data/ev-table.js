// 常见场景的亮度（EV100：ISO 100 口径下的曝光值，取整）。
// 课程里所有“这个场景有多亮”的判断都以这张表为准，不要在各处自己编数字。
// 依据是阳光十六法则一类的传统估算，够用，但只是量级。
export const EV_TABLE = Object.freeze([
  Object.freeze({ id: 'sunnyNoon', ev100: 15, name: '晴天正午', example: '阳光直射的街道，天空无云' }),
  Object.freeze({ id: 'overcast', ev100: 12, name: '阴天', example: '云层均匀，地面没有影子' }),
  Object.freeze({ id: 'goldenHour', ev100: 11, name: '日出后、日落前一小时', example: '低角度的暖光，影子很长' }),
  Object.freeze({ id: 'blueHour', ev100: 8, name: '蓝调时刻', example: '太阳刚落，天空还亮，路灯已亮' }),
  Object.freeze({ id: 'indoorWindow', ev100: 8, name: '室内窗边', example: '白天靠窗，不另开灯' }),
  Object.freeze({ id: 'indoorLamp', ev100: 6, name: '室内灯光', example: '普通家用照明' }),
  Object.freeze({ id: 'nightStreet', ev100: 4, name: '夜景街头', example: '有路灯和店铺灯' }),
]);

export function ev100Of(id) {
  const e = EV_TABLE.find((x) => x.id === id);
  if (!e) throw new Error('未知场景: ' + id);
  return e.ev100;
}
