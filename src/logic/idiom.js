import { BASE_PINYIN, GENERATED_IDIOMS, GENERATED_POEMS } from './idiom-data.js';
import { SONGCI_POEMS } from './songci-data.js';

export const IDIOM_MODES = {
  easy: {
    seconds: 80,
    target: 700,
    distractors: 0,
    timeBonus: 2,
    allowPoetry: false,
    poetryChance: 0,
    poetryDistractors: 0,
  },
  standard: {
    seconds: 65,
    target: 1200,
    distractors: 2,
    timeBonus: 1,
    allowPoetry: true,
    poetryChance: 0.48,
    poetryDistractors: 3,
  },
};

const BASE_IDIOMS = [
  { word: '画龙点睛', meaning: '在关键处点明要点，让内容一下子生动起来。' },
  { word: '守株待兔', meaning: '死守经验、不知变通，妄想不劳而获。' },
  { word: '亡羊补牢', meaning: '出了问题及时补救，可以防止继续受损失。' },
  { word: '掩耳盗铃', meaning: '自己欺骗自己，以为看不见别人就发现不了。' },
  { word: '刻舟求剑', meaning: '拘泥成法，不懂得根据变化处理问题。' },
  { word: '井底之蛙', meaning: '比喻见识狭窄、眼界有限的人。' },
  { word: '对牛弹琴', meaning: '对不懂道理的人讲道理，白费口舌。' },
  { word: '叶公好龙', meaning: '口头上说爱好，实际上并不真爱好。' },
  { word: '狐假虎威', meaning: '依仗别人的势力来欺压人。' },
  { word: '惊弓之鸟', meaning: '受过惊吓的人，遇到一点动静就非常害怕。' },
  { word: '画蛇添足', meaning: '做了多余的事，反而把事情弄坏。' },
  { word: '自相矛盾', meaning: '说话做事前后抵触，不能自圆其说。' },
  { word: '拔苗助长', meaning: '违反事物发展规律，急于求成反而坏事。' },
  { word: '滥竽充数', meaning: '没有真才实学的人混在行家里面充数。' },
  { word: '买椟还珠', meaning: '没有眼光，取舍不当，把次要的当成主要的。' },
  { word: '塞翁失马', meaning: '坏事在一定条件下可以变成好事。' },
  { word: '愚公移山', meaning: '只要有毅力、肯下苦功，就能做成难事。' },
  { word: '精卫填海', meaning: '意志坚决，不畏艰难，坚持到底。' },
  { word: '卧薪尝胆', meaning: '刻苦自励、发奋图强，等待机会。' },
  { word: '破釜沉舟', meaning: '下定决心，不顾一切干到底。' },
  { word: '闻鸡起舞', meaning: '有志之士及时奋发努力。' },
  { word: '悬梁刺股', meaning: '形容读书学习非常刻苦。' },
  { word: '程门立雪', meaning: '尊师重道，恭敬地向老师求教。' },
  { word: '负荆请罪', meaning: '主动向人认错，诚恳地请求责罚。' },
  { word: '完璧归赵', meaning: '把原物完好无损地归还本人。' },
  { word: '纸上谈兵', meaning: '空谈理论，不能解决实际问题。' },
  { word: '草木皆兵', meaning: '人在惊慌时，觉得一草一木都像敌兵。' },
  { word: '四面楚歌', meaning: '陷入四面受敌、孤立无援的境地。' },
  { word: '卧虎藏龙', meaning: '隐藏着没有被发现的人才。' },
  { word: '水落石出', meaning: '事情经过澄清，真相完全显露出来。' },
  { word: '胸有成竹', meaning: '做事之前已经有了通盘的考虑。' },
  { word: '雪中送炭', meaning: '在别人最需要帮助的时候伸出援手。' },
  { word: '锦上添花', meaning: '在美好的基础上，再增添美好。' },
  { word: '雨后春笋', meaning: '新事物迅速而大量地涌现出来。' },
  { word: '滴水穿石', meaning: '有恒心、不断努力，事情就能成功。' },
  { word: '一鸣惊人', meaning: '平时不显山露水，一下子做出惊人的成绩。' },
  { word: '三顾茅庐', meaning: '诚心诚意，一再邀请、拜访有才能的人。' },
  { word: '入木三分', meaning: '形容书法有力，也比喻议论深刻。' },
  { word: '车水马龙', meaning: '车马往来不绝，形容繁华热闹的景象。' },
  { word: '心花怒放', meaning: '心里高兴得像花儿开放一样。' },
  { word: '五颜六色', meaning: '形容色彩复杂或花样繁多。' },
  { word: '七上八下', meaning: '形容心里慌乱、忐忑不安。' },
  { word: '九牛一毛', meaning: '极大数量里极微小的一部分，微不足道。' },
  { word: '一箭双雕', meaning: '做一件事，同时达到两个目的。' },
  { word: '半途而废', meaning: '做事没有恒心，做到一半就放弃。' },
  { word: '熟能生巧', meaning: '熟练之后，就能找到窍门、做得更好。' },
  { word: '异口同声', meaning: '大家说的话完全一样。' },
  { word: '鸦雀无声', meaning: '形容非常安静，连一点声音也没有。' },
  { word: '惊天动地', meaning: '声音特别响亮，也形容事业非常伟大。' },
  { word: '山清水秀', meaning: '形容风景优美，山水清丽。' },
  { word: '鸟语花香', meaning: '鸟儿鸣叫、花儿飘香，形容春天美好的景象。' },
  { word: '风和日丽', meaning: '微风和煦，阳光明丽，天气很好。' },
  { word: '秋高气爽', meaning: '秋天天空晴朗，空气清爽。' },
  { word: '万紫千红', meaning: '百花齐放，色彩艳丽，也比喻事物丰富多彩。' },
  { word: '生机勃勃', meaning: '充满生命力，显得非常有活力。' },
  { word: '兴高采烈', meaning: '兴致很高，精神饱满而愉快。' },
  { word: '津津有味', meaning: '形容兴趣很浓厚，或吃得很有味道。' },
  { word: '目不转睛', meaning: '注意力集中，看得非常出神。' },
  { word: '全神贯注', meaning: '全部精神都集中在一点上。' },
  { word: '废寝忘食', meaning: '顾不上睡觉和吃饭，形容非常专心努力。' },
  { word: '夜以继日', meaning: '日夜不停，形容连续不断地努力。' },
  { word: '争分夺秒', meaning: '一分一秒都不放过，抓紧时间。' },
  { word: '助人为乐', meaning: '把帮助别人当作一件快乐的事。' },
  { word: '同心协力', meaning: '团结一致，共同努力。' },
  { word: '迎刃而解', meaning: '主要问题解决了，其他问题就容易解决。' },
  { word: '举一反三', meaning: '从一件事类推，知道许多同类的事。' },
  { word: '融会贯通', meaning: '把各方面知识融合起来，得到全面透彻的理解。' },
  { word: '循序渐进', meaning: '按照一定步骤逐渐深入或提高。' },
  { word: '温故知新', meaning: '温习旧知识，得到新的理解和体会。' },
  { word: '学无止境', meaning: '学问没有尽头，要不断学习。' },
  { word: '博览群书', meaning: '广泛地阅读各种各样的书。' },
  { word: '见多识广', meaning: '见过的多，知道的广。' },
  { word: '迫不及待', meaning: '急迫得不能再等待。' },
  { word: '恍然大悟', meaning: '一下子明白过来。' },
  { word: '无可奈何', meaning: '感到没有办法，只能这样了。' },
  { word: '引人入胜', meaning: '把人带入美妙的境地，形容非常吸引人。' },
  { word: '栩栩如生', meaning: '艺术形象非常逼真，像活的一样。' },
  { word: '巧夺天工', meaning: '人工的精巧胜过天然，形容技艺高超。' },
  { word: '美不胜收', meaning: '美好的东西太多，一时看不过来。' },
  { word: '流连忘返', meaning: '留恋不止，舍不得离开。' },
  { word: '心旷神怡', meaning: '心情舒畅，精神愉快。' },
  { word: '赏心悦目', meaning: '看到美好的景物，心情变得舒畅。' },
  { word: '独一无二', meaning: '没有相同的，也没有可以相比的。' },
  { word: '千姿百态', meaning: '形容姿态多种多样，各不相同。' },
  { word: '五彩缤纷', meaning: '色彩繁多而艳丽。' },
  { word: '眼花缭乱', meaning: '看到复杂纷繁的东西而感到迷乱。' },
  { word: '络绎不绝', meaning: '行人车马来来往往，接连不断。' },
  { word: '川流不息', meaning: '行人车马像水流一样连续不断。' },
  { word: '人山人海', meaning: '形容聚集的人非常多。' },
  { word: '其乐融融', meaning: '十分欢乐、和睦的样子。' },
  { word: '得心应手', meaning: '心里怎么想，手就能怎么做，形容运用自如。' },
  { word: '妙手回春', meaning: '称赞医生医术高明，能把重病治好。' },
  { word: '对症下药', meaning: '针对具体问题，采取有效的解决办法。' },
  { word: '龙马精神', meaning: '形容精神旺盛、充满活力。' },
  { word: '生龙活虎', meaning: '像龙虎一样有生气，形容活泼矫健。' },
  { word: '朝气蓬勃', meaning: '充满了生命力和活力。' },
  { word: '斗志昂扬', meaning: '战斗意志旺盛，精神振奋。' },
  { word: '一往无前', meaning: '不怕困难，勇敢地一直向前。' },
  { word: '锲而不舍', meaning: '不停地雕刻，比喻有恒心、有毅力。' },
  { word: '持之以恒', meaning: '长久地坚持下去。' },
  { word: '勇往直前', meaning: '勇敢地一直向前进。' },
  { word: '百折不挠', meaning: '无论受多少挫折，都不退缩。' },
  { word: '再接再厉', meaning: '一次又一次地继续努力。' },
  { word: '蒸蒸日上', meaning: '形容事业一天天向上发展。' },
  { word: '欣欣向荣', meaning: '形容事业蓬勃发展、兴旺昌盛。' },
  { word: '一帆风顺', meaning: '比喻非常顺利，没有任何阻碍。' },
  { word: '马到成功', meaning: '形容事情刚开始就取得成功。' },
  { word: '心想事成', meaning: '心里想的事情都能实现。' },
  { word: '万事如意', meaning: '一切事情都符合心意。' },
  { word: '岁岁平安', meaning: '每一年都平安无事。' },
  { word: '团团圆圆', meaning: '家人团聚，幸福美满。' },
  { word: '国泰民安', meaning: '国家太平，人民安乐。' },
  { word: '风调雨顺', meaning: '风雨适合农时，年景好。' },
  { word: '五谷丰登', meaning: '指年成好，粮食丰收。' },
  { word: '步步高升', meaning: '职位不断上升，或成绩不断提高。' },
  { word: '前程似锦', meaning: '前途像锦绣一样美好。' },
  { word: '大展宏图', meaning: '大规模地实施宏伟的计划。' },
  { word: '功成名就', meaning: '功业建立了，名声也有了。' },
  { word: '金榜题名', meaning: '考试被录取，榜上有名。' },
  { word: '学富五车', meaning: '读书很多，学问很大。' },
  { word: '才高八斗', meaning: '形容文才非常高。' },
  { word: '出口成章', meaning: '文思敏捷，说出话来就像一篇文章。' },
  { word: '妙笔生花', meaning: '比喻写作能力大有进步，文章写得很精彩。' },
  { word: '字字珠玑', meaning: '说话或写文章，每个字都很优美。' },
  { word: '发人深省', meaning: '启发人深刻思考，有所醒悟。' },
  { word: '耐人寻味', meaning: '意味深长，值得仔细体会琢磨。' },
  { word: '回味无穷', meaning: '事后越想越觉得意味深长。' },
  { word: '赞不绝口', meaning: '不住口地称赞，形容非常赞赏。' },
  { word: '拍案叫绝', meaning: '拍着桌子叫好，形容非常赞赏。' },
  { word: '唇亡齿寒', meaning: '嘴唇没了，牙齿就会感到寒冷；比喻关系密切，利害相关。' },
  { word: '杯弓蛇影', meaning: '把杯中的弓影当成蛇，比喻疑神疑鬼，自相惊扰。' },
  { word: '邯郸学步', meaning: '比喻模仿别人不成，反而失去了原有的本领。' },
  { word: '南辕北辙', meaning: '想往南却驾车向北，比喻行动和目的相反。' },
  { word: '杞人忧天', meaning: '比喻不必要的忧虑。' },
  { word: '盲人摸象', meaning: '比喻只凭片面了解就下结论。' },
  { word: '鹬蚌相争', meaning: '比喻双方争执不下，两败俱伤，让第三者得利。' },
  { word: '螳臂当车', meaning: '比喻不自量力，去做做不到的事。' },
  { word: '鹤立鸡群', meaning: '比喻一个人的仪表或才能在周围人中显得很突出。' },
  { word: '一叶障目', meaning: '一片树叶挡住眼睛，比喻被局部现象迷惑，看不到全局。' },
  { word: '一鼓作气', meaning: '比喻趁劲头大的时候一口气把事情做完。' },
  { word: '一诺千金', meaning: '一句诺言价值千金，形容说话算数，非常讲信用。' },
  { word: '一窍不通', meaning: '比喻一点也不懂。' },
  { word: '一丝不苟', meaning: '形容做事认真细致，一点不马虎。' },
  { word: '一视同仁', meaning: '对人同样看待，不分厚薄。' },
  { word: '一如既往', meaning: '跟从前完全一样。' },
  { word: '一衣带水', meaning: '像一条衣带那样窄的水面，形容距离很近。' },
  { word: '一意孤行', meaning: '不听劝告，固执地按照自己的意思行事。' },
  { word: '一清二楚', meaning: '形容十分清楚明白。' },
  { word: '一针见血', meaning: '比喻说话简短而切中要害。' },
  { word: '一板一眼', meaning: '形容说话做事有条理、合规矩，也形容拘谨。' },
  { word: '一心一意', meaning: '形容专心专意，没有别的念头。' },
  { word: '一马当先', meaning: '形容领先，带头。' },
  { word: '一飞冲天', meaning: '比喻平时没有特殊表现，一下子做出惊人成绩。' },
  { word: '一挥而就', meaning: '形容才思敏捷，写字、作文或画画很快完成。' },
  { word: '一蹴而就', meaning: '比喻事情轻而易举，一下子就成功。' },
  { word: '一劳永逸', meaning: '辛苦一次，把事情办好，以后就不再费事了。' },
  { word: '一知半解', meaning: '知道得不全面，理解得不透彻。' },
  { word: '一唱一和', meaning: '比喻互相配合，互相呼应，多含贬义。' },
  { word: '一脉相承', meaning: '从同一血统或派别世代相传下来。' },
  { word: '一网打尽', meaning: '比喻全部抓住或彻底肃清。' },
  { word: '一贫如洗', meaning: '形容穷得一无所有。' },
  { word: '一触即发', meaning: '比喻事态十分紧张，马上就会发生严重的事情。' },
  { word: '一蹶不振', meaning: '受到挫折后，再也振作不起来。' },
  { word: '一曝十寒', meaning: '比喻学习或工作一时勤奋，一时又懒散，没有恒心。' },
  { word: '一叶知秋', meaning: '看见一片落叶就知道秋天来临；比喻通过个别迹象推断整体趋势。' },
  { word: '一马平川', meaning: '形容地势平坦开阔。' },
  { word: '一目了然', meaning: '一眼就能看清楚。' },
  { word: '一举两得', meaning: '做一件事得到两方面的好处。' },
  { word: '一目十行', meaning: '看书很快，一眼能看十行。' },
  { word: '一言为定', meaning: '一句话说定，不再更改。' },
  { word: '一言难尽', meaning: '形容事情复杂，难以用一句话说清楚。' },
  { word: '一言九鼎', meaning: '一句话抵得上九鼎重，形容说话很有分量。' },
  { word: '一草一木', meaning: '一棵草一棵树，比喻极平凡的东西。' },
  { word: '一朝一夕', meaning: '一个早晨或一个晚上，形容很短的时间。' },
  { word: '一砖一瓦', meaning: '比喻微小的东西，也比喻建设事业。' },
  { word: '一五一十', meaning: '形容叙述得清楚有序。' },
  { word: '一字千金', meaning: '一个字价值千金，形容文辞精妙。' },
  { word: '一字不苟', meaning: '形容写字、作文等认真，一点不马虎。' },
  { word: '一字之师', meaning: '改正一个字的老师。' },
  { word: '一败涂地', meaning: '形容失败到不可收拾的地步。' },
  { word: '一臂之力', meaning: '指一部分力量或不大的帮助。' },
  { word: '一表人才', meaning: '形容人容貌端正，仪表堂堂。' },
  { word: '一波三折', meaning: '比喻事情进行中遇到很多波折。' },
  { word: '一步登天', meaning: '比喻一下子达到极高的境界或程度。' },
  { word: '一尘不染', meaning: '形容环境非常清洁，也比喻人品纯洁。' },
  { word: '一成不变', meaning: '一经形成，永不改变。' },
  { word: '一筹莫展', meaning: '一点计策也施展不出，一点办法也想不出来。' },
  { word: '一概而论', meaning: '不加区别，用同一标准来对待或处理。' },
  { word: '一干二净', meaning: '形容非常干净，也形容一点也不剩。' },
];

