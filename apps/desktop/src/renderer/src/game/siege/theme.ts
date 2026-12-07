/**
 * [INPUT]: 无运行时依赖
 * [OUTPUT]: 对外提供 SIEGE_WORLD / SIEGE_LAYOUT / SIEGE_COLOR / SIEGE_FONTS / 文本格式化函数 / 阵营标签
 * [POS]: 城主争锋表现层的设计令牌。颜色取自策划案 8.1 与参考图，字号按 1080×1920 基准定义；
 *        场景、HUD、地图渲染只引用这里，禁止在绘制代码里散落十六进制字面量
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export const SIEGE_WORLD = {
  WIDTH: 1080,
  HEIGHT: 1920,
} as const;

export const SIEGE_LAYOUT = {
  /** 顶部状态条高度；地图偶数列 row=0 的六边形上沿在 y=170 */
  HUD_HEIGHT: 170,
  /** 底部操作区上沿；地图最后一行下沿约 y=1782 */
  BOTTOM_TOP: 1786,
  BOTTOM_HEIGHT: 134,
  MAP_TOP: 170,
  MAP_BOTTOM: 1786,
} as const;

export const SIEGE_COLOR = {
  night: 0x0a0b0f,
  ink: 0x12141a,
  panel: 0x1b1e26,
  panelLight: 0x252a34,
  panelStroke: 0x414855,
  gold: 0xf2c14e,
  goldBright: 0xffd977,
  goldDark: 0x8a5a12,
  text: 0xe8dcc0,
  textMuted: 0x9b927e,
  blue: 0x476e9e,
  blueBright: 0x78a6d8,
  blueDeep: 0x1e334d,
  red: 0xa5525a,
  redBright: 0xd47c84,
  redDeep: 0x4b2028,
  neutral: 0x242830,
  neutralLight: 0x2e333d,
  water: 0x123047,
  waterLight: 0x1d4a68,
  forest: 0x1f2c22,
  forestLight: 0x36523b,
  hp: 0x6fbf5a,
  hpLow: 0xd05b4f,
  white: 0xf4efe2,
  black: 0x000000,
} as const;

export const SIEGE_FONTS = {
  /** 标题用宋体硬边，贴近英雄无敌 3 的手绘古典气质 */
  title: '"Songti SC", "STSong", "Noto Serif SC", "SimSun", serif',
  body: '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif',
  number: '"SF Mono", "Menlo", "Consolas", monospace',
} as const;

export const SIEGE_SIDE_LABEL = {
  player: '蓝方领主',
  enemy: 'AI 领主',
} as const;

export const SIEGE_SIDE_NAME = {
  player: 'Jarl_恩洛斯',
  enemy: 'Malcom_墓园',
} as const;

/** 把毫秒格式化成 3:00 这种倒计时 */
export const formatCountdown = (msRemaining: number): string => {
  const totalSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

export const formatGold = (value: number): string => Math.floor(value).toString();

/** 把时间毫秒格式化成 0:00，结算页展示对局时长用 */
export const formatElapsed = (ms: number): string => {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};
