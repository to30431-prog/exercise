import { Grade2Question, Subject } from '../../types';
import { MATH_QUESTIONS } from './mathQuestions';
import { LIFE_QUESTIONS } from './lifeQuestions';
import { EXTRA_QUESTIONS } from './extraQuestions';
import { MINNAN_QUESTIONS } from './minnanQuestions';

export const SUBJECT_NAMES: Record<Exclude<Subject, 'mixed'>, string> = {
  chinese: '國語文',
  math: '數學',
  life: '生活探索',
  english: '英文體驗',
  logic: '邏輯思考',
  minnan: '閩南話',
};

// 內建題庫共 500 題：國語文 120（舊 25 + 新增 95）、數學 120（翰林二下 10 單元各 12）、
// 生活探索 100、英文體驗 60（舊 25 + 新增 35）、邏輯思考 60（舊 25 + 新增 35）、閩南話 40。
// 家長自訂題與 AI 題另外合併抽題（見 services/geminiService.ts）。
const BASE_QUESTIONS: Grade2Question[] = [

  // ==================== 國語 (25 題) ====================
  // 1-5: 多音字辨析（行、長、樂、重、好/數）
  {
    id: 'chinese_001',
    subject: 'chinese',
    topic: '多音字辨析',
    question: '「爸爸帶我去銀『行』存壓歲錢。」請問句中的「行」讀音是什麼？🏦',
    options: ['ㄏㄤˊ', 'ㄒㄧㄥˊ', 'ㄏㄥˊ', 'ㄒㄧㄤˊ'],
    answer: 'ㄏㄤˊ',
    explanation: '「銀行」是一種金融機構（行業），所以這裡要讀作「ㄏㄤˊ」；如果是「走路、旅行」才讀作「ㄒㄧㄥˊ」喔！✨'
  },
  {
    id: 'chinese_002',
    subject: 'chinese',
    topic: '多音字辨析',
    question: '「人『行』道上不可以騎腳踏車喔！」請問這裡的「行」讀音和哪一個詞一樣？🚶‍♀️',
    options: ['旅「行」', '銀「行」', '排「行」', '「行」業'],
    answer: '旅「行」',
    explanation: '「人行道」和「旅行」的「行」都有走路、移動的意思，所以都讀作「ㄒㄧㄥˊ」喔！🌟'
  },
  {
    id: 'chinese_003',
    subject: 'chinese',
    topic: '多音字辨析',
    question: '「小樹苗慢慢『長』大了，樹枝變得好『長』。」請問這兩個「長」依序怎麼讀？🌱',
    options: ['ㄓㄤˇ、ㄔㄤˊ', 'ㄔㄤˊ、ㄓㄤˇ', 'ㄓㄤˇ、ㄓㄤˇ', 'ㄔㄤˊ、ㄔㄤˊ'],
    answer: 'ㄓㄤˇ、ㄔㄤˊ',
    explanation: '第一個「長大」是生長的意思，讀作「ㄓㄤˇ」；第二個「好長」是指長度，讀作「ㄔㄤˊ」喔！🌷'
  },
  {
    id: 'chinese_004',
    subject: 'chinese',
    topic: '多音字辨析',
    question: '「雨晨一邊聽著美妙的音『樂』，一邊快『樂』地跳舞。」請問這兩個「樂」的讀音是？🎵',
    options: ['ㄩㄝˋ、ㄌㄜˋ', 'ㄌㄜˋ、ㄩㄝˋ', 'ㄌㄜˋ、ㄌㄜˋ', 'ㄩㄝˋ、ㄩㄝˋ'],
    answer: 'ㄩㄝˋ、ㄌㄜˋ',
    explanation: '跟聲音、歌曲有關的「音樂、樂器」讀作「ㄩㄝˋ」；跟心情開心有關的「快樂」讀作「ㄌㄜˋ」喔！🎶'
  },
  {
    id: 'chinese_005',
    subject: 'chinese',
    topic: '多音字辨析',
    question: '「這個書包好『重』喔！我要『重』新整理一下。」請問兩個「重」的讀音依序是？🎒',
    options: ['ㄓㄨㄥˋ、ㄔㄨㄥˊ', 'ㄔㄨㄥˊ、ㄓㄨㄥˋ', 'ㄓㄨㄥˋ、ㄓㄨㄥˋ', 'ㄔㄨㄥˊ、ㄔㄨㄥˊ'],
    answer: 'ㄓㄨㄥˋ、ㄔㄨㄥˊ',
    explanation: '第一個是指重量很「重（ㄓㄨㄥˋ）」，第二個「重新」是指再一次，所以讀作「ㄔㄨㄥˊ」喔！💫'
  },

  // 6-10: 部首與形近字辨識
  {
    id: 'chinese_006',
    subject: 'chinese',
    topic: '部首與形近字',
    question: '「今天是個萬里無雲的大□天，我的心□真好！」請問□裡依序要填入哪兩個字？☀️',
    options: ['晴、情', '情、晴', '睛、晴', '晴、睛'],
    answer: '晴、情',
    explanation: '「晴天」有太陽所以是「日部」的「晴」；「心情」跟內心感受有關，所以是「心部（豎心旁）」的「情」喔！☀️'
  },
  {
    id: 'chinese_007',
    subject: 'chinese',
    topic: '部首與形近字',
    question: '「清澈的河水」、「洗衣服」、「大海」，這些和「水」有關的字，通常屬於哪個部首？💧',
    options: ['水部（氵）', '火部（灬）', '木部（木）', '土部（土）'],
    answer: '水部（氵）',
    explanation: '「清、洗、海」左邊都有三點水「氵」，它們都是「水部」的字，代表跟水或液體有關喔！🌊'
  },
  {
    id: 'chinese_008',
    subject: 'chinese',
    topic: '部首與形近字',
    question: '「小兔子有一雙紅紅的眼□，喜歡安□地吃草。」請問□裡依序要填什麼字？🐰',
    options: ['睛、靜', '晴、淨', '睛、晴', '精、靜'],
    answer: '睛、靜',
    explanation: '「眼睛」要用「目部」的「睛」；「安靜」是沒有聲音、不吵鬧，要用「青」加上「爭」的「靜」喔！🐇'
  },
  {
    id: 'chinese_009',
    subject: 'chinese',
    topic: '部首與形近字',
    question: '「我把水壺裡的開水『喝』完了，覺得一點也不『渴』。」怎麼分辨「喝」和「渴」呢？🥤',
    options: ['用嘴巴「喝」是口部，口「渴」想喝水是水部', '兩個字都可以隨便換', '用嘴巴「喝」是水部，口「渴」是口部', '兩個字都是木部'],
    answer: '用嘴巴「喝」是口部，口「渴」想喝水是水部',
    explanation: '記住小口訣：「喝水要用嘴（口部），口渴想要水（水部氵）」，這樣就再也不會搞混囉！✨'
  },
  {
    id: 'chinese_010',
    subject: 'chinese',
    topic: '部首與形近字',
    question: '「花園裡開滿了五顏六色的『花』，小『草』也綠油油的。」請問「花」和「草」都是哪個部首？🌸',
    options: ['艸部（艹）', '木部', '竹部', '日部'],
    answer: '艸部（艹）',
    explanation: '字上面有「艹（草字頭）」的字，屬於「艸部」，大多和花草植物有關喔！🌿'
  },

  // 11-15: 照樣造句與詞語搭配
  {
    id: 'chinese_011',
    subject: 'chinese',
    topic: '照樣造句與詞語',
    question: '照樣寫短語：「（圓滾滾）的（大西瓜）」，下面哪一個句子的結構最像呢？🍉',
    options: ['亮晶晶的小星星', '跑得非常快', '我和妹妹去公園', '高興地唱著歌'],
    answer: '亮晶晶的小星星',
    explanation: '「圓滾滾」和「亮晶晶」都是 ABB 形式的形容詞，用來形容後面的名詞「大西瓜」和「小星星」喔！⭐'
  },
  {
    id: 'chinese_012',
    subject: 'chinese',
    topic: '照樣造句與詞語',
    question: '請選出最合適的「量詞」搭配：「天上有一（　）彩虹，河裡有三（　）小魚。」🌈🐟',
    options: ['道、條', '顆、隻', '張、朵', '輛、本'],
    answer: '道、條',
    explanation: '長長彎彎的彩虹我們會說「一道彩虹」，細長游動的小魚會說「三條小魚」喔！🌈'
  },
  {
    id: 'chinese_013',
    subject: 'chinese',
    topic: '照樣造句與詞語',
    question: '照樣造句：「妹妹（開開心心）地（去上學）。」括號裡要放 AABB 的疊字詞，哪一個最正確？🎒',
    options: ['小鳥快快樂樂地飛上天', '哥哥跑得像風一樣快', '桌上有紅通通的蘋果', '媽媽買了好吃的蛋糕'],
    answer: '小鳥快快樂樂地飛上天',
    explanation: '「開開心心」和「快快樂樂」都是 AABB 疊字詞，後面接著「地＋動作」，結構完全一樣喔！🐦'
  },
  {
    id: 'chinese_014',
    subject: 'chinese',
    topic: '照樣造句與詞語',
    question: '「（溫暖）的（陽光）」是「形容詞＋的＋名詞」，下面哪一個也是這樣的組合？🌞',
    options: ['香甜的蘋果', '大聲地唱歌', '輕輕地走過來', '飛快地奔跑'],
    answer: '香甜的蘋果',
    explanation: '「香甜」是形容詞，「蘋果」是名詞（物品），中間用「的」連接，和「溫暖的陽光」一樣喔！🍎'
  },
  {
    id: 'chinese_015',
    subject: 'chinese',
    topic: '照樣造句與詞語',
    question: '句子接龍：「雖然今天下雨了，（　　　　　）。」請問括號裡接哪一句最通順？☔',
    options: ['但是我們還是在室內玩得很開心', '因為太陽太大了', '所以天氣非常炎熱', '而且天上沒有半朵雲'],
    answer: '但是我們還是在室內玩得很開心',
    explanation: '「雖然……但是……」是轉折句型，前面說下雨，後面要接相反或不受影響的情況喔！✨'
  },

  // 16-20: 標點符號（逗號、句號、問號、驚嘆號、頓號）
  {
    id: 'chinese_016',
    subject: 'chinese',
    topic: '標點符號魔法',
    question: '「請問圖書館要往哪裡走呢□」這是一句詢問別人的話，□裡應該放什麼標點符號？📚',
    options: ['？（問號）', '。（句號）', '、（頓號）', '，（逗號）'],
    answer: '？（問號）',
    explanation: '當心裡有疑問、在問問題的時候，句子的最後面要加上彎彎像耳朵一樣的「？（問號）」喔！❓'
  },
  {
    id: 'chinese_017',
    subject: 'chinese',
    topic: '標點符號魔法',
    question: '「果園裡有蘋果□香蕉□芭樂和木瓜。」在並列的同類水果中間，□應該填哪個標點符號？🍎🍌',
    options: ['、（頓號）', '？（問號）', '。（句號）', '！（驚嘆號）'],
    answer: '、（頓號）',
    explanation: '當好幾個同類型的詞語（像蘋果、香蕉、芭樂）排在一起時，中間要用短短的「、（頓號）」隔開喔！🍓'
  },
  {
    id: 'chinese_018',
    subject: 'chinese',
    topic: '標點符號魔法',
    question: '「哇□今晚的煙火真是太漂亮了□」表達心裡非常驚喜、讚嘆時，□裡最適合放什麼符號？🎆',
    options: ['！（驚嘆號）', '、（頓號）', '？（問號）', '。（句號）'],
    answer: '！（驚嘆號）',
    explanation: '當心情很激動、驚喜或讚嘆（「哇！」、「太漂亮了！」）的時候，就要派「！（驚嘆號）」出場囉！✨'
  },
  {
    id: 'chinese_019',
    subject: 'chinese',
    topic: '標點符號魔法',
    question: '「放學回家後□我先洗手□再去寫功課。」一句話還沒說完、中間需要稍微停頓時，□要填什麼？🧼',
    options: ['，（逗號）', '。（句號）', '？（問號）', '、（頓號）'],
    answer: '，（逗號）',
    explanation: '句子還沒講完，中間需要換口氣休息一下時，要用像小蝌蚪一樣的「，（逗號）」喔！🎵'
  },
  {
    id: 'chinese_020',
    subject: 'chinese',
    topic: '標點符號魔法',
    question: '「我把今天的回家作業全部寫完了□」當一句話完整講完，心情平靜地結束時，□要放什麼符號？✏️',
    options: ['。（句號）', '，（逗號）', '？（問號）', '、（頓號）'],
    answer: '。（句號）',
    explanation: '一句話完整地說完了，就要畫上圓圓的小圈圈「。（句號）」，代表這句話結束囉！⭕'
  },

  // 21-25: 短文閱讀理解
  {
    id: 'chinese_021',
    subject: 'chinese',
    topic: '短文閱讀理解',
    question: '【小短文】「小松鼠在秋天忙著收集松果，牠把松果藏在樹洞裡，準備冬天拿出來吃。」請問小松鼠為什麼要收集松果？🐿️',
    options: ['為了準備冬天的食物', '為了拿去送給小熊', '為了把樹洞塞滿當玩具', '因為夏天快要到了'],
    answer: '為了準備冬天的食物',
    explanation: '短文最後提到「準備冬天拿出來吃」，所以小松鼠收集松果是為了儲存冬天的食物喔！🌰'
  },
  {
    id: 'chinese_022',
    subject: 'chinese',
    topic: '短文閱讀理解',
    question: '【小短文】「蒲公英媽媽準備了小降落傘送給娃娃，只要微風一吹，蒲公英娃娃就會飛到遠方去旅行。」請問蒲公英靠什麼幫忙去旅行？🌼',
    options: ['微風', '雨水', '小鳥', '太陽'],
    answer: '微風',
    explanation: '短文裡說「只要微風一吹，蒲公英娃娃就會飛到遠方」，所以是靠「微風」幫忙傳播種子的喔！🍃'
  },
  {
    id: 'chinese_023',
    subject: 'chinese',
    topic: '短文閱讀理解',
    question: '【小短文】「小青蛙小時侯叫做蝌蚪，長著長長的尾巴，在水裡游來游去；長大後尾巴不見了，卻長出四條腿，可以跳到荷葉上唱歌。」請問小青蛙長大後有什麼變化？🐸',
    options: ['尾巴不見了，長出四條腿', '尾巴變得更長了', '不會跳只會游泳', '變成了一條小魚'],
    answer: '尾巴不見了，長出四條腿',
    explanation: '仔細看短文後半段：「長大後尾巴不見了，卻長出四條腿」，這就是蝌蚪變成青蛙的奇妙過程喔！🌿'
  },
  {
    id: 'chinese_024',
    subject: 'chinese',
    topic: '短文閱讀理解',
    question: '【小短文】「影子真是個好奇怪的朋友！太陽在前面時，它躲在我身後；我跑它也跑，我停它也停。」請問短文裡的「奇怪朋友」是誰？👤',
    options: ['影子', '太陽', '小狗', '白雲'],
    answer: '影子',
    explanation: '第一句就告訴我們「影子真是個好奇怪的朋友」，因為影子總是跟著我們一起動喔！☀️'
  },
  {
    id: 'chinese_025',
    subject: 'chinese',
    topic: '短文閱讀理解',
    question: '【小短文】「小熊買了一盒彩色筆，卻忘了帶畫紙。小兔說：『別難過，我的圖畫紙分你一半！』兩個好朋友一起畫出美麗的彩虹。」為什麼小熊一開始會難過？🐻',
    options: ['因為他忘了帶畫紙', '因為他的彩色筆不見了', '因為小兔不跟他玩', '因為外頭下雨了'],
    answer: '因為他忘了帶畫紙',
    explanation: '短文第一句說「小熊買了一盒彩色筆，卻忘了帶畫紙」，還好有熱心的小兔分享圖畫紙給他！🎨'
  },

  // ==================== 英文 (25 題) ====================
  // 1-9: 自然發音（Phonics）字首與短母音辨識
  {
    id: 'english_001',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '🍎 "apple"（蘋果）和 🐜 "ant"（螞蟻）的開頭第一個字母都是什麼呢？',
    options: ['a', 'e', 'i', 'o'],
    answer: 'a',
    explanation: 'apple 和 ant 都是字母 "a" 開頭，發短母音 /æ/（嘴巴張大像咬蘋果一樣）喔！🍎'
  },
  {
    id: 'english_002',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '🐱 "cat"（貓咪）、🎩 "hat"（帽子）、🦇 "bat"（蝙蝠），這三個字中間都有哪一個短母音字母？',
    options: ['a', 'u', 'i', 'o'],
    answer: 'a',
    explanation: 'c-a-t、h-a-t、b-a-t 中間都是短母音 "a"，念起來都有 /æt/ 的聲音喔！🐱'
  },
  {
    id: 'english_003',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '🐷 "pig"（小豬）和 🥛 "six"（數字六）中間的短母音 /ɪ/ 是哪一個字母？',
    options: ['i', 'a', 'e', 'u'],
    answer: 'i',
    explanation: 'p-i-g 和 s-i-x 中間都是字母 "i"，發短促的 /ɪ/ 音喔！🐷'
  },
  {
    id: 'english_004',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '🐶 "dog"（小狗）、🦊 "fox"（狐狸）、📦 "box"（盒子）中間的短母音都是哪一個字母？',
    options: ['o', 'a', 'e', 'i'],
    answer: 'o',
    explanation: 'd-o-g、f-o-x、b-o-x 中間都是字母 "o"，發 /ɑ/（或 /ɒ/）的聲音喔！🐶'
  },
  {
    id: 'english_005',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '☀️ "sun"（太陽）、🚌 "bus"（公車）、☕ "cup"（杯子）中間都是哪一個短母音字母？',
    options: ['u', 'o', 'a', 'e'],
    answer: 'u',
    explanation: 's-u-n、b-u-s、c-u-p 中間都是字母 "u"，發 /ʌ/ 的短母音喔！☀️'
  },
  {
    id: 'english_006',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '🖊️ "pen"（原子筆）、🐔 "hen"（母雞）、🛏️ "bed"（床）中間都是哪一個短母音字母？',
    options: ['e', 'i', 'a', 'o'],
    answer: 'e',
    explanation: 'p-e-n、h-e-n、b-e-d 中間都是字母 "e"，發 /ɛ/ 的聲音喔！🖊️'
  },
  {
    id: 'english_007',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '🐟 "fish"（魚）和 🐸 "frog"（青蛙）的字首發音都是 /f/，請問是哪一個字母？',
    options: ['f', 'v', 'p', 'b'],
    answer: 'f',
    explanation: 'fish 和 frog 都是字母 "f" 開頭，上排牙齒輕輕碰下嘴唇吹氣發 /f/ 的音喔！🐟'
  },
  {
    id: 'english_008',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '🐰 "rabbit"（兔子）和 🌈 "red"（紅色）的開頭第一個字母是什麼？',
    options: ['r', 'l', 'w', 'm'],
    answer: 'r',
    explanation: 'rabbit 和 red 都是字母 "r" 開頭，發 /r/ 的音喔！🐰'
  },
  {
    id: 'english_009',
    subject: 'english',
    topic: 'Phonics 自然發音',
    question: '🍌 "banana"（香蕉）、🐻 "bear"（熊）、🐦 "bird"（小鳥）都是哪個字母開頭呢？',
    options: ['b', 'd', 'p', 'q'],
    answer: 'b',
    explanation: 'banana、bear、bird 都是字母 "b" 開頭，發 /b/ 的聲音！小心別跟肚子朝左的 "d" 搞混囉！🐻'
  },

  // 10-17: 日常動作與學校生活單字
  {
    id: 'english_010',
    subject: 'english',
    topic: '學校生活單字',
    question: '我們在學校用來寫字的「鉛筆」✏️，英文怎麼說呢？',
    options: ['pencil', 'eraser', 'ruler', 'marker'],
    answer: 'pencil',
    explanation: '鉛筆是 "pencil"！eraser 是橡皮擦，ruler 是尺，marker 是麥克筆喔！✏️'
  },
  {
    id: 'english_011',
    subject: 'english',
    topic: '學校生活單字',
    question: '寫錯字的時候，我們需要用「橡皮擦」擦乾淨，請問橡皮擦的英文是什麼？🧼',
    options: ['eraser', 'book', 'desk', 'chair'],
    answer: 'eraser',
    explanation: '"eraser" 就是橡皮擦！book 是書本，desk 是書桌，chair 是椅子喔！✨'
  },
  {
    id: 'english_012',
    subject: 'english',
    topic: '日常動作單字',
    question: '上課了，老師說："Open your ____, please."（請打開你的書本 📖），空格要填哪個字？',
    options: ['book', 'pencil', 'chair', 'ruler'],
    answer: 'book',
    explanation: '書本是 "book"，"Open your book." 就是「打開你的書本」喔！📖'
  },
  {
    id: 'english_013',
    subject: 'english',
    topic: '日常動作單字',
    question: '老師說："Stand up!" 請問我們要做什麼動作呢？🧍‍♀️',
    options: ['起立（站起來）', '坐下', '閉上眼睛', '拍拍手'],
    answer: '起立（站起來）',
    explanation: '"Stand up!" 是「起立、站起來」，而「坐下」則是 "Sit down!" 喔！🌟'
  },
  {
    id: 'english_014',
    subject: 'english',
    topic: '日常動作單字',
    question: '小兔子最喜歡「跳」了！請問「跳」的英文單字是什麼？🐇',
    options: ['jump', 'swim', 'read', 'sleep'],
    answer: 'jump',
    explanation: '"jump" 是跳！swim 是游泳，read 是閱讀，sleep 是睡覺喔！🐇'
  },
  {
    id: 'english_015',
    subject: 'english',
    topic: '日常動作單字',
    question: '魚兒在水裡「游泳」🐟，請問「游泳」的英文怎麼說？',
    options: ['swim', 'fly', 'draw', 'sing'],
    answer: 'swim',
    explanation: '"swim" 是游泳！fly 是飛（像小鳥），draw 是畫畫，sing 是唱歌喔！🏊‍♀️'
  },
  {
    id: 'english_016',
    subject: 'english',
    topic: '學校生活單字',
    question: '每天背去上學的「書包 / 背包」🎒，英文單字是什麼呢？',
    options: ['bag', 'pen', 'hat', 'cup'],
    answer: 'bag',
    explanation: '"bag"（或 school bag / backpack）就是書包、袋子喔！🎒'
  },
  {
    id: 'english_017',
    subject: 'english',
    topic: '日常動作單字',
    question: '露娜老師喜歡「唱歌」🎤 和「跳舞」💃，請問「唱歌」的英文是哪一個？',
    options: ['sing', 'eat', 'drink', 'wash'],
    answer: 'sing',
    explanation: '"sing" 就是唱歌！eat 是吃，drink 是喝，wash 是洗喔！🎶'
  },

  // 18-25: 基礎問答句型（What is it? / How many...? / Where is...?）
  {
    id: 'english_018',
    subject: 'english',
    topic: '基礎問答句型',
    question: 'A: "What is it?"（這是什麼？） 🌟 B: "________" 請選出看到一顆星星 ⭐⭐ 時的正確回答：',
    options: ['It is a star.', 'I am seven.', 'Yes, I can.', 'Thank you.'],
    answer: 'It is a star.',
    explanation: '問 "What is it?"（它是什麼？）時，要用 "It is a..."（它是一個……）來回答喔！⭐'
  },
  {
    id: 'english_019',
    subject: 'english',
    topic: '基礎問答句型',
    question: 'A: "How many apples?"（有幾顆蘋果？） 🍎🍎🍎 請問看到 3 顆蘋果要怎麼回答？',
    options: ['Three apples.', 'Red apples.', 'Yes, it is.', 'In the box.'],
    answer: 'Three apples.',
    explanation: '"How many...?" 是在問「數量有多少」，3 顆蘋果就是 "Three apples." 喔！🍎'
  },
  {
    id: 'english_020',
    subject: 'english',
    topic: '基礎問答句型',
    question: 'A: "Where is the cat?"（貓咪在哪裡？）🐱📦 貓咪躲在盒子「裡面」，應該選哪個回答？',
    options: ['It is in the box.', 'It is a cat.', 'Five cats.', 'I like cats.'],
    answer: 'It is in the box.',
    explanation: '"Where...?" 是問「在哪裡」，"in the box" 就是「在盒子裡面」喔！📦'
  },
  {
    id: 'english_021',
    subject: 'english',
    topic: '基礎問答句型',
    question: '書本放在書桌「上面」📖🪑，英文說 "The book is ____ the desk." 請問空格要填哪個介系詞？',
    options: ['on', 'in', 'under', 'by'],
    answer: 'on',
    explanation: '在物體的表面「上面」要用 "on"；在「裡面」用 "in"；在「下面」用 "under" 喔！📖'
  },
  {
    id: 'english_022',
    subject: 'english',
    topic: '基礎問答句型',
    question: 'A: "Is it a dog?"（它是一隻小狗嗎？）🐶 如果「是的，它是」，要怎麼回答？',
    options: ['Yes, it is.', 'No, it is not.', 'It is blue.', 'Two dogs.'],
    answer: 'Yes, it is.',
    explanation: '用 "Is it...?" 提問時，肯定的回答就是 "Yes, it is."（是的，它是）喔！🐶'
  },
  {
    id: 'english_023',
    subject: 'english',
    topic: '基礎問答句型',
    question: 'A: "How old are you?"（你幾歲了？）🎂 雨晨今年 7 歲，可以怎麼回答呢？',
    options: ['I am seven years old.', 'I am fine.', 'It is a cake.', 'My name is Yuchen.'],
    answer: 'I am seven years old.',
    explanation: '"How old are you?" 是問年齡，7 歲就是 "I am seven years old."（或 "I am seven."）喔！🎂'
  },
  {
    id: 'english_024',
    subject: 'english',
    topic: '基礎問答句型',
    question: 'A: "What color is the banana?"（香蕉是什麼顏色的？）🍌 請選出正確的回答：',
    options: ['It is yellow.', 'It is a banana.', 'Three bananas.', 'Under the chair.'],
    answer: 'It is yellow.',
    explanation: '"What color...?" 是問「什麼顏色」，黃色是 "yellow"，所以回答 "It is yellow." 喔！🍌'
  },
  {
    id: 'english_025',
    subject: 'english',
    topic: '基礎問答句型',
    question: '小球滾到椅子「下面」了 ⚽🪑！請問「在椅子下面」的英文怎麼說？',
    options: ['under the chair', 'on the chair', 'in the chair', 'a big chair'],
    answer: 'under the chair',
    explanation: '"under" 就是「在……下面」，所以 "under the chair" 是在椅子下面喔！⚽'
  },

  // ==================== 邏輯 (25 題) ====================
  // 1-9: 數字序列找規律
  {
    id: 'logic_001',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '魔法火車上的數字有規律喔：「2、4、6、8、（ ？ ）、12」，請問括號裡是哪個數字？🚂',
    options: ['10', '9', '11', '14'],
    answer: '10',
    explanation: '這是「2 個一數（每次加 2）」的偶數規律：2 → 4 → 6 → 8 → 10 → 12，所以是 10 喔！🚂'
  },
  {
    id: 'logic_002',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '小青蛙跳荷葉：「5、10、15、20、（ ？ ）、30」，請問下一片荷葉是幾號？🐸',
    options: ['25', '21', '22', '35'],
    answer: '25',
    explanation: '小青蛙每次都跳 5 格（每次 +5）：20 + 5 = 25，這也是 5 的乘法規律喔！🐸'
  },
  {
    id: 'logic_003',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '倒數計時密碼：「50、40、30、（ ？ ）、10」，請問括號裡的密碼是多少？🚀',
    options: ['20', '25', '35', '15'],
    answer: '20',
    explanation: '數字每次都減少 10（-10）：50 → 40 → 30 → 20 → 10，所以是 20 喔！🚀'
  },
  {
    id: 'logic_004',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '找找看數字階梯的秘密：「3、6、9、12、（ ？ ）」，下一個數字是多少？🪜',
    options: ['15', '14', '13', '16'],
    answer: '15',
    explanation: '每一階都比前一階多 3（+3）：12 + 3 = 15，剛好是 3 的九九乘法喔！✨'
  },
  {
    id: 'logic_005',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '進階規律挑戰：「1、2、4、7、11、（ ？ ）」，仔細算算每次多加了多少？🔍',
    options: ['16', '15', '14', '17'],
    answer: '16',
    explanation: '1(+1)=2，2(+2)=4，4(+3)=7，7(+4)=11，下一次要「+5」，所以 11 + 5 = 16！太聰明了！🌟'
  },
  {
    id: 'logic_006',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '重複密碼鎖：「1、3、5、1、3、5、1、（ ？ ）、5」，請問括號裡應該填什麼數字？🔐',
    options: ['3', '1', '5', '7'],
    answer: '3',
    explanation: '這組密碼是按照「1、3、5」三個數字一直重複循環，所以在 1 和 5 中間的是 3 喔！🔐'
  },
  {
    id: 'logic_007',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '百位數跳跳床：「110、120、130、（ ？ ）、150」，請問中間漏掉了哪個數字？🎪',
    options: ['140', '135', '145', '200'],
    answer: '140',
    explanation: '每次都往後加 10（十位數每次多 1）：130 + 10 = 140 喔！🎪'
  },
  {
    id: 'logic_008',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '奇數小精靈排隊：「11、13、15、17、（ ？ ）」，排在第 5 個的小精靈是幾號？🧚‍♀️',
    options: ['19', '18', '20', '21'],
    answer: '19',
    explanation: '每個數字都比前一個多 2（11, 13, 15, 17），所以 17 + 2 = 19 號喔！🧚‍♀️'
  },
  {
    id: 'logic_009',
    subject: 'logic',
    topic: '數字序列找規律',
    question: '魔法電梯往下降：「27、24、21、18、（ ？ ）」，每次都下降幾樓？下一層是幾樓？🛗',
    options: ['15', '16', '14', '12'],
    answer: '15',
    explanation: '電梯每次都少 3 樓（-3）：27 → 24 → 21 → 18，再減 3 就是 18 - 3 = 15 樓喔！🛗'
  },

  // 10-17: 圖形對稱與旋轉推理
  {
    id: 'logic_010',
    subject: 'logic',
    topic: '圖形對稱與旋轉',
    question: '魔法項鍊串珠規律：「🔴 🔵 🟡 🔴 🔵 🟡 🔴 （ ？ ）」，請問下一顆珠子是什麼顏色？📿',
    options: ['🔵 藍色', '🔴 紅色', '🟡 黃色', '🟢 綠色'],
    answer: '🔵 藍色',
    explanation: '珠子是按照「紅🔴、藍🔵、黃🟡」三個一組重複排列，所以在紅🔴後面的是藍🔵喔！📿'
  },
  {
    id: 'logic_011',
    subject: 'logic',
    topic: '圖形對稱與旋轉',
    question: '把一張紙對摺後，畫半顆愛心並剪下來，打開後會變成什麼圖形呢？✂️',
    options: ['一顆左右對稱的完整愛心 ❤️', '兩顆分開的小愛心 💕', '一個正方形 🟥', '一條直線 ➖'],
    answer: '一顆左右對稱的完整愛心 ❤️',
    explanation: '對摺剪紙利用了「對稱」原理，左邊半顆和右邊半顆連在一起，打開就是一顆完整的愛心 ❤️ 喔！'
  },
  {
    id: 'logic_012',
    subject: 'logic',
    topic: '圖形對稱與旋轉',
    question: '箭頭轉轉樂：「⬆️ ➡️ ⬇️ ⬅️ ⬆️ （ ？ ）」，箭頭每次都順時針轉一下，下一個會指向哪裡？🧭',
    options: ['➡️ 向右', '⬇️ 向下', '⬅️ 向左', '⬆️ 向上'],
    answer: '➡️ 向右',
    explanation: '箭頭按照「上⬆️ → 右➡️ → 下⬇️ → 左⬅️」的順序順時針旋轉，所以在「上⬆️」之後就是「右➡️」喔！🧭'
  },
  {
    id: 'logic_013',
    subject: 'logic',
    topic: '圖形對稱與旋轉',
    question: '下面四個英文字母中，哪一個字母「左右對摺」後，左邊和右邊可以完全重疊（左右對稱）？🪞',
    options: ['A', 'F', 'G', 'P'],
    answer: 'A',
    explanation: '字母 "A" 從正中間畫一條直線左右對摺，左邊和右邊長得一模一樣，是左右對稱圖形喔！🪞'
  },
  {
    id: 'logic_014',
    subject: 'logic',
    topic: '圖形對稱與旋轉',
    question: '把一個「正方形」從對角線斜斜地剪一刀，會變成兩個什麼形狀呢？📐',
    options: ['兩個三角形', '兩個圓形', '兩個五邊形', '兩個更大的正方形'],
    answer: '兩個三角形',
    explanation: '正方形有四個角，沿著對角線斜斜剪開，就會分成兩個有三個角的「三角形」喔！🔺'
  },
  {
    id: 'logic_015',
    subject: 'logic',
    topic: '圖形對稱與旋轉',
    question: '水果隊伍找規律：「🍎 🍌 🍌 🍎 🍌 🍌 🍎 🍌 （ ？ ）」，請問括號裡是哪種水果？🧺',
    options: ['🍌 香蕉', '🍎 蘋果', '🍇 葡萄', '🍉 西瓜'],
    answer: '🍌 香蕉',
    explanation: '規律是「1 顆蘋果 🍎 配 2 根香蕉 🍌🍌」，目前只有 1 根香蕉，所以後面還要再接 1 根香蕉 🍌 喔！'
  },
  {
    id: 'logic_016',
    subject: 'logic',
    topic: '圖形對稱與旋轉',
    question: '雨晨站在鏡子前面，當雨晨舉起她的「右手」時，鏡子裡的雨晨看起來像是舉起哪一隻手？🪞',
    options: ['左手（跟雨晨面對面相反）', '雙手一起舉', '雙腳跳起來', '沒有舉手'],
    answer: '左手（跟雨晨面對面相反）',
    explanation: '照鏡子時左右位置會跟面對面的人相反，所以你舉右手，鏡子裡的像看起來就像是對面的他舉起左手喔！🪞'
  },
  {
    id: 'logic_017',
    subject: 'logic',
    topic: '圖形對稱與旋轉',
    question: '星星長大規律：「⭐ 🌙 ⭐⭐ 🌙 ⭐⭐⭐ 🌙 （ ？ ）」，請問括號裡應該有幾顆星星？✨',
    options: ['⭐⭐⭐⭐（4 顆星星）', '⭐（1 顆星星）', '⭐⭐（2 顆星星）', '🌙（1 個月亮）'],
    answer: '⭐⭐⭐⭐（4 顆星星）',
    explanation: '每次月亮 🌙 後面的星星數量都會多 1 顆：1 顆 → 2 顆 → 3 顆，所以下一次是 4 顆星星 ⭐⭐⭐⭐ 喔！'
  },

  // 18-25: 時間先後順序與生活常識
  {
    id: 'logic_018',
    subject: 'logic',
    topic: '時間順序與生活常識',
    question: '種花小達人：請問一顆種子長大開花的正確「時間先後順序」是什麼？🌱🌸',
    options: ['播種 → 發芽 → 長出葉子 → 開花', '開花 → 發芽 → 播種 → 長出葉子', '長出葉子 → 播種 → 開花 → 發芽', '發芽 → 開花 → 播種 → 長出葉子'],
    answer: '播種 → 發芽 → 長出葉子 → 開花',
    explanation: '植物生長要先在土裡「播種」，接著「發芽」，然後「長出葉子」越長越高，最後才會「開花」喔！🌻'
  },
  {
    id: 'logic_019',
    subject: 'logic',
    topic: '時間順序與生活常識',
    question: '如果「今天是星期三」，請問「明天」和「昨天」分別是星期幾呢？📅',
    options: ['明天是星期四，昨天是星期二', '明天是星期二，昨天是星期四', '明天是星期五，昨天是星期一', '都是星期三'],
    answer: '明天是星期四，昨天是星期二',
    explanation: '今天是星期三，往後一天（明天）是星期四；往前一天（昨天）是星期二喔！📅'
  },
  {
    id: 'logic_020',
    subject: 'logic',
    topic: '時間順序與生活常識',
    question: '三個好朋友比身高：「小美比小華高，小華又比小安高。」請問誰的身高「最高」？📏',
    options: ['小美', '小華', '小安', '三個人一樣高'],
    answer: '小美',
    explanation: '小美 ＞ 小華，而且 小華 ＞ 小安，排起來是「小美 ＞ 小華 ＞ 小安」，所以小美最高喔！👑'
  },
  {
    id: 'logic_021',
    subject: 'logic',
    topic: '時間順序與生活常識',
    question: '毛毛蟲變蝴蝶的神奇過程，請問正確的順序是什麼呢？🐛🦋',
    options: ['卵 → 毛毛蟲 → 蛹 → 蝴蝶', '蝴蝶 → 毛毛蟲 → 卵 → 蛹', '毛毛蟲 → 卵 → 蝴蝶 → 蛹', '蛹 → 卵 → 毛毛蟲 → 蝴蝶'],
    answer: '卵 → 毛毛蟲 → 蛹 → 蝴蝶',
    explanation: '蝴蝶媽媽先在葉子上產「卵」，孵出「毛毛蟲」，吃飽後結成「蛹」，最後破蛹變成美麗的「蝴蝶」喔！🦋'
  },
  {
    id: 'logic_022',
    subject: 'logic',
    topic: '時間順序與生活常識',
    question: '把一塊冰塊放在陽光下的碗裡，過了一會兒會發生什麼變化？🧊☀️',
    options: ['冰塊融化變成水', '冰塊變得越來越大塊', '冰塊變成一顆石頭', '冰塊著火了'],
    answer: '冰塊融化變成水',
    explanation: '冰塊是由水結冰而成的，遇到陽光和溫暖的空氣受熱後，就會融化變回液態的「水」喔！💧'
  },
  {
    id: 'logic_023',
    subject: 'logic',
    topic: '時間順序與生活常識',
    question: '一年有四個季節，按照「春天」開始的先後順序排列，請問正確的是？🍂❄️',
    options: ['春 → 夏 → 秋 → 冬', '春 → 秋 → 夏 → 冬', '冬 → 夏 → 春 → 秋', '夏 → 冬 → 春 → 秋'],
    answer: '春 → 夏 → 秋 → 冬',
    explanation: '四季的循環順序是「春天（溫暖）→ 夏天（炎熱）→ 秋天（涼爽）→ 冬天（寒冷）」喔！🌸☀️🍁❄️'
  },
  {
    id: 'logic_024',
    subject: 'logic',
    topic: '時間順序與生活常識',
    question: '過馬路看紅綠燈時，哪一個交通規則是「最安全、最正確」的？🚦',
    options: ['紅燈停，綠燈行，還要左右看有無來車', '看到紅燈快點跑過去', '綠燈時閉著眼睛過馬路', '不管什麼燈都可以直接走'],
    answer: '紅燈停，綠燈行，還要左右看有無來車',
    explanation: '「紅燈停、綠燈行」，而且走斑馬線時也要注意左右來車，才是保護自己安全的小衛士喔！🚦'
  },
  {
    id: 'logic_025',
    subject: 'logic',
    topic: '時間順序與生活常識',
    question: '洗手五步驟：「濕、搓、沖、捧、擦」，請問在水龍頭下把手淋「濕」之後，下一步要做什麼？🧼',
    options: ['抹上肥皂用力「搓」手心手背', '馬上拿毛巾「擦」乾', '把水龍頭關掉直接走開', '把手放進口袋裡'],
    answer: '抹上肥皂用力「搓」手心手背',
    explanation: '把手淋「濕」後，要抹肥皂認真「搓」揉 20 秒把細菌趕跑，接著「沖」乾淨、「捧」水沖水龍頭，最後「擦」乾喔！🧼'
  }
];

export const GRADE2_QUESTIONS: Grade2Question[] = [
  ...BASE_QUESTIONS,
  ...EXTRA_QUESTIONS,
  ...MATH_QUESTIONS,
  ...LIFE_QUESTIONS,
  ...MINNAN_QUESTIONS,
];