const BASE_POEMS = [
  { title: '静夜思', author: '李白', lines: ['床前明月光', '疑是地上霜', '举头望明月', '低头思故乡'] },
  { title: '春晓', author: '孟浩然', lines: ['春眠不觉晓', '处处闻啼鸟', '夜来风雨声', '花落知多少'] },
  { title: '登鹳雀楼', author: '王之涣', lines: ['白日依山尽', '黄河入海流', '欲穷千里目', '更上一层楼'] },
  { title: '悯农', author: '李绅', lines: ['锄禾日当午', '汗滴禾下土', '谁知盘中餐', '粒粒皆辛苦'] },
  { title: '江雪', author: '柳宗元', lines: ['千山鸟飞绝', '万径人踪灭', '孤舟蓑笠翁', '独钓寒江雪'] },
  { title: '鹿柴', author: '王维', lines: ['空山不见人', '但闻人语响', '返景入深林', '复照青苔上'] },
  { title: '相思', author: '王维', lines: ['红豆生南国', '春来发几枝', '愿君多采撷', '此物最相思'] },
  { title: '送元二使安西', author: '王维', lines: ['渭城朝雨浥轻尘', '客舍青青柳色新', '劝君更尽一杯酒', '西出阳关无故人'] },
  { title: '九月九日忆山东兄弟', author: '王维', lines: ['独在异乡为异客', '每逢佳节倍思亲', '遥知兄弟登高处', '遍插茱萸少一人'] },
  { title: '早发白帝城', author: '李白', lines: ['朝辞白帝彩云间', '千里江陵一日还', '两岸猿声啼不住', '轻舟已过万重山'] },
  { title: '望庐山瀑布', author: '李白', lines: ['日照香炉生紫烟', '遥看瀑布挂前川', '飞流直下三千尺', '疑是银河落九天'] },
  { title: '赠汪伦', author: '李白', lines: ['李白乘舟将欲行', '忽闻岸上踏歌声', '桃花潭水深千尺', '不及汪伦送我情'] },
  { title: '黄鹤楼送孟浩然之广陵', author: '李白', lines: ['故人西辞黄鹤楼', '烟花三月下扬州', '孤帆远影碧空尽', '唯见长江天际流'] },
  { title: '望天门山', author: '李白', lines: ['天门中断楚江开', '碧水东流至此回', '两岸青山相对出', '孤帆一片日边来'] },
  { title: '绝句', author: '杜甫', lines: ['两个黄鹂鸣翠柳', '一行白鹭上青天', '窗含西岭千秋雪', '门泊东吴万里船'] },
  { title: '春夜喜雨', author: '杜甫', lines: ['好雨知时节', '当春乃发生', '随风潜入夜', '润物细无声', '野径云俱黑', '江船火独明', '晓看红湿处', '花重锦官城'] },
  { title: '春望', author: '杜甫', lines: ['国破山河在', '城春草木深', '感时花溅泪', '恨别鸟惊心', '烽火连三月', '家书抵万金', '白头搔更短', '浑欲不胜簪'] },
  { title: '山行', author: '杜牧', lines: ['远上寒山石径斜', '白云生处有人家', '停车坐爱枫林晚', '霜叶红于二月花'] },
  { title: '清明', author: '杜牧', lines: ['清明时节雨纷纷', '路上行人欲断魂', '借问酒家何处有', '牧童遥指杏花村'] },
  { title: '江南春', author: '杜牧', lines: ['千里莺啼绿映红', '水村山郭酒旗风', '南朝四百八十寺', '多少楼台烟雨中'] },
  { title: '泊船瓜洲', author: '王安石', lines: ['京口瓜洲一水间', '钟山只隔数重山', '春风又绿江南岸', '明月何时照我还'] },
  { title: '元日', author: '王安石', lines: ['爆竹声中一岁除', '春风送暖入屠苏', '千门万户曈曈日', '总把新桃换旧符'] },
  { title: '梅花', author: '王安石', lines: ['墙角数枝梅', '凌寒独自开', '遥知不是雪', '为有暗香来'] },
  { title: '游子吟', author: '孟郊', lines: ['慈母手中线', '游子身上衣', '临行密密缝', '意恐迟迟归', '谁言寸草心', '报得三春晖'] },
  { title: '题西林壁', author: '苏轼', lines: ['横看成岭侧成峰', '远近高低各不同', '不识庐山真面目', '只缘身在此山中'] },
  { title: '饮湖上初晴后雨', author: '苏轼', lines: ['水光潋滟晴方好', '山色空蒙雨亦奇', '欲把西湖比西子', '淡妆浓抹总相宜'] },
  { title: '惠崇春江晚景', author: '苏轼', lines: ['竹外桃花三两枝', '春江水暖鸭先知', '蒌蒿满地芦芽短', '正是河豚欲上时'] },
  { title: '小池', author: '杨万里', lines: ['泉眼无声惜细流', '树阴照水爱晴柔', '小荷才露尖尖角', '早有蜻蜓立上头'] },
  { title: '晓出净慈寺送林子方', author: '杨万里', lines: ['毕竟西湖六月中', '风光不与四时同', '接天莲叶无穷碧', '映日荷花别样红'] },
  { title: '石灰吟', author: '于谦', lines: ['千锤万凿出深山', '烈火焚烧若等闲', '粉骨碎身浑不怕', '要留清白在人间'] },
  { title: '竹石', author: '郑燮', lines: ['咬定青山不放松', '立根原在破岩中', '千磨万击还坚劲', '任尔东西南北风'] },
  { title: '七步诗', author: '曹植', lines: ['煮豆燃豆萁', '豆在釜中泣', '本是同根生', '相煎何太急'] },
  { title: '墨梅', author: '王冕', lines: ['我家洗砚池头树', '朵朵花开淡墨痕', '不要人夸好颜色', '只留清气满乾坤'] },
  { title: '村居', author: '高鼎', lines: ['草长莺飞二月天', '拂堤杨柳醉春烟', '儿童散学归来早', '忙趁东风放纸鸢'] },
  { title: '望岳', author: '杜甫', lines: ['岱宗夫如何', '齐鲁青未了', '造化钟神秀', '阴阳割昏晓', '荡胸生曾云', '决眦入归鸟', '会当凌绝顶', '一览众山小'] },
];

