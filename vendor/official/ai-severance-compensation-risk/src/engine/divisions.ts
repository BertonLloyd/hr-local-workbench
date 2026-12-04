/**
 * 地级行政区名单按 2024 年末民政统计口径：293 个地级市、7 个地区、30 个自治州、3 个盟。
 * 另加 4 个直辖市。不拆到区县和县级市。
 * 省级月平均工资是 2025 年度全口径城镇单位就业人员平均工资（2026 年各地社保缴费基数公告所用月数）。
 * 已与山东省政府公开的年 91,452 元（月 7,621 元）、陕西省人社公开答复月 7,895 元核对；
 * 北京 12,116、上海 12,577 与本工具原有直辖市数字一致。其余省份与两份公开汇总表一致，不是推算值。
 */

export interface ProvinceWage {
  id: string;
  name: string;
  monthlyAverage: number;
}

export const PROVINCE_WAGES: ProvinceWage[] = [
  { id: "hebei", name: "河北", monthlyAverage: 6794 },
  { id: "shanxi", name: "山西", monthlyAverage: 7073 },
  { id: "neimenggu", name: "内蒙古", monthlyAverage: 8430 },
  { id: "liaoning", name: "辽宁", monthlyAverage: 7555 },
  { id: "jilin", name: "吉林", monthlyAverage: 7481.5 },
  { id: "heilongjiang", name: "黑龙江", monthlyAverage: 7705 },
  { id: "jiangsu", name: "江苏", monthlyAverage: 8375 },
  { id: "zhejiang", name: "浙江", monthlyAverage: 8537 },
  { id: "anhui", name: "安徽", monthlyAverage: 7257 },
  { id: "fujian", name: "福建", monthlyAverage: 7631 },
  { id: "jiangxi", name: "江西", monthlyAverage: 6649 },
  { id: "shandong", name: "山东", monthlyAverage: 7621 },
  { id: "henan", name: "河南", monthlyAverage: 6520 },
  { id: "hubei", name: "湖北", monthlyAverage: 7587 },
  { id: "hunan", name: "湖南", monthlyAverage: 6843 },
  { id: "guangdong", name: "广东", monthlyAverage: 9201 },
  { id: "guangxi", name: "广西", monthlyAverage: 7008 },
  { id: "hainan", name: "海南", monthlyAverage: 8254 },
  { id: "sichuan", name: "四川", monthlyAverage: 7831 },
  { id: "guizhou", name: "贵州", monthlyAverage: 7376.75 },
  { id: "yunnan", name: "云南", monthlyAverage: 7339 },
  { id: "xizang", name: "西藏", monthlyAverage: 11954 },
  { id: "shaanxi", name: "陕西", monthlyAverage: 7895 },
  { id: "gansu", name: "甘肃", monthlyAverage: 7542 },
  { id: "qinghai", name: "青海", monthlyAverage: 8888 },
  { id: "ningxia", name: "宁夏", monthlyAverage: 8371 },
  { id: "xinjiang", name: "新疆", monthlyAverage: 8744 },
];

