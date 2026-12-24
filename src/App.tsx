import { useEffect, useRef, useState } from "react";
import digitalHumanGif from "./imports/__.gif";
import yunbaoTiltGif from "./imports/yunbao-tilt.gif";
import yunbaoSmileGif from "./imports/yunbao-smile.gif";
import handDrawnMap from "./imports/image.png";
import heroShoupiao from "./imports/image-2.png";
import heroTingtaogu from "./imports/image-3.png";
import heroWenxianfeng from "./imports/image-4.png";
import heroGuanyuntai from "./imports/image-5.png";
import { useNarration } from "./useNarration";
import { loadNarrationAudio } from "./narration";
import { askYunbao, transcribeVoice, type ChatMessage, type ChatSource } from "./chat";
import { startVoiceRecording, type VoiceRecording } from "./voiceInput";

// 3D 景区模型（托管在 GitHub 的 .glb 文件，Raw 直链）
const MODEL_URL =
  "https://raw.githubusercontent.com/cenyuwn-ctrl/model/main/city%20map%203d%20model.glb";
// 模型加载前 / 未设置时显示的占位图
const MODEL_POSTER =
  "https://images.unsplash.com/photo-1768501837944-95825a7d2176?w=800&h=560&fit=crop&auto=format";

// 数字人「云宝」GIF
const DIGITAL_HUMAN_GIF = digitalHumanGif;
const YUNBAO_TILT_GIF = yunbaoTiltGif;
const YUNBAO_SMILE_GIF = yunbaoSmileGif;
const CHAT_WELCOME = "您好，我是云宝！可以先聊聊您的游玩偏好。";

// 3D 热点：data-position / data-normal 是模型上的三维坐标（先用占位值，可用
// https://modelviewer.dev/editor/ 打开你的 glb 点击拾取精确坐标后替换）。
// article 为对应的科普内容。
type Hotspot = {
  id: string;
  label: string;
  position: string;
  normal: string;
  article: {
    title: string;
    subtitle: string;
    image: string;
    // 头图裁剪焦点（object-position），缺省居中
    imagePos?: string;
    paragraphs: string[];
    // 分模块指南内容（可选，小标题 + 精简正文，live 为实时坑位播报）
    sections?: { title: string; text: string; live?: { total: number } }[];
    // 图片画廊（可选，缺省时用 image）
    gallery?: string[];
    // 3D 文物模型（仅部分景点有，缺省则不展示该板块）
    artifact?: { src: string; name: string; desc: string; poster?: string };
    // 底部手绘导航地图（可选，缺省用通用手绘地图）
    map?: string;
    // 导航目的地经纬度（高德坐标 GCJ-02）
    nav?: { name: string; lng: number; lat: number };
  };
};

// 底部手绘导航地图（点击跳转高德导航）
const HAND_DRAWN_MAP = handDrawnMap;

// 文物 3D 模型占位（把每个热点 article.artifact.src 换成真实文物 glb 即可）
const DEFAULT_ARTIFACT_MODEL =
  "https://modelviewer.dev/shared-assets/models/Astronaut.glb";

// 生成高德地图导航链接（小程序内可改为 wx.openLocation）
// 有经纬度用坐标标点导航，无坐标时退回关键字搜索。
function buildMapLink(article: {
  title: string;
  nav?: { name: string; lng: number; lat: number };
}): string {
  if (article.nav) {
    return `https://uri.amap.com/marker?position=${article.nav.lng},${article.nav.lat}&name=${encodeURIComponent(
      article.nav.name,
    )}&src=云栖山境智游&coordinate=gaode&callnative=1`;
  }
  return `https://uri.amap.com/search?keyword=${encodeURIComponent(
    "云栖山境 " + article.title,
  )}&src=云栖山境智游&callnative=1`;
}

// 去掉坐标里的单位（如 "0.23m 0.02m -0.33m" → "0.23 0.02 -0.33"），
// 避免 model-viewer 解析单位时出现定位偏差。
function stripUnits(v: string): string {
  return v.replace(/m(?=\s|$)/g, "").replace(/\s+/g, " ").trim();
}

