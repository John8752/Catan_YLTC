---
name: 星间 Astrology
description: 真实宇宙中的个人星盘与温和、可追溯的中文解读。
colors:
  space: "#060c17"
  birth-surface: "#0b1422"
  reading-surface: "#0b1525"
  field: "#101827"
  warm-text: "#f2eddf"
  reading-text: "#dde5f3"
  supporting-text: "#aebed7"
  primary: "#ead0a4"
  primary-hover: "#f5dfb9"
  primary-ink: "#172133"
  focus: "#eed2a1"
  selected-theme: "#e8cfa3"
  error-text: "#ffc6ae"
  wheel-line: "#d4b887"
typography:
  display:
    fontFamily: '"Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "clamp(2.25rem, 4.8vw, 4.25rem)"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: ".015em"
  headline:
    fontFamily: '"Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.5
  title:
    fontFamily: '"Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: '"Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.9
  label:
    fontFamily: '"Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: ".875rem"
    fontWeight: 500
    lineHeight: 1.428571
  supporting:
    fontFamily: '"Noto Sans SC Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
    fontSize: ".75rem"
    fontWeight: 400
    lineHeight: 1.625
rounded:
  lg: ".75rem"
  xl: "1rem"
  full: "9999px"
spacing:
  "1": ".25rem"
  "2": ".5rem"
  "2.5": ".625rem"
  "3": ".75rem"
  "4": "1rem"
  "5": "1.25rem"
  "6": "1.5rem"
  "7": "1.75rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.xl}"
    padding: ".625rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  field:
    backgroundColor: "{colors.field}"
    rounded: "{rounded.xl}"
    padding: ".75rem"
  birth-panel:
    backgroundColor: "rgb(11 20 34 / 95%)"
    rounded: "{rounded.xl}"
    padding: "1.5rem 1.25rem"
  reading-panel:
    backgroundColor: "rgb(11 21 37 / 95%)"
    textColor: "{colors.reading-text}"
    rounded: "{rounded.xl}"
    padding: "1.5rem 1.25rem"
  theme-active:
    textColor: "#f7db9e"
    rounded: ".625rem"
    padding: "0 .5rem"
  planet-active:
    backgroundColor: "{colors.selected-theme}"
    textColor: "#182133"
    rounded: "{rounded.lg}"
  reading-trigger:
    backgroundColor: "{colors.selected-theme}"
    textColor: "#152033"
    rounded: "{rounded.xl}"
    padding: ".625rem 1rem"
---

# Design System: 星间 Astrology

## Overview

**Creative North Star: "在真实宇宙中遇见自己的星盘"**

深靛黑的空间、可辨认的天体表面与环绕星空建立沉浸感，淡金星盘几何与暖白中文建立个人阅读的距离。用户已确认写实宇宙和固定舞台方向；本文件记录当前实现的实际样式，作用域仅为 `apps/web/src/games/astrology`。继承应用的本地中文字体、React、Tailwind v4 与 Radix 交互基础，不把平台的木桌、羊皮纸配色带入此空间，也不改变其他游戏的视觉。

真实纹理负责空间的丰富度，多颗天体持续存在于同一三维场景，选择时由镜头抬升飞越并靠近目标。固定舞台上的 SVG 星盘、天体选择与主题控制保持可达，长文通过主动打开的阅读弹窗呈现。解读语气温和、有洞察力，给用户留下认同或保留判断的空间。当前实际分发的是 Solar System Scope / INOVE 的银河与天体纹理；NASA/ESA 是研究参考。冥王星使用无观测纹理的展示球体。展示中的大小、距离和轨道经过压缩构图，权威出生位置由 SVG 星盘呈现。

**Key Characteristics:**

- 本地真实天文纹理、深色空间与少量淡金交互。
- 同一中文无衬线字体，长正文疏朗、辅助信息收敛。
- 固定宇宙舞台、多天体空间与显式打开的 DOM 阅读弹窗。
- 抬升飞越连接天体，阅读、暂停和减少动态模式保持稳定。

## Colors

冷暗蓝背景承托暖白文字，淡金标记主要行动、当前主题和星盘细线；天体自身保留独立的自然色彩。

### Primary

- **星光淡金** (`primary`, `primary-hover`, `primary-ink`) 用于继续、揭盘与入口行动，深色字维持实心按钮的可读性。
- **选择淡金** (`selected-theme`) 用于天体选择的按下状态与“打开解读”按钮。主题当前项采用较亮金色文字和下划线。
- **聚焦光** (`focus`) 用于字段边线、按钮键盘焦点与光标。
- **星盘黄铜线** (`wheel-line`) 勾勒 SVG 圆环与中心几何，通常附带透明度。

### Neutral

