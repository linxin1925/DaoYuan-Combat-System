/**
 * 固定组织初始最高负责人。
 *
 * 这里只收录世界书明确写出的初始事实，用于新变量尚未建立或为空时的
 * 只读兜底。聊天内正式发生的人事变动一律由 `宗门.人员架构` 覆盖。
 */
export const fixedLeadershipByName = new Map(Object.entries({
  广寒宫: { name: '瑶汐', role: '宗主', members: [
    { name: '林雪', role: '圣女' },
    { name: '苏沐雪', role: '执法长老' },
  ] },
  太阳神宫: { name: '炎帝', role: '宗主', members: [
    { name: '曦和', role: '神女' },
    { name: '烈阳', role: '长老' },
  ] },
  蜀山剑门: { name: '白薇', role: '宗主', members: [
    { name: '苏清雪', role: '圣女' },
    { name: '叶冰', role: '传功长老' },
    { name: '姜梦', role: '无我峰峰主' },
  ] },
  血神宫: { name: '绯月', role: '宫主', members: [
    { name: '秦心', role: '圣女' },
    { name: '构军', role: '长老' },
  ] },
  万魂殿: { name: '秦浅月', role: '魂主', members: [
    { name: '幽梦', role: '圣魂女' },
    { name: '噬魂', role: '长老' },
  ] },
  合欢宗: { name: '天妤', role: '宗主', members: [
    { name: '红绡', role: '圣女' },
    { name: '林欣', role: '长老' },
    { name: '璃宫花火', role: '长老' },
  ] },
  尸魔宗: { name: '幽悦', role: '宗主', members: [
    { name: '凌月', role: '圣女' },
    { name: '阴罗', role: '大长老' },
    { name: '晚絮', role: '执法长老' },
  ] },
  昆仑道门: { name: '玄虚', role: '掌教', members: [
    { name: '陆雪琪', role: '圣女' },
    { name: '云舒窈', role: '外交长老' },
  ] },
  万法宗: { name: '许千寻', role: '宗主', members: [
    { name: '玄清', role: '传法大长老' },
    { name: '嫣雨烟', role: '圣女' },
  ] },
  星道宗: { name: '星宿', role: '宗主', members: [
    { name: '凤灵儿', role: '圣女' },
  ] },
  大雷音寺: { name: '慧空', role: '方丈', members: [
    { name: '般若', role: '佛女' },
    { name: '广慧', role: '戒律首座' },
  ] },
  湮丹宗: { name: '林寒绾', role: '宗主', members: [
    { name: '朱离', role: '圣女' },
    { name: '晏青', role: '宗主亲传' },
  ] },
  灵墟宗: { name: '阳宇', role: '宗主' },
  青玉宗: { name: '玄璃', role: '宗主' },
  符韵门: { name: '元容', role: '宗主', members: [
    { name: '黑姬结灯', role: '圣女' },
  ] },
  阵天宗: { name: '乔梦玉', role: '宗主', members: [
    { name: '白祈昼', role: '长老' },
  ] },
  桃花宗: { name: '桃幽', role: '宗主', members: [
    { name: '颜小落', role: '长老' },
    { name: '桃夭诺', role: '圣女' },
  ] },
  大周仙朝: { name: '姬昊天', role: '大帝', members: [
    { name: '阴丽华', role: '太后' },
    { name: '冰凤', role: '帝后' },
    { name: '姬紫月', role: '永宁公主' },
    { name: '李牧', role: '神策军大统领' },
    { name: '侯景', role: '太尉' },
  ] },
  万宝楼: { name: '万金柝', role: '总楼主', members: [
    { name: '万璇玑', role: '大小姐' },
  ] },
  黑金阁: { name: '金玉满', role: '黑金之主', members: [
    { name: '百铃', role: '血面刺客' },
  ] },
  九尾天狐族: { name: '苏千媚', role: '族长', members: [
    { name: '苏琉璃', role: '公主' },
  ] },
  神猿族: { name: '袁战天', role: '族长', members: [
    { name: '袁琪', role: '少主' },
  ] },
  蛟龙一族: { name: '敖凌霜', role: '族长' },
  柳蛇族: { name: '青衣', role: '绛鳞王', members: [
    { name: '青练', role: '王女' },
  ] },
  五色孔雀族: { name: '孔灵月', role: '族长' },
}));
