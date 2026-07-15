# locked_production_schema_v1.3

用于 `handdrawn_book_video` 的生产版输入约束。目标是让 Coze 输出稳定、最小、可直接进入本地或 VPS 渲染。

## 适用范围

- 仅适用于 `styleMode: "locked_production"`
- 仅适用于当前 7 段固定结构：
  - `hook`
  - `quote_01`
  - `commentary_01`
  - `quote_02`
  - `commentary_02`
  - `summary`
  - `ending`

## 顶层字段

### `template`

- 固定值：`handdrawn_book_video`
- Coze 必须生成

### `version`

- 当前生产版：`1.3.0`
- Coze 必须生成

### `styleMode`

- 固定值：`locked_production`
- Coze 必须生成

### `video`

- 用途：定义渲染尺寸和 fps
- Coze 必须生成这些字段：
  - `width`
  - `height`
  - `fps`
  - `duration`
  - `debug`

建议：
- `width`: `1080`
- `height`: `1920`
- `fps`: `30`
- `duration`: `86`
- `debug`: `false`

### `book`

- 用途：书名、章节名、系列名
- Coze 必须生成这些字段：
  - `name`
  - `chapter`
  - `series`

### `timing`

- 用途：固定生产节奏
- Coze 必须生成这些字段：
  - `hook`
  - `quote`
  - `commentary`
  - `summary`
  - `ending`

建议固定值：
- `hook`: `5`
- `quote`: `15`
- `commentary`: `18`
- `summary`: `10`
- `ending`: `5`

## `content`

### `content.hook`

- 用途：封面页主标题和副标题
- Coze 必须生成：
  - `title`
  - `subtitle`

字数建议：
- `title`: 12-24 个中文字符，适合拆成 1-2 行
- `subtitle`: 16-30 个中文字符

### `content.quotes`

- 固定长度：`2`
- 对应：
  - `quotes[0]` => `quote_01`
  - `quotes[1]` => `quote_02`

每个 quote 只保留这些字段：
- `id`
- `text`
- `segments`
- `annotations`
- `commentary`
- `keyPoint`

#### `quote.text`

- 用途：原始摘录全文
- Coze 必须生成

字数建议：
- 45-90 个中文字符
- 目标渲染后约 4-6 行

#### `quote.segments`

- 用途：把摘录拆成普通文本片段和可绑定片段
- Coze 必须生成

每个 segment 结构：
- 普通片段：
  - `text`
- 可绑定片段：
  - `id`
  - `text`
  - `style`

`style` 允许值：
- `highlight`
- `highlight_circle`
- `highlight_underline`

写法要求：
- 每个需要被圈画或下划线的词，必须拆成独立 segment
- 这个 segment 必须带唯一 `id`
- `annotations[*].targetId` 必须引用这个 `id`

示例：

```json
[
  { "text": "虽然我们曾说碗是" },
  { "id": "empty_bowl", "text": "空的", "style": "highlight_circle" },
  { "text": "，但" },
  { "id": "look_deeper", "text": "看深一层", "style": "highlight_underline" }
]
```

#### `quote.annotations`

- 用途：仅保留 targetId 绑定的手绘标注
- Coze 必须生成需要的项

允许类型：
- `circle`
- `underline`

每个 annotation 允许字段：
- `id`
- `type`
- `targetId`
- `asset`
- `delay`
- `duration`
- `scale`

绑定规则：
- `type: "circle"` 时，`targetId` 必须指向对应 segment id
- `type: "underline"` 时，`targetId` 必须指向对应 segment id
- 不要使用 `targetText`
- 不要使用全局 `position`
- 不要使用 `slot`
- 不要使用 `attach`

推荐 asset：
- `circle` => `circle_red_01`
- `underline` => `underline_red_01` 或 `underline_red_02`

示例：