// Hand-written classics come first; generated entries add the long tail.
const baseWords = new Set(BASE_IDIOMS.map((item) => item.word));
export const IDIOMS = [
  ...BASE_IDIOMS.map((item) => ({ ...item, ...(BASE_PINYIN[item.word] ? { pinyin: BASE_PINYIN[item.word] } : {}) })),
  ...GENERATED_IDIOMS.filter((item) => !baseWords.has(item.word)),
];

const basePoemSignatures = new Set(BASE_POEMS.map((poem) => poem.lines.join('|')));
export const POEMS = [
  ...BASE_POEMS,
  ...SONGCI_POEMS,
  ...GENERATED_POEMS.filter((poem) => !basePoemSignatures.has(poem.lines.join('|'))),
];

export const IDIOM_CHARACTER_POOL = [
  ...new Set([
    ...IDIOMS.flatMap((item) => [...item.word]),
    ...POEMS.flatMap((poem) => poem.lines.flatMap((line) => [...line])),
  ]),
];

export function shuffleIdiomItems(items, rng = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function idiomModeConfig(mode) {
  return IDIOM_MODES[mode] || IDIOM_MODES.easy;
}

export function shouldPickIdiomPoetry(mode, roundIndex = 0, rng = Math.random) {
  const config = idiomModeConfig(mode);
  if (!config.allowPoetry) return false;
  if (roundIndex === 0) return true;
  return rng() < config.poetryChance;
}

export function buildIdiomRound(entry, rng = Math.random, mode = 'easy') {
  const config = idiomModeConfig(mode);
  const extras = [];
  const used = new Set([...entry.word]);
  let guard = 0;
  while (extras.length < config.distractors && guard < 200) {
    guard += 1;
    const candidate = IDIOM_CHARACTER_POOL[Math.floor(rng() * IDIOM_CHARACTER_POOL.length)];
    if (used.has(candidate)) continue;
    used.add(candidate);
    extras.push(candidate);
  }
  const tiles = shuffleIdiomItems([...entry.word, ...extras], rng);
  return { type: 'idiom', word: entry.word, meaning: entry.meaning, tiles, answer: entry.word };
}

export function checkIdiomAnswer(chosen, answer) {
  return chosen.length === answer.length && chosen.every((char, index) => char === answer[index]);
}

export function pickIdiomEntry(usedWords, rng = Math.random) {
  const used = usedWords instanceof Set ? usedWords : new Set(usedWords || []);
  let pool = IDIOMS.filter((item) => !used.has(item.word));
  if (!pool.length) pool = IDIOMS;
  const entry = pool[Math.floor(rng() * pool.length)];
  return entry;
}

export function poemLineKey(poem, lineIndex) {
  return `${poem.title}::${poem.author}::${poem.lines.join('|')}::${lineIndex}`;
}

export function pickPoetryLine(usedKeys, rng = Math.random) {
  const used = usedKeys instanceof Set ? usedKeys : new Set(usedKeys || []);
  const all = POEMS.flatMap((poem) =>
    poem.lines.map((_, lineIndex) => ({ poem, lineIndex })).filter((item) => item.lineIndex > 0),
  );
  let pool = all.filter((item) => !used.has(poemLineKey(item.poem, item.lineIndex)));
  if (!pool.length) pool = all;
  return pool[Math.floor(rng() * pool.length)];
}

export function buildPoetryRound(poem, lineIndex, rng = Math.random, mode = 'standard') {
  const config = idiomModeConfig(mode);
  const answer = poem.lines[lineIndex];
  const extras = [];
  const used = new Set([...answer]);
  let guard = 0;
  while (extras.length < config.poetryDistractors && guard < 200) {
    guard += 1;
    const candidate = IDIOM_CHARACTER_POOL[Math.floor(rng() * IDIOM_CHARACTER_POOL.length)];
    if (used.has(candidate)) continue;
    used.add(candidate);
    extras.push(candidate);
  }
  const tiles = shuffleIdiomItems([...answer, ...extras], rng);
  return {
    type: 'poem',
    title: poem.title,
    author: poem.author,
    lines: [...poem.lines],
    lineIndex,
    word: answer,
    answer,
    meaning: `${poem.title} · ${poem.author}`,
    previousLine: lineIndex > 0 ? poem.lines[lineIndex - 1] : '',
    tiles,
  };
}