const HOTSPOTS: Hotspot[] = [
  {
    id: "shoupiao",
    label: "售票处",
    position: "-0.11800821732811431m 0.08437020163089204m 0.2585860435232279m",
    normal: "-0.007105418268982267m 0.9997355383326738m 0.021871589469027362m",
    article: {
      title: "售票处",
      subtitle: "景区入口 · 购票与咨询",
      image: heroShoupiao,
      imagePos: "center bottom",
      paragraphs: [
        "景区总入口与综合服务枢纽，也是一处生态建筑示范点。大面积自然采光、隔热低碳，配合数字调度系统，让入园高效又舒适。",
      ],
      sections: [
        { title: "票务办理", text: "现场购票、网络订单核销、年卡办理与退改签；自助取票机高峰期快速取票。" },
        { title: "便民服务", text: "免费手绘游览图、饮用水、充电站；空调休息区、行李寄存、轮椅与婴儿推车租赁。" },
        { title: "应急求助", text: "设医疗急救站与广播中心，可包扎取药；失物、寻人第一时间来此求助。" },
        { title: "开放时间", text: "08:00–17:30，旺季延长至 18:00。" },
      ],
    },
  },
  {
    id: "tingtaogu",
    label: "听涛谷",
    position: "-0.0966440847236788m 0.0817482973442809m 0.1119714372567645m",
    normal: "0.00018196739986964673m 0.008955043004997545m 0.9999598862417653m",
    article: {
      title: "听涛谷",
      subtitle: "峡谷漂流 · 全程 2.8 公里",
      image: heroTingtaogu,
      paragraphs: [
        "听涛谷是景区的招牌漂流项目，溪谷深藏密林之中，落差连绵、水声如涛，是夏日消暑的人气首选。",
      ],
      sections: [
        { title: "景点简介", text: "漂流河道全长约 2.8 公里，总落差 68 米，途经激流险滩与平缓碧潭，两岸飞瀑成群、负氧离子极高，一路清凉。" },
        { title: "游玩体验", text: "全程约 60–90 分钟，激流段浪花飞溅、缓流段悠然赏景，动静结合。设有多处拍照打卡点，惊险与秀美兼得。" },
        { title: "配套设施", text: "起点提供橡皮艇、安全头盔与救生衣，终点设更衣室、淋浴间、储物柜与免费接驳车返回起点；沿途配备安全员与救援点。" },
        { title: "安全提示", text: "身高 1.2m 以下及心脏病、高血压、孕妇不宜参与；请全程穿戴救生衣、系好头盔，贵重物品建议存放储物柜。" },
        { title: "开放时间", text: "6 月–9 月 09:30–16:30（视水量与天气开放），雨季水量过大时临时关闭。" },
      ],
    },
  },
  {
    id: "wenxianfeng",
    label: "问仙峰",
    position: "0.1403029919977417m 0.07677893800219704m -0.4455700530035438m",
    normal: "-0.0026098262671778775m -0.013318598165765656m 0.9999078976334541m",
    article: {
      title: "问仙峰",
      subtitle: "海拔 1976m · 千年道观圣地",
      image: heroWenxianfeng,
      paragraphs: [
        "问仙峰是景区最高峰，峰顶云雾常绕，相传古有隐士在此修道问仙。峰上的清虚道观香火千年不绝，是登高览胜、体味道家文化的圣地。",
      ],
      sections: [
        { title: "景点简介", text: "海拔 1976 米，峰顶清虚道观始建于明代，现存山门、三清殿与明代石刻真迹。松柏苍劲、殿宇依崖而建，云海之上宛如仙境。" },
        { title: "游玩体验", text: "沿古道登顶可访道观、观云海、赏摩崖石刻，殿前可祈福敬香；日出与晚霞时分峰顶景致尤为壮丽，是摄影绝佳机位。" },
        { title: "配套设施", text: "山道设休息亭、直饮水与观景平台；半山有索道站可直达近顶，山顶设文创香品店与讲解服务。" },
        { title: "安全提示", text: "登顶步道较陡，往返约 3 小时，请穿防滑徒步鞋、备足饮水；道观为宗教场所，请勿喧哗、爱护文物、文明敬香。" },
        { title: "开放时间", text: "07:30–17:00，索道 08:00–16:30；恶劣天气（大风、雷雨、结冰）临时封峰。" },
      ],
      artifact: {
        src: "https://raw.githubusercontent.com/cenyuwn-ctrl/model/main/model1.glb",
        name: "商周青铜鼎",
        desc: "商周青铜鼎，三足立耳，蝉纹云雷，  古朴大气。",
      },
      map: HAND_DRAWN_MAP,
    },
  },
  {
    id: "guanyuntai",
    label: "观云台",
    position: "-0.03624436561825131m 0.09466087293631609m -0.019442711550951675m",
    normal: "0.016831182708481655m 0.5912339845755729m 0.806324430221189m",
    article: {
      title: "观云台",
      subtitle: "海拔 1842m · 古城楼观云海",
      image: heroGuanyuntai,
      paragraphs: [
        "观云台坐落于主峰东侧，一座重檐仿古城楼凌云而立。凭栏远眺，脚下云海翻涌、群峰如岛，是景区最负盛名的观云与日出胜地。",
      ],
      sections: [
        { title: "景点简介", text: "海拔约 1842 米，主体为三层重檐古城楼，飞檐斗拱、雕梁画栋，复原了古代关隘楼阁形制，登楼即可俯瞰整片云海。" },
        { title: "游玩体验", text: "清晨山谷水汽上升凝成壮阔云海，日出时霞光穿云、金顶生辉；登楼三层视野各异，顶层观景最佳，是摄影与观星的热门机位。" },
        { title: "配套设施", text: "城楼设观景廊、望远镜与休息座椅，台下有暖饮小站与文创驿站；夜间提供保暖毯租赁，方便守候日出。" },
        { title: "安全提示", text: "山顶气温比山下低 8–10℃，请备外套保暖；楼梯较陡、雨雾天湿滑，请扶栏慢行，勿翻越护栏拍照。" },
        { title: "开放时间", text: "全天开放（观日出建议日出前 40 分钟到达），古城楼登楼时段 06:00–19:00。" },
      ],
      artifact: {
        src: "https://raw.githubusercontent.com/cenyuwn-ctrl/model/main/model1.glb",
        name: "商周青铜鼎",
        desc: "商周青铜鼎，三足立耳，蝉纹云雷，  古朴大气。",
      },
      map: HAND_DRAWN_MAP,
    },
  },
  {
    id: "shanye",
    label: "山野餐厅",
    position: "0.08554725118375806m 0.09733946523678383m 0.2038308316555646m",
    normal: "-0.0008140282694215318m 0.9896201234401665m -0.14370577107495236m",
    article: {
      title: "山野餐厅",
      subtitle: "山景正餐 · 本地时令食材",
      image:
        "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&h=500&fit=crop&auto=format",
      paragraphs: [
        "山野餐厅坐落半山观景处，落地窗外层峦叠翠。主打本地时令山珍与柴火土灶菜，一边用餐一边饱览山色。",
      ],
      sections: [
        { title: "招牌菜", text: "柴火土鸡煲 · 168 元｜清蒸溪石斑 · 88 元｜农家腊味合蒸 · 68 元｜山笋红烧肉 · 58 元。" },
        { title: "时令山珍", text: "白灼高山野菜 · 38 元｜油焖春笋 · 42 元｜野生菌菇汤 · 66 元（春秋限定）。" },
        { title: "主食小食", text: "农家柴火饭 · 12 元/位｜手工玉米饼 · 18 元｜山泉豆花 · 15 元。" },
        { title: "用餐贴士", text: "提供正餐与团餐预订，可容纳 10 桌；旺季与用餐高峰建议提前致电预订靠窗景观位。" },
        { title: "营业时间", text: "11:00–14:00 / 17:00–20:00。" },
      ],
    },
  },
  {
    id: "zhiwei",
    label: "知味小厨",
    position: "-0.025858262977237034m 0.1169544788147796m -0.24199850459507655m",
    normal: "-0.007781235365808971m 0.000050109151389754185m 0.9999697244743238m",
    article: {
      title: "知味小厨",
      subtitle: "特色小吃 · 快捷简餐",
      image:
        "https://images.unsplash.com/photo-1552566626-52f8b828add9?w=800&h=500&fit=crop&auto=format",
      paragraphs: [
        "知味小厨主打地方特色小吃与快捷简餐，出餐快、价格亲民，是游览途中歇脚补给的好去处。",
      ],
      sections: [
        { title: "特色小吃", text: "野菜团子 · 12 元/份｜山笋鲜肉包 · 8 元｜现磨山泉豆花 · 10 元｜手工麻糍 · 15 元。" },
        { title: "快捷简餐", text: "招牌笋干面 · 22 元｜菌菇汤面 · 25 元｜卤味拼盘 · 28 元｜农家小炒盖饭 · 26 元。" },
        { title: "饮品", text: "高山绿茶 · 10 元｜鲜榨山楂饮 · 15 元｜现磨豆浆 · 8 元。" },
        { title: "用餐贴士", text: "自助点单、堂食外带皆可，设户外遮阳座；高峰时段可扫码取号，减少排队等候。" },
        { title: "营业时间", text: "09:00–18:00。" },
      ],
    },
  },
  {
    id: "yeshe",
    label: "野舍帐篷酒店",
    position: "0.11578557161317984m 0.09527933152455859m -0.08153555754222563m",
    normal: "-0.002673148743011994m -0.006651030167098989m 0.9999743087067358m",
    article: {
      title: "野舍帐篷酒店",
      subtitle: "星空营地 · 沉浸式山居",
      image:
        "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=800&h=500&fit=crop&auto=format",
      paragraphs: [
        "野舍帐篷酒店位于景区高处开阔营地，每顶帐篷独立成院，夜可观星、晨可看云海，是沉浸式山居度假的理想之选。",
      ],
      sections: [
        { title: "星空穹顶帐篷", text: "约 40㎡，透明穹顶躺床观星，配独立卫浴、地暖与山景露台。参考价 1280 元/晚（含双早）。" },
        { title: "云海景观房", text: "约 35㎡，一线云海视野，落地窗 + 观景浴缸，配露台茶座。参考价 980 元/晚（含双早）。" },
        { title: "亲子家庭帐篷", text: "约 50㎡，一大床 + 一儿童床，配儿童洗漱用品与户外游戏区。参考价 1180 元/晚（含三早）。" },
        { title: "配套体验", text: "傍晚篝火晚会、露天电影、下午茶与山野 BBQ；提供接驳车、行李搬运与管家服务。" },
        { title: "预订贴士", text: "全天办理入住 14:00 起、退房 12:00 前；房量有限，节假日建议提前 3–7 天预订。" },
      ],
    },
  },
  {
    id: "toilet",
    label: "智慧厕所",
    position: "0.23245439618059993m 0.025664123837211728m -0.334880765408496m",
    normal: "0.024673690658320774m 0.996700165673608m 0.07733038688316364m",
    article: {
      title: "智慧厕所",
      subtitle: "实时坑位显示 · 环境监测",
      image:
        "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=800&h=500&fit=crop&auto=format",
      paragraphs: [
        "景区智慧公厕融合物联网与环境监测，让如厕更省心。门口大屏实时显示空位，减少排队与找厕烦恼。",
      ],
      sections: [
        { title: "实时坑位显示", text: "入口电子屏与小程序同步显示每个隔间占用情况。", live: { total: 6 } },
        { title: "环境智能监测", text: "自动监测氨气、硫化氢等异味指标与温湿度，超标即触发新风与除臭，保持空气清新。" },
        { title: "人性化配套", text: "设无障碍卫生间、第三卫生间与母婴室，配备免费厕纸、洗手液、烘干机与直饮水。" },
        { title: "自动清洁", text: "定时冲洗地面与除味消毒，保洁人员响应提示即时补给，全程干净整洁。" },
        { title: "开放时间", text: "全天 24 小时开放。" },
      ],
    },
  },
];