```json
[
  {
    "id": "circle_empty_bowl",
    "type": "circle",
    "targetId": "empty_bowl",
    "asset": "circle_red_01",
    "delay": 4.2,
    "duration": 1,
    "scale": 1.25
  },
  {
    "id": "underline_look_deeper",
    "type": "underline",
    "targetId": "look_deeper",
    "asset": "underline_red_01",
    "delay": 5.8,
    "duration": 0.8,
    "scale": 1.1
  }
]
```

#### `quote.commentary`

- 用途：该摘录后面的解读页内容来源
- Coze 必须生成：
  - `title`
  - `text`
  - `keyPoint` 或 `note`

字数建议：
- `title`: 10-22 个中文字符，适合 1-2 行
- `text`: 45-95 个中文字符
- `keyPoint` / `note`: 6-18 个中文字符

#### `quote.keyPoint`

- 用途：摘录页底部重点句
- Coze 建议生成

字数建议：
- 10-24 个中文字符

### `content.summary`

- 用途：总结页
- 只保留：
  - `title`
  - `points`
  - `note` 或 `keyPoint`

要求：
- `points` 固定 3 条
- 每条建议 14-34 个中文字符

### `content.ending`

- 用途：结尾页
- 只保留：
  - `label`
  - `title`
  - `bodyShort`
  - `cta`

字数建议：
- `label`: 4-8 个中文字符
- `title`: 8-18 个中文字符
- `bodyShort`: 24-56 个中文字符，控制在 2-4 行
- `cta`: 10-26 个中文字符

## `renderRules`

- 用途：固定生产模式时长和阅读保护规则
- 建议保留这些字段：
  - `sceneOrder`
  - `lockedDurations`
  - `totalDuration`
  - `quoteMaxLines`
  - `commentaryMaxLines`
  - `autoSplitLongText`
  - `overflowBehavior`

建议固定值：

```json
{
  "sceneOrder": [
    "hook",
    "quote_01",
    "commentary_01",
    "quote_02",
    "commentary_02",
    "summary",
    "ending"
  ],
  "lockedDurations": {
    "hook": 5,
    "quote_01": 15,
    "commentary_01": 18,
    "quote_02": 15,
    "commentary_02": 18,
    "summary": 10,
    "ending": 5
  },
  "totalDuration": 86,
  "quoteMaxLines": 6,
  "commentaryMaxLines": 7,
  "autoSplitLongText": true,
  "overflowBehavior": "shrink_then_warn"
}
```

## Coze 必须生成的字段

- `template`
- `version`
- `styleMode`
- `video.width`
- `video.height`
- `video.fps`
- `video.duration`
- `video.debug`
- `book.name`
- `book.chapter`
- `book.series`
- `timing.hook`
- `timing.quote`
- `timing.commentary`
- `timing.summary`
- `timing.ending`
- `content.hook.title`
- `content.hook.subtitle`
- `content.quotes[0].id`
- `content.quotes[0].text`
- `content.quotes[0].segments`
- `content.quotes[0].annotations`
- `content.quotes[0].commentary`
- `content.quotes[1].id`
- `content.quotes[1].text`
- `content.quotes[1].segments`
- `content.quotes[1].annotations`
- `content.quotes[1].commentary`
- `content.summary.title`
- `content.summary.points`
- `content.ending.label`
- `content.ending.title`
- `content.ending.bodyShort`
- `content.ending.cta`
- `renderRules.sceneOrder`
- `renderRules.lockedDurations`
- `renderRules.totalDuration`

## Coze 禁止生成的字段

- `scenes`
- `experimental_full`
- `production_minimal`
- `bubble`
- `burst`
- `mark`
- `position`
- `slot`
- `attach`
- `targetText`
- `ctaSegments`
- `ending.annotations`
- `summary.annotations`
- `hook.annotations`
- 任何全局绝对定位的 annotation 字段

## 生产约束总结

- 生产 JSON 只允许 quote 页使用 `circle` / `underline`
- 所有标注都必须使用 `targetId`
- 所有 targetId 都必须先在 `segments` 中声明
- 不允许让 Coze 生成实验性装饰定位字段
- 固定版式、固定时长、固定 7 页结构，不由 Coze 自由扩展