export const PREFECTURES: { provinceId: string; names: string[] }[] = [
  { provinceId: "hebei", names: ["石家庄", "唐山", "秦皇岛", "邯郸", "邢台", "保定", "张家口", "承德", "沧州", "廊坊", "衡水"] },
  { provinceId: "shanxi", names: ["太原", "大同", "阳泉", "长治", "晋城", "朔州", "晋中", "运城", "忻州", "临汾", "吕梁"] },
  { provinceId: "neimenggu", names: ["呼和浩特", "包头", "乌海", "赤峰", "通辽", "鄂尔多斯", "呼伦贝尔", "巴彦淖尔", "乌兰察布", "兴安盟", "锡林郭勒盟", "阿拉善盟"] },
  { provinceId: "liaoning", names: ["沈阳", "大连", "鞍山", "抚顺", "本溪", "丹东", "锦州", "营口", "阜新", "辽阳", "盘锦", "铁岭", "朝阳", "葫芦岛"] },
  { provinceId: "jilin", names: ["长春", "吉林", "四平", "辽源", "通化", "白山", "松原", "白城", "延边朝鲜族自治州"] },
  { provinceId: "heilongjiang", names: ["哈尔滨", "齐齐哈尔", "鸡西", "鹤岗", "双鸭山", "大庆", "伊春", "佳木斯", "七台河", "牡丹江", "黑河", "绥化", "大兴安岭地区"] },
  { provinceId: "jiangsu", names: ["南京", "无锡", "徐州", "常州", "苏州", "南通", "连云港", "淮安", "盐城", "扬州", "镇江", "泰州", "宿迁"] },
  { provinceId: "zhejiang", names: ["杭州", "宁波", "温州", "嘉兴", "湖州", "绍兴", "金华", "衢州", "舟山", "台州", "丽水"] },
  { provinceId: "anhui", names: ["合肥", "芜湖", "蚌埠", "淮南", "马鞍山", "淮北", "铜陵", "安庆", "黄山", "滁州", "阜阳", "宿州", "六安", "亳州", "池州", "宣城"] },
  { provinceId: "fujian", names: ["福州", "厦门", "莆田", "三明", "泉州", "漳州", "南平", "龙岩", "宁德"] },
  { provinceId: "jiangxi", names: ["南昌", "景德镇", "萍乡", "九江", "新余", "鹰潭", "赣州", "吉安", "宜春", "抚州", "上饶"] },
  { provinceId: "shandong", names: ["济南", "青岛", "淄博", "枣庄", "东营", "烟台", "潍坊", "济宁", "泰安", "威海", "日照", "临沂", "德州", "聊城", "滨州", "菏泽"] },
  { provinceId: "henan", names: ["郑州", "开封", "洛阳", "平顶山", "安阳", "鹤壁", "新乡", "焦作", "濮阳", "许昌", "漯河", "三门峡", "南阳", "商丘", "信阳", "周口", "驻马店"] },
  { provinceId: "hubei", names: ["武汉", "黄石", "十堰", "宜昌", "襄阳", "鄂州", "荆门", "孝感", "荆州", "黄冈", "咸宁", "随州", "恩施土家族苗族自治州"] },
  { provinceId: "hunan", names: ["长沙", "株洲", "湘潭", "衡阳", "邵阳", "岳阳", "常德", "张家界", "益阳", "郴州", "永州", "怀化", "娄底", "湘西土家族苗族自治州"] },
  { provinceId: "guangdong", names: ["广州", "韶关", "深圳", "珠海", "汕头", "佛山", "江门", "湛江", "茂名", "肇庆", "惠州", "梅州", "汕尾", "河源", "阳江", "清远", "东莞", "中山", "潮州", "揭阳", "云浮"] },
  { provinceId: "guangxi", names: ["南宁", "柳州", "桂林", "梧州", "北海", "防城港", "钦州", "贵港", "玉林", "百色", "贺州", "河池", "来宾", "崇左"] },
  { provinceId: "hainan", names: ["海口", "三亚", "三沙", "儋州"] },
  { provinceId: "sichuan", names: ["成都", "自贡", "攀枝花", "泸州", "德阳", "绵阳", "广元", "遂宁", "内江", "乐山", "南充", "眉山", "宜宾", "广安", "达州", "雅安", "巴中", "资阳", "阿坝藏族羌族自治州", "甘孜藏族自治州", "凉山彝族自治州"] },
  { provinceId: "guizhou", names: ["贵阳", "六盘水", "遵义", "安顺", "毕节", "铜仁", "黔西南布依族苗族自治州", "黔东南苗族侗族自治州", "黔南布依族苗族自治州"] },
  { provinceId: "yunnan", names: ["昆明", "曲靖", "玉溪", "保山", "昭通", "丽江", "普洱", "临沧", "楚雄彝族自治州", "红河哈尼族彝族自治州", "文山壮族苗族自治州", "西双版纳傣族自治州", "大理白族自治州", "德宏傣族景颇族自治州", "怒江傈僳族自治州", "迪庆藏族自治州"] },
  { provinceId: "xizang", names: ["拉萨", "日喀则", "昌都", "林芝", "山南", "那曲", "阿里地区"] },
  { provinceId: "shaanxi", names: ["西安", "铜川", "宝鸡", "咸阳", "渭南", "延安", "汉中", "榆林", "安康", "商洛"] },
  { provinceId: "gansu", names: ["兰州", "嘉峪关", "金昌", "白银", "天水", "武威", "张掖", "平凉", "酒泉", "庆阳", "定西", "陇南", "临夏回族自治州", "甘南藏族自治州"] },
  { provinceId: "qinghai", names: ["西宁", "海东", "海北藏族自治州", "黄南藏族自治州", "海南藏族自治州", "果洛藏族自治州", "玉树藏族自治州", "海西蒙古族藏族自治州"] },
  { provinceId: "ningxia", names: ["银川", "石嘴山", "吴忠", "固原", "中卫"] },
  { provinceId: "xinjiang", names: ["乌鲁木齐", "克拉玛依", "吐鲁番", "哈密", "昌吉回族自治州", "博尔塔拉蒙古自治州", "巴音郭楞蒙古自治州", "阿克苏地区", "克孜勒苏柯尔克孜自治州", "喀什地区", "和田地区", "伊犁哈萨克自治州", "塔城地区", "阿勒泰地区"] },
];
