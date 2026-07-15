# Hand Drawn Remotion AE Test

本项目是一个本地优先的 Remotion 渲染工程，用于把 Coze 或手工编写的 JSON 输入渲染成竖屏书摘视频。

当前主模板已经收敛到：

- `handdrawn_book_video`
- `styleMode: "locked_production"`
- 暖纸张书摘/解读卡片风格
- `quote_with_segments`
- `targetId` 绑定的 `circle` / `underline`
- 本地 SVG manifest 素材系统
- 本地 narration 音频缓存与 full track 播放

## 当前状态

项目已可用于稳定本地渲染，后续改动预计主要集中在：

- JSON 工作流字段微调
- 口播音频长度与静音策略
- 少量版式微调

当前不做的事情：

- 不重建 AE 模板
- 不接 VPS API
- 不做复杂自动素材跟随定位

## 目录结构

```text
src/
  Root.tsx                    Remotion Root / Composition 注册
  index.ts                    Remotion 入口
  HanddrawnVideo.tsx          主视频组件
  NarrationLayer.tsx          scene_locked / full_track 音频层
  Background.tsx              背景层
  FixedDecorLayer.tsx         固定装饰层
  layouts.tsx                 通用 layout 渲染
  lockedProduction.ts         locked_production 主逻辑
  quote01Layout.ts            quote_01 页面实现
  quote02Layout.ts            quote_02 页面实现
  commentaryLocked*.ts        commentary 页面实现
  summaryLocked*.ts           summary 页面实现
  endingLocked*.ts            ending 页面实现
  annotations.tsx             圈画/下划线/注解层
  generated/
    video-data.ts             prepare-assets 生成的标准输入
    handdrawn-assets.ts       manifest 编译产物

scripts/
  prepare-assets.mjs          复制资源、读取输入、缓存 narration、生成 video-data.ts
  render-single-input.mjs     指定输入文件进行单次渲染
  render-test-inputs.mjs      批量测试输入渲染

public/assets/
  handdrawn/                  已整理的正式手绘素材
  narration/                  narration 本地缓存音频
  raw-svg/                    原始 SVG 素材池

test-inputs/
  input-cn-locked-86s.json    当前 locked_production 中文全片测试基准
```

## 输入文件

当前常用输入：

- `input-handdrawn-production-v1.3.json`
- `input-handdrawn-coze-v1.5.json`
- `test-inputs/input-cn-locked-86s.json`

说明：

- `v1.3` 是当前生产结构基线
- `v1.5` 主要增加了 `narration.full_track`
- `prepare-assets` 默认不会自动优先读取 Coze 文件
- 指定输入时应通过 `HANDDRAWN_INPUT=...` 或 `scripts/render-single-input.mjs`

## 已支持的 narration 模式

- 无 `narration`：静音渲染
- `scene_locked`：按 scene 分段插入音频
- `full_track`：单条连续口播音频

full track 当前行为：

- 下载并缓存到 `public/assets/narration/`
- 使用 `audioUrl hash` 命名，避免误复用旧缓存
- 生成 `localAudioSrc` 写入 `src/generated/video-data.ts`

## 本地开发

安装依赖：

```bash
npm install
```

启动预览：

```bash
npm run studio
```

渲染默认 handdrawn 示例：

```bash
npm run render:handdrawn
```

渲染 locked 中文测试基准：

```bash
npm run render:locked-test
```

渲染指定输入：

```bash
node scripts/render-single-input.mjs input-handdrawn-coze-v1.5.json renders/tests/output.mp4
```

## VPS 部署建议

推荐环境：

- Ubuntu 22.04 / Debian 12
- Node.js 22
- npm 10+
- `ffmpeg`
- 可用的 Chrome / Chromium 运行环境

推荐部署流程：

1. `git clone` 仓库
2. `npm install`
3. 准备输入 JSON
4. 设置 `HANDDRAWN_INPUT`
5. 执行 `npm run prepare:assets`
6. 用 `node scripts/render-single-input.mjs ...` 渲染输出

示例：

```bash
export HANDDRAWN_INPUT=input-handdrawn-coze-v1.5.json
npm run prepare:assets
node scripts/render-single-input.mjs input-handdrawn-coze-v1.5.json renders/output.mp4
```

如果 VPS 仅做渲染，不建议提交：

- `node_modules/`
- `renders/`
- `tmp/`

## 当前渲染脚本

```bash
npm run prepare:assets
npm run render:handdrawn
npm run render:locked-test
npm run render:test-inputs
npm run render:asset-debug
```

单页检查脚本：

```bash
npm run render:hook-test
npm run render:quote01-test
npm run render:quote02-test
npm run render:commentary01-test
npm run render:commentary02-test
npm run render:summary-test
npm run render:ending-test
```

## 注意事项

- 不要在组件里硬编码书摘文案
- `quote` 高亮词要通过 `segments[].id`
- `circle` / `underline` 继续走 `targetId`
- 不要在渲染期使用 `Math.random`
- narration 输入变更时，必须重新执行 `prepare-assets`

## 相关文档

- [locked_production_schema_v1.3.md](./locked_production_schema_v1.3.md)
- [AGENTS.md](./AGENTS.md)