- **深空** (`space`) 是页面底色，也是渐变遮罩的基色。
- **出生资料层** (`birth-surface`) 与 **解读层** (`reading-surface`) 分别用于两类主要面板，实际面板以 95% 不透明度覆盖场景。
- **输入夜蓝** (`field`) 使原生日期、时间、搜索与笔记字段成为明确的操作区域。
- **暖白** (`warm-text`) 用于整体前景；**阅读白** (`reading-text`) 用于长篇 AI 正文；**辅助蓝灰** (`supporting-text`) 用于限制、状态和保存提示。
- **错误桃白** (`error-text`) 用于错误正文，搭配低透明度暖色底，不依靠颜色单独传达错误。

**The Focus Rule.** 淡金必须对应行动、选择、聚焦或星盘几何；真实天体表面不因 UI 配色而染成统一金色。

## Typography

**Display Font:** 本地 Noto Sans SC Variable，中文系统字体回退。
**Body Font:** 同一字体栈；不引入平台邀请语使用的衬线字或 Camel Up 的显示字体。

入口标题采用宋体风格，前小后大，短暂的淡金微光收束为清晰字形；减少动态时直接显示。功能标题略重，正文保持常规字重。中文阅读段落使用较大的行间留白，避免与背景星空争夺注意力。

### Hierarchy

- **Display** 对应入口两行标题。
- **Headline** 对应出生流程问题；步骤改变后标题接收焦点。
- **Title** 对应解读标题与场景天体名；场景名在宽视口增至 2.25rem。舞台上方的星盘资料标题使用正文尺寸。
- **Body** 对应解读段落；段落小标题为同尺寸、中等字重。
- **Label** 对应标准按钮、天体选择与表单说明。主题导航在窄视口使用辅助字号，1024px 起切换到标准标签字号。
- **Supporting** 对应隐私、来源、限制与保存状态；页脚另有实际使用的 11px 来源文字。SVG 保留独立的视图坐标字号，随整张盘一起缩放。

## Layout

入口和出生流程保留文档流，星盘阶段使用固定于视口的 `100dvh` 舞台并隐藏页面溢出。页面最大宽度为 1600px，手机横向内边距为 1rem，并取安全区与该值的较大者；上下基础内边距为 .5rem，640px 起横向留白为 2rem，1024px 起为 3rem。使用 CSS 逻辑视口与安全区，不按设备 DPR 放大控件。

入口手机构图将文案靠下，桌面将文案放在左侧、天体放在右侧。出生面板最大宽度为 450px，手机在上方保留至多 220px 的空间，天体仍可见。三组出生信息后单独核对资料，避免同时展示所有字段。

手机舞台的宇宙画布位于顶部 14dvh，宽度铺满，高度为 33dvh；底部组合 SVG 星盘、五列两排天体按钮、主题与阅读按钮。768px 起，星盘和天体控制位于左侧 40% 区域，宇宙画布位于右侧 60%，顶部为 12dvh、高度为 70dvh。画布上下采用透明遮罩柔和融入星空。舞台页脚隐藏，资料与来源仍可由顶部按钮打开。

手机星盘宽度取 76vw 与 36dvh 的较小值；768px 起取 37vw 与 59vh 的较小值。星盘保持统一 viewBox 和比例缩放，不单独放大字、点或刻度。底部控制区最大宽度为 56rem，窄视口居中换行，768px 起横向分布。“打开解读”在全部视口显式打开 Radix 弹窗，弹窗最大高度为 87dvh，长文只在弹窗内部纵向滚动。主要阅读面板内边距为纵向 1.5rem、横向 1.25rem；640px 起横向为 1.75rem。

## Elevation & Depth

深度来自共同场景中的多颗天体、真实表面光照、环绕银河和有高度变化的镜头飞行。压缩轨道在星盘阶段以低透明度细线呈现，构成空间参照。入口与表单保留方向性遮罩，固定舞台通过画布边缘遮罩融合背景；阅读弹窗使用实心深蓝底与共享模态遮罩保护长文阅读。当前实现没有玻璃模糊或泛光卡片体系。

### Shadow Vocabulary

- **阅读与表单的环境暗影** (`0 20px 70px #00000055`) 只用于两类主要面板，柔和分离内容与星空。

**The Stable Reading Rule.** 打开阅读弹窗时停止装饰性镜头环绕与飞行；关闭后返回同一舞台。暂停或减少动态模式也取消镜头飞越，直接定位目标；减少动态模式不播放星盘揭幕，信息无需等待动画结束。