function SceneModel() {
  const [activeSpot, setActiveSpot] = useState<Hotspot | null>(null);

  return (
    <section className="relative w-full px-4 mb-5">
      <div className="relative rounded-2xl overflow-hidden border border-[#9bc8f5] shadow-xl shadow-[#1769c2]/15" style={{ minHeight: 440 }}>
        {/* 真实 3D 景区模型（未设置 MODEL_URL 时显示占位图） */}
        {MODEL_URL ? (
          <model-viewer
            src={MODEL_URL}
            poster={MODEL_POSTER}
            alt="景区3D全景模型"
            camera-controls
            auto-rotate
            shadow-intensity="1"
            exposure="1"
            className="absolute inset-0"
            style={{ width: "100%", height: "100%", backgroundColor: "#ddecfb" }}
          >
            {/* 3D 热点：贴合模型坐标，点击打开科普页（无坐标的暂不渲染） */}
            {HOTSPOTS.filter((h) => h.position).map((h) => (
              <button
                key={h.id}
                slot={`hotspot-${h.id}`}
                data-position={stripUnits(h.position)}
                data-normal={stripUnits(h.normal)}
                onClick={() => setActiveSpot(h)}
                className="hotspot group"
                aria-label={`${h.label} 科普`}
              >
                <span className="hotspot-dot" />
                <span className="hotspot-label">{h.label}</span>
              </button>
            ))}
          </model-viewer>
        ) : (
          <img
            src={MODEL_POSTER}
            alt="景区3D全景模型占位图"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* 顶部柔和白色渐变，保证文字可读 */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#d7eaff]/75 via-transparent to-[#c7e2fb]/45 pointer-events-none" />

        {/* 扫描线 */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="scan-line absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#2b7de9]/50 to-transparent" />
        </div>

        {/* 网格叠加 */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(43,125,233,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(43,125,233,0.5) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        {/* 四角标记 */}
        {["top-2 left-2", "top-2 right-2", "bottom-2 left-2", "bottom-2 right-2"].map((pos, i) => (
          <div key={i} className={`absolute ${pos} w-5 h-5 pointer-events-none`}>
            <div
              className="w-full h-full border-[#2b7de9]"
              style={{
                borderTopWidth: i < 2 ? 2 : 0,
                borderBottomWidth: i >= 2 ? 2 : 0,
                borderLeftWidth: i % 2 === 0 ? 2 : 0,
                borderRightWidth: i % 2 === 1 ? 2 : 0,
              }}
            />
          </div>
        ))}

        {/* 顶部：模型标签 */}
        <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-[#1769c2]/90 px-3 py-1.5 shadow-md backdrop-blur">
          <div className="w-1.5 h-1.5 rounded-full bg-[#8ee7ff] animate-pulse" />
          <span className="text-[10px] font-mono text-white uppercase tracking-[0.2em]">
            LIVE · 3D MODEL
          </span>
        </div>

        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
          <span
            className="text-[10px] font-semibold tracking-[0.3em] text-[#1769c2]"
            style={{ writingMode: "vertical-rl", textOrientation: "upright", textShadow: "0 0 4px white, 0 0 8px white" }}
          >
            放大点击查看介绍
          </span>
        </div>

      </div>

      {/* 热点二级详情页 */}
      {activeSpot && <SpotDetail spot={activeSpot} onClose={() => setActiveSpot(null)} />}
    </section>
  );
}

function Carousel({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const count = images.length;

  const go = (i: number) => setIndex((i + count) % count);

  // 自动轮播
  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 4000);
    return () => clearInterval(t);
  }, [count]);

  return (
    <div
      className="relative rounded-2xl overflow-hidden border border-[#d9e6f2] shadow-sm"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (dx > 40) go(index - 1);
        else if (dx < -40) go(index + 1);
        touchX.current = null;
      }}
    >
      {/* 图片轨道 */}
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {images.map((src, i) => (
          <img
            key={i}
            src={src}
            alt={`${title} 图 ${i + 1}`}
            className="w-full flex-shrink-0 object-cover"
            style={{ height: 200 }}
          />
        ))}
      </div>

      {/* 左右切换 */}
      <button
        onClick={() => go(index - 1)}
        className="absolute top-1/2 -translate-y-1/2 left-2 w-8 h-8 rounded-full bg-white/80 backdrop-blur flex items-center justify-center shadow"
        aria-label="上一张"
      >
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <path d="M12 4l-6 6 6 6" stroke="#12293f" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        onClick={() => go(index + 1)}
        className="absolute top-1/2 -translate-y-1/2 right-2 w-8 h-8 rounded-full bg-white/80 backdrop-blur flex items-center justify-center shadow"
        aria-label="下一张"
      >
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
          <path d="M8 4l6 6-6 6" stroke="#12293f" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* 指示点 */}
      <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
        {images.map((_, i) => (
          <button
            key={i}
            onClick={() => go(i)}
            className={`h-1.5 rounded-full transition-all ${
              i === index ? "w-4 bg-white" : "w-1.5 bg-white/60"
            }`}
            aria-label={`第 ${i + 1} 张`}
          />
        ))}
      </div>
    </div>
  );
}

// 实时坑位播报（如 3/6），模拟每几秒刷新一次
function LiveStalls({ total }: { total: number }) {
  const [used, setUsed] = useState(() => Math.floor(total / 2));

  useEffect(() => {
    const t = setInterval(() => {
      setUsed((u) => {
        const next = u + (Math.random() > 0.5 ? 1 : -1);
        return Math.max(0, Math.min(total, next));
      });
    }, 3000);
    return () => clearInterval(t);
  }, [total]);

  const free = total - used;

  return (
    <div className="mt-2.5 ml-3.5 rounded-xl border border-[#d9e6f2] bg-[#f4f9ff] px-3 py-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-mono text-[#3a5b78]">实时坑位播报</span>
        </div>
        <span className="text-[11px] font-mono text-[#6d879f]">每 3 秒刷新</span>
      </div>
      <div className="mt-1.5 flex items-end gap-3">
        <div className="font-mono">
          <span className="text-[26px] font-bold text-[#2b7de9] data-flicker">{free}</span>
          <span className="text-[15px] font-bold text-[#9db4c9]"> / {total}</span>
        </div>
        <div className="text-[11px] text-[#6d879f] pb-1.5">
          空闲 {free} · 使用中 {used}
        </div>
      </div>
      {/* 坑位格 */}
      <div className="mt-2 flex gap-1.5">
        {Array.from({ length: total }).map((_, i) => (
          <div
            key={i}
            className="flex-1 h-1.5 rounded-full transition-colors"
            style={{ background: i < free ? "#2b7de9" : "#d9e6f2" }}
          />
        ))}
      </div>
    </div>
  );
}

// 数字人「云宝」全屏对话界面（可复用）
function ChatOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [truncated, setTruncated] = useState(false);
  const [sources, setSources] = useState<ChatSource[]>([]);
  const [voiceState, setVoiceState] = useState<"idle" | "ready" | "playing" | "error">("idle");
  const [audioTruncated, setAudioTruncated] = useState(false);
  const [inputVoiceState, setInputVoiceState] = useState<"idle" | "recording" | "recognizing">("idle");
  const [avatarState, setAvatarState] = useState<"idle" | "tilt" | "smile">("idle");
  const active = useRef<AbortController | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const introAudio = useRef<HTMLAudioElement | null>(null);
  const avatarTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const welcomeRun = useRef(0);
  const recorder = useRef<VoiceRecording | null>(null);
  const voiceRequest = useRef<AbortController | null>(null);
  const recordingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bottom = useRef<HTMLDivElement | null>(null);

  function clearRecording() {
    if (recordingTimer.current) clearTimeout(recordingTimer.current);
    recordingTimer.current = null;
    void recorder.current?.cancel();
    recorder.current = null;
    voiceRequest.current?.abort();
    voiceRequest.current = null;
    setInputVoiceState("idle");
  }

  function clearAvatarTimer() {
    if (avatarTimer.current) clearTimeout(avatarTimer.current);
    avatarTimer.current = null;
  }

  function clearWelcome(resetAvatar = true) {
    welcomeRun.current++;
    if (introAudio.current) {
      introAudio.current.pause();
      introAudio.current.onended = null;
      introAudio.current.onerror = null;
      introAudio.current.removeAttribute("src");
      introAudio.current.load();
      introAudio.current = null;
    }
    if (resetAvatar) setAvatarState("idle");
  }

  function smileThenIdle() {
    clearAvatarTimer();
    setAvatarState("smile");
    avatarTimer.current = setTimeout(() => { setAvatarState("idle"); avatarTimer.current = null; }, 1800);
  }

  async function playWelcome() {
    clearWelcome(false);
    clearAvatarTimer();
    const run = ++welcomeRun.current;
    setAvatarState("tilt");
    try {
      const src = await loadNarrationAudio(CHAT_WELCOME);
      if (welcomeRun.current !== run) return;
      const player = new Audio(src);
      introAudio.current = player;
      player.preload = "auto";
      player.onended = () => { if (welcomeRun.current === run) { introAudio.current = null; setAvatarState("idle"); } };
      player.onerror = () => { if (welcomeRun.current === run) { introAudio.current = null; setAvatarState("idle"); } };
      await player.play();
    } catch {
      if (welcomeRun.current === run) {
        avatarTimer.current = setTimeout(() => { setAvatarState("idle"); avatarTimer.current = null; }, 1800);
      }
    }
  }

  function clearAudio() {
    clearAvatarTimer();
    if (audio.current) {
      audio.current.pause();
      audio.current.removeAttribute("src");
      audio.current.load();
      audio.current = null;
    }
    setVoiceState("idle");
    setAudioTruncated(false);
    setAvatarState("idle");
  }

  function installAudio(base64: string) {
    const player = new Audio(`data:audio/mpeg;base64,${base64}`);
    player.preload = "auto";
    player.onplay = () => { clearAvatarTimer(); setAvatarState("idle"); setVoiceState("playing"); };
    player.onpause = () => { if (!player.ended) setVoiceState("ready"); };
    player.onended = () => { setVoiceState("ready"); smileThenIdle(); };
    player.onerror = () => { setAvatarState("idle"); setVoiceState("error"); };
    audio.current = player;
    setVoiceState("ready");
    // Mobile browsers may block autoplay; the visible play button remains available.
    void player.play().catch(() => setVoiceState("ready"));
  }

  function toggleAudio() {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) player.pause();
    else {
      if (player.ended) player.currentTime = 0;
      void player.play().catch(() => setVoiceState("error"));
    }
  }

  // Prepare the fixed greeting before the user opens the panel, so playback can
  // begin immediately from the click that opens the digital-human interface.
  useEffect(() => { void loadNarrationAudio(CHAT_WELCOME).catch(() => undefined); }, []);

  useEffect(() => {
    if (open) {
      void playWelcome();
    } else {
      active.current?.abort();
      active.current = null;
      setPending(false);
      clearAudio();
      clearRecording();
      clearWelcome();
    }
    return () => { active.current?.abort(); active.current = null; clearAudio(); clearRecording(); clearWelcome(); clearAvatarTimer(); };
  }, [open]);

  useEffect(() => { if (open) bottom.current?.scrollIntoView({ block: "end" }); }, [messages, pending, error, open]);

  async function send(retry = false, spokenQuestion?: string) {
    if (active.current) return;
    const question = (spokenQuestion ?? input).trim();
    if (!retry && (!question || question.length > 1000)) return;
    // A failed/cancelled last question is replaced when the user sends a new one.
    const completed = messages.at(-1)?.role === "user" ? messages.slice(0, -1) : messages;
    const next: ChatMessage[] = retry ? messages : [...completed, { role: "user", content: question }];
    if (!next.length || next.at(-1)?.role !== "user") return;
    const controller = new AbortController();
    active.current = controller;
    setMessages(next);
    setPending(true);
    setError("");
    setTruncated(false);
    setSources([]);
    clearWelcome();
    clearAudio();
    if (!retry) setInput("");
    try {
      // Five completed turns plus the current question; cap older context by size.
      let history = next.slice(-11);
      while (history.length > 1 && history.reduce((n, m) => n + m.content.length, 0) > 16000) history = history.slice(2);
      const result = await askYunbao(history, controller.signal);
      if (active.current !== controller) return;
      setMessages([...next, { role: "assistant", content: result.answer }]);
      setTruncated(result.truncated);
      setSources(result.sources);
      setAudioTruncated(result.audioTruncated);
      if (result.audio) installAudio(result.audio);
      else if (result.voiceError) setVoiceState("error");
    } catch (err) {
      if (active.current !== controller || controller.signal.aborted) return;
      setError(err instanceof Error && err.name === "TimeoutError" ? "等待回答超时，请重试。"
        : err instanceof TypeError ? "网络连接失败，请检查网络后重试。"
        : err instanceof Error ? err.message : "发送失败，请重试。");
    } finally {
      if (active.current === controller) { active.current = null; setPending(false); }
    }
  }

  async function finishVoiceRecording() {
    if (!recorder.current) return;
    if (recordingTimer.current) clearTimeout(recordingTimer.current);
    recordingTimer.current = null;
    const current = recorder.current;
    recorder.current = null;
    setInputVoiceState("recognizing");
    const controller = new AbortController();
    voiceRequest.current = controller;
    try {
      const recording = await current.stop();
      const text = await transcribeVoice(recording, controller.signal);
      if (voiceRequest.current !== controller) return;
      setInput(text);
      setInputVoiceState("idle");
      voiceRequest.current = null;
      await send(false, text);
    } catch (err) {
      if (voiceRequest.current !== controller || controller.signal.aborted) return;
      setError(err instanceof DOMException && err.name === "NotAllowedError" ? "请允许浏览器使用麦克风后重试。"
        : err instanceof Error ? err.message : "语音识别失败，请重试。");
      voiceRequest.current = null;
      setInputVoiceState("idle");
    }
  }

  async function toggleVoiceRecording() {
    if (inputVoiceState === "recording") { await finishVoiceRecording(); return; }
    if (inputVoiceState !== "idle" || pending) return;
    setError("");
    try {
      recorder.current = await startVoiceRecording();
      setInputVoiceState("recording");
      recordingTimer.current = setTimeout(() => { void finishVoiceRecording(); }, 15000);
    } catch (err) {
      setError(err instanceof DOMException && err.name === "NotAllowedError" ? "请允许浏览器使用麦克风后重试。"
        : err instanceof Error ? err.message : "无法启动麦克风。");
    }
  }

  function resetChat() {
    active.current?.abort();
    active.current = null;
    setPending(false); setMessages([]); setError(""); setInput(""); setTruncated(false); setSources([]); clearWelcome(); clearAudio(); clearRecording();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col pt-14 pb-5" style={{ background: "#f2f7fc" }}>
      <div className="h-[86px] flex-shrink-0 flex items-center gap-3 px-4 border-y border-[#d9e6f2] bg-white/90 backdrop-blur shadow-sm">
        <button onClick={() => { clearWelcome(); clearAudio(); onClose(); }} aria-label="关闭云宝对话" className="text-[#6d879f] hover:text-[#12293f]">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M12 4l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-[#12293f]">云宝 AI 向导</div>
          <div className="text-[11px] text-[#2b7de9] flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> {inputVoiceState === "recording" ? "正在聆听…" : inputVoiceState === "recognizing" ? "正在识别语音…" : pending ? "正在思考…" : voiceState === "playing" ? "正在语音回答…" : "文字与语音交流"}
          </div>
        </div>
        <button onClick={resetChat} className="text-xs text-[#2b7de9] whitespace-nowrap">新对话</button>
      </div>

      <div className="h-[150px] flex-shrink-0 relative flex items-center justify-center overflow-visible" aria-label="数字人云宝">
        <div className="absolute w-40 h-24 rounded-full bg-[#8dccff]/25 blur-2xl" />
        <img
          src={avatarState === "tilt" ? YUNBAO_TILT_GIF : avatarState === "smile" ? YUNBAO_SMILE_GIF : DIGITAL_HUMAN_GIF}
          alt="数字向导云宝"
          className="relative w-44 h-44 object-contain float-anim"
          style={{ filter: "drop-shadow(0 14px 22px rgba(28, 92, 160, 0.24))" }}
        />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 flex flex-col gap-3 scroll-smooth" role="log" aria-label="云宝聊天记录" aria-live="polite">
        <div className="bg-white border border-[#d9e6f2] rounded-2xl p-3.5 text-[13px] text-[#1c3651] leading-relaxed">
          {CHAT_WELCOME}
        </div>
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap break-words px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed ${
                m.role === "user"
                  ? "bg-[#2b7de9] text-white rounded-tr-sm"
                  : "bg-white text-[#1c3651] border border-[#d9e6f2] rounded-tl-sm shadow-sm"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {pending && <div role="status" className="text-[13px] text-[#6d879f]">云宝正在思考，请稍候…</div>}
        {truncated && <p className="text-xs text-[#6d879f]">回答较长，您可以发送“请继续”。</p>}
        {sources.length > 0 && (
          <div className="rounded-xl border border-[#d9e6f2] bg-white/80 p-3">
            <div className="mb-1.5 text-[11px] font-semibold text-[#3a5b78]">本次参考</div>
            <div className="flex flex-wrap gap-1.5">
              {sources.map((source) => (
                <span key={source.id} title={`${source.source}｜${source.status}`} className="rounded-full bg-[#e6f0fb] px-2 py-1 text-[10px] text-[#2b5f91]">
                  {source.id} · {source.title}
                </span>
              ))}
            </div>
          </div>
        )}
        {(voiceState === "ready" || voiceState === "playing") && (
          <div className="self-start flex flex-col gap-1.5">
            <button
              onClick={toggleAudio}
              className="inline-flex items-center gap-2 rounded-full border border-[#b9d4ef] bg-white px-3 py-2 text-xs font-semibold text-[#2b7de9] shadow-sm active:scale-[0.98]"
              aria-label={voiceState === "playing" ? "暂停语音回答" : "播放语音回答"}
            >
              {voiceState === "playing" ? (
                <><span className="inline-block w-2 h-3 border-x-2 border-[#2b7de9]" /> 暂停回答</>
              ) : (
                <><span className="text-sm leading-none">▶</span> {audio.current?.ended ? "重新播放" : "播放回答"}</>
              )}
            </button>
            {audioTruncated && <span className="pl-1 text-[10px] text-[#6d879f]">语音播报精简版，完整内容请查看文字回答。</span>}
          </div>
        )}
        {voiceState === "error" && <div className="text-[11px] text-[#8a6a35]">语音生成或播放失败，文字回答不受影响。</div>}
        {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>}
        {!pending && messages.at(-1)?.role === "user" && <button onClick={() => void send(true)} className="self-start text-sm text-[#2b7de9]">重试上一条问题</button>}
        <div ref={bottom} />
      </div>

      <div className="mx-3 mt-2 px-2.5 py-2.5 flex-shrink-0 rounded-2xl border border-[#c9dcef] bg-white/90 backdrop-blur shadow-[0_8px_24px_rgba(40,91,145,0.10)] flex gap-2 items-center">
        <button
          onClick={() => void toggleVoiceRecording()}
          disabled={pending || inputVoiceState === "recognizing"}
          aria-label={inputVoiceState === "recording" ? "结束录音并提问" : "使用语音提问"}
          className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border disabled:opacity-40 ${inputVoiceState === "recording" ? "bg-red-500 border-red-500 animate-pulse" : "bg-white border-[#b9d4ef]"}`}
        >
          {inputVoiceState === "recording" ? <span className="w-3 h-3 rounded-sm bg-white" /> : (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="8" y="3" width="8" height="12" rx="4" stroke="#2b7de9" strokeWidth="1.8" />
              <path d="M5 11a7 7 0 0014 0M12 18v3M9 21h6" stroke="#2b7de9" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          )}
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); void send(); } }}
          maxLength={1000}
          aria-label="向云宝提问"
          placeholder={inputVoiceState === "recording" ? "再次点击红色按钮结束录音" : inputVoiceState === "recognizing" ? "正在识别语音…" : "问问云宝…"}
          disabled={inputVoiceState !== "idle"}
          autoFocus
          className="flex-1 min-w-0 bg-[#eef4fb] border border-[#d9e6f2] rounded-xl px-4 py-2.5 text-[13px] text-[#12293f] placeholder:text-[#9db4c9] outline-none focus:border-[#2b7de9]/60"
        />
        <button
          onClick={() => void send()}
          disabled={pending || inputVoiceState !== "idle" || !input.trim()}
          aria-label="发送问题"
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 disabled:opacity-40"
          style={{ background: "linear-gradient(135deg, #2b7de9, #38bdf8)" }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M2 8l12-6-6 12V9L2 8z" fill="white" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// 右下角悬浮数字人入口
function DigitalHumanFab({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="absolute bottom-44 right-3 z-40 w-28 h-28 active:scale-95 transition-transform"
      style={{ filter: "drop-shadow(0 10px 20px rgba(20,60,110,0.3))" }}
      aria-label="唤起数字人云宝"
    >
      <img src={DIGITAL_HUMAN_GIF} alt="数字向导云宝" className="w-full h-full object-contain float-anim" />
    </button>
  );
}

function SpotDetail({ spot, onClose }: { spot: Hotspot; onClose: () => void }) {
  const { article } = spot;
  const gallery = article.gallery?.length ? article.gallery : [article.image];
  const artifact = article.artifact;
  const mapImage = article.map ?? HAND_DRAWN_MAP;
  const [chatOpen, setChatOpen] = useState(false);

  const narration = useNarration(article.paragraphs.join("").trim());

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ background: "#f2f7fc" }}>
      {/* 顶部大图 */}
      <div className="relative h-56 flex-shrink-0">
        <img
          src={article.image}
          alt={article.title}
          className="w-full h-full object-cover"
          style={{ objectPosition: article.imagePos ?? "center" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/25" />
        <button
          onClick={onClose}
          className="absolute top-12 left-4 w-9 h-9 rounded-full bg-white/85 backdrop-blur flex items-center justify-center shadow"
          aria-label="返回"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M12 4l-6 6 6 6" stroke="#12293f" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="absolute bottom-4 left-4 right-4">
          <h2
            className="font-['Noto_Serif_SC'] text-2xl font-bold text-white"
            style={{ textShadow: "0 2px 10px rgba(0,0,0,0.7), 0 1px 2px rgba(0,0,0,0.9)" }}
          >
            {article.title}
          </h2>
          <p
            className="text-[12px] text-white mt-0.5"
            style={{ textShadow: "0 1px 6px rgba(0,0,0,0.8), 0 1px 2px rgba(0,0,0,0.9)" }}
          >
            {article.subtitle}
          </p>
        </div>
      </div>

      {/* 可滚动正文 */}
      <div className="flex-1 overflow-y-auto">
        {/* 3D 文物模型（仅部分景点有：观云台、问仙峰） */}
        {artifact && (
          <div className="px-5 py-2.5">
            <div className="flex items-center gap-2 mb-3">
              <span className="inline-block rounded-full bg-[#2b7de9]" style={{ width: 4, height: 18 }} />
              <h3 className="font-['Noto_Serif_SC'] text-base font-semibold text-[#12293f]">数字文物</h3>
            </div>
            <div className="rounded-2xl overflow-hidden border border-[#d9e6f2] bg-white shadow-sm">
              <model-viewer
                src={artifact.src}
                poster={artifact.poster}
                alt={artifact.name}
                camera-controls
                auto-rotate
                shadow-intensity="1"
                exposure="1"
                tone-mapping="neutral"
                style={{ width: "100%", height: 260, backgroundColor: "#eef4fb" }}
              />
              <div className="px-4 py-3 border-t border-[#d9e6f2]">
                <div className="text-[14px] font-semibold text-[#12293f]">{artifact.name}</div>
                <div className="text-[12px] text-[#6d879f] mt-0.5 leading-relaxed">{artifact.desc}</div>
              </div>
            </div>
          </div>
        )}

        {/* 图文介绍 */}
        <div className="px-5 pt-4 pb-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-block rounded-full bg-[#2b7de9]" style={{ width: 4, height: 18 }} />
            <h3 className="font-['Noto_Serif_SC'] text-base font-semibold text-[#12293f]">景点介绍</h3>
          </div>

          <div className="mb-3 text-xs text-[#3a5b78]" role="status" aria-live="polite">
            {narration.status === "loading" && "正在准备语音讲解…"}
            {narration.status === "playing" && "云宝正在讲解…"}
            {narration.status === "done" && "本次讲解已结束"}
            {narration.status === "blocked" && (
              <button className="text-[#2b7de9] underline" onClick={narration.play}>
                点击播放景点介绍
              </button>
            )}
            {narration.status === "error" && (
              <span>语音暂不可用：{narration.error}</span>
            )}
          </div>

          {/* 导语 */}
          {article.paragraphs.map((p, i) => (
            <p key={i} className="text-[14px] leading-7 text-[#3a5b78] mb-4">
              {p}
            </p>
          ))}

          {/* 分模块指南 */}
          {article.sections && (
            <div className="rounded-2xl border border-[#d9e6f2] bg-white divide-y divide-[#eef4fb] overflow-hidden">
              {article.sections.map((s) => (
                <div key={s.title} className="px-4 py-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#2b7de9]" />
                    <h4 className="text-[13px] font-semibold text-[#2b7de9]">{s.title}</h4>
                  </div>
                  <p className="text-[13px] leading-6 text-[#1c3651] pl-3.5">{s.text}</p>
                  {s.live && <LiveStalls total={s.live.total} />}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 图片轮播 */}
        {gallery.length > 1 && (
          <div className="px-5 pb-5">
            <Carousel images={gallery} title={article.title} />
          </div>
        )}

        {/* 底部：手绘导航地图（点击底图跳转高德导航） */}
        <div className="px-5 pb-10">
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-block rounded-full bg-[#2b7de9]" style={{ width: 4, height: 18 }} />
            <h3 className="font-['Noto_Serif_SC'] text-base font-semibold text-[#12293f]">到这里去</h3>
          </div>
          <a
            href={buildMapLink(article)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => narration.stop()}
            className="block relative rounded-2xl overflow-hidden border border-[#d9e6f2] shadow-sm active:scale-[0.99] transition-transform"
            aria-label={`导航到${article.title}`}
          >
            <img
              src={mapImage}
              alt={`${article.title}手绘导览图`}
              className="w-full object-cover"
              style={{ height: 120 }}
            />
            {/* 底部压暗，保证提示条可读 */}
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />
            {/* 目的地定位标记 */}
            <div className="absolute left-1/2 top-2 -translate-x-1/2 flex items-center gap-1">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="drop-shadow float-anim">
                <path d="M12 22s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z" fill="#2b7de9" stroke="white" strokeWidth="1.6" strokeLinejoin="round" />
                <circle cx="12" cy="11" r="2.6" fill="white" />
              </svg>
              <span className="px-2 py-0.5 rounded-full bg-white/90 backdrop-blur border border-[#d9e6f2] shadow text-[11px] font-semibold text-[#12293f] whitespace-nowrap">
                {article.title}
              </span>
            </div>
            {/* 底部提示条 */}
            <div className="absolute bottom-0 left-0 right-0 px-3 py-2.5 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-white drop-shadow">点击地图 · 一键导航</span>
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-white text-[11px] font-semibold" style={{ background: "linear-gradient(135deg, #2b7de9, #38bdf8)" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M4 12l16-7-7 16-2-7-7-2z" fill="white" />
                </svg>
                高德导航
              </span>
            </div>
          </a>
        </div>
      </div>

      {/* 右下角悬浮数字人入口 */}
      {!chatOpen && <DigitalHumanFab onClick={() => { narration.stop(); setChatOpen(true); }} />}

      {/* 数字人交互界面 */}
      <ChatOverlay open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}

function AIChat() {
  const [chatOpen, setChatOpen] = useState(false);

  return (
    <>
      {/* AI 交互入口：左侧输入框 + 右侧正方形数字人 GIF，等高 */}
      <section className="px-4 pb-6 mt-20">
        <div className="flex items-stretch gap-3 h-16">
          {/* 左侧输入框（点击进入交互界面） */}
          <button
            onClick={() => setChatOpen(true)}
            className="flex-1 h-full rounded-2xl px-4 flex items-center gap-3 text-left transition-all active:scale-[0.99] border border-[#65b8f4]/50 shadow-lg shadow-[#1769c2]/20"
            style={{ background: "linear-gradient(135deg, #1769c2 0%, #2b8fe8 62%, #43b8ee 100%)" }}
          >
            <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 bg-white/20 border border-white/30">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M12 3C7.03 3 3 6.58 3 11c0 2.4 1.2 4.55 3.1 6.02L5.4 20.6c-.1.35.27.65.58.46L10 18.7c.64.13 1.3.2 2 .2 4.97 0 9-3.58 9-8s-4.03-8-9-8z" fill="white" opacity="0.95"/>
                <circle cx="8.5" cy="11" r="1.1" fill="#1769c2"/>
                <circle cx="12" cy="11" r="1.1" fill="#1769c2"/>
                <circle cx="15.5" cy="11" r="1.1" fill="#1769c2"/>
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-semibold text-white truncate">问问云宝…</div>
              <div className="text-[10px] text-white/75 truncate">景区问答 · 路线规划 · 实时资讯</div>
            </div>
          </button>

          {/* 右侧正方形数字人 GIF */}
          <button
            onClick={() => setChatOpen(true)}
            className="w-32 h-32 rounded-2xl overflow-hidden relative flex-shrink-0 self-end"
            style={{ marginTop: -64 }}
            aria-label="唤起数字人云宝"
          >
            <img src={DIGITAL_HUMAN_GIF} alt="数字向导云宝" className="w-full h-full object-contain" />
            <span className="absolute bottom-1 right-1 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/85 backdrop-blur border border-[#d9e6f2]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[8px] font-mono text-[#3a5b78]">云宝</span>
            </span>
          </button>
        </div>
      </section>

      {/* 全屏对话界面 */}
      <ChatOverlay open={chatOpen} onClose={() => setChatOpen(false)} />
    </>
  );
}

export default function App() {
  return (
    <div
      className="relative min-h-full w-full overflow-x-hidden"
      style={{
        background: "linear-gradient(180deg, #f7fbff 0%, #eaf2fb 100%)",
        maxWidth: 430,
        margin: "0 auto",
      }}
    >
      {/* Header */}
      <header className="relative z-10 flex items-center px-4 pt-20 pb-4">
        <div>
          <h1 className="font-['Noto_Serif_SC'] text-xl font-bold text-[#12293f] cyan-glow">
            云栖山境
            <span className="text-[#2b7de9]">智游</span>
          </h1>
        </div>
      </header>

      {/* Visitor stats strip */}
      <div className="relative z-10 mx-4 mb-5 glass-card rounded-xl px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div>
            <div className="text-[10px] text-[#6d879f] font-mono">今日游客</div>
            <div className="text-[14px] font-bold text-[#12293f] font-mono data-flicker">3,412</div>
          </div>
          <div className="h-6 w-px bg-[#d9e6f2]" />
          <div>
            <div className="text-[10px] text-[#6d879f] font-mono">景区指数</div>
            <div className="text-[14px] font-bold text-[#2b7de9] font-mono">优 · 舒适</div>
          </div>
          <div className="h-6 w-px bg-[#d9e6f2]" />
          <div>
            <div className="text-[10px] text-[#6d879f] font-mono">开放状态</div>
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <div className="text-[13px] font-bold text-emerald-600 font-mono">正常开放</div>
            </div>
          </div>
        </div>
      </div>

      {/* 3D Scene Model */}
      <SceneModel />

      {/* AI Chat Entry (fixed bottom bar) */}
      <AIChat />
    </div>
  );
}