镜头选择目标后采用平滑起止的插值，沿途抬升再落到目标视角，时长随距离在 1150–2200ms 之间变化。用户开始拖动即可中断飞行；OrbitControls 保留绕目标旋转与缩放，禁用平移。“恢复宇宙视角”重新对准当前目标或全景。所有天体对象持续存在，不通过替换同一个球面的纹理模拟切换。

## Shapes

旅程按钮、字段、表单与阅读面板使用柔和转角（16px）。天体按钮、来源展开层、城市结果项与弹窗外框使用较小转角（12px）；底部主题按钮采用 10px 转角。这里的共享主题将 `rounded-xl` 解析为 16px，不按 Tailwind 默认值猜测。圆形承担星盘、天体与进度端点等语义。细边框与低透明度填充表达层次，避免厚重浮雕。

## Components

### Buttons

局部 `spaceButton` 是主要行为外观，保持 DOM 按钮与明确焦点。基础最小高度为 44px，间距为 8px，内边距为纵向 10px、横向 16px。入口主行动为 48px 最小高度与 20px 横向内边距；部分次级操作为 40px。禁用态降低到 50% 不透明度并采用等待光标。键盘焦点使用 2px 淡金环和 2px 深色间隔；减少动态取消颜色过渡。

### Inputs / Fields

夜蓝填充、细蓝灰半透明边线和暖白输入文字。标准字段为 16px 文字与 12px 内边距，保持原生日期、时间的深色配色方案。焦点边线转为淡金并出现低透明度 2px 焦点环。占位提示较弱但仍可辨认；错误显示在相邻的带文字提醒中。笔记允许纵向调整大小。

### Navigation

主题导航以金色文字与下划线标记当前项，其他项为蓝灰文字；最小高度为 40px。十颗可选天体以中文名称排列为五列两排，按钮最小高度为 36px，选中项使用实心淡金与深色文字。当前天体名和星盘事实另在场景中显示，未选中天体时显示“太阳系全景”。

选择天体可以使用 SVG、DOM 按钮或三维场景点选；拖动环顾不会触发点选。选择天体更新镜头目标与解读任务，主题选择回到系统全景。阅读由独立“打开解读”按钮控制，保留 Radix 焦点、键盘与关闭行为。固定舞台没有页面滚动跳转或 hash 锚点。

### Cards / Containers

出生表单使用深蓝底与环境暗影。阅读面板置于 Radix Dialog 内，弹窗为实心深蓝、细白色半透明边框，内容零外层内边距。依据、反思与时间不确定性提示用低透明度蓝色调区分，没有独立大阴影。阅读及资料来源都使用已有 Radix Dialog 的焦点、关闭与内部滚动行为。

### Natal Wheel

SVG 的 620×620 坐标承载星座外圈、刻度、内圈、天体、连线与文字。外圈十二星座采用带中文名的线刻图记，内圈以主题图形和宫号表示十二宫，仅在准确时间下显示。下方十个行星选择键各带专属符号。选中天体或解读依据通过可见轮廓、点尺寸和连线强调；键盘 Enter / Space 与下方 DOM 行星按钮均可选择。相位连线筛选后呈现，不把所有关系同时堆满。非准确时间的星盘保留明确的参考位置说明。

揭盘使用圆形裁切由中心展开，伴随轻微清晰度和透明度变化（1.15s，`cubic-bezier(.16,1,.3,1)`）。动画只在未请求减少动态时运行，正文与操作始终可用。

### Reading Evidence

温和的分段标题连接正文、原生展开依据、来源和星盘高亮。较长的解读先呈现开头，可点「阅读全文」查看完整段落。弹窗独立滚动，关闭按钮固定在右上方。加载、上游失败和重试是独立可见状态，星盘始终可探索。已登录玩家看到账号保存状态。删除星盘需要明确确认。

“在星盘上查看依据”是全部视口可用、至少 44px 高的文字按钮。点击该按钮或具体事实会关闭阅读弹窗、在同一舞台高亮对应事实，并以相关天体作为镜头目标；仅展开依据不关闭弹窗。

## Do's and Don'ts

### Do:

- **Do** 保留可辨认的本地天文纹理、可见来源和场景尺度说明。
- **Do** 让深色阅读层承托长文，让天体与星盘在手机上保持可探索。
- **Do** 为每个选择提供文字、轮廓或按下状态，并保留键盘路径。
- **Do** 在静态星空与减少动态路径中保留完整星盘和解读内容。

### Don't:

- **Don't** 用满屏等大功能卡取代已确认的宇宙空间方向。
- **Don't** 将平台木桌、羊皮纸或其他游戏的显示字体扩散到此作用域。
- **Don't** 把装饰场景当作天文距离、大小或出生位置的精确模型。
- **Don't** 用确定语气抹去出生时间的不确定性，或让揭盘动画阻塞信息。
