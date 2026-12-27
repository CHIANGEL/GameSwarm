# GameSwarm 三层自动化评测体系 (`qa/`)

针对无头 Linux 远端服务器的 H5 游戏自动化验证，分为三层：

1. **Tier 0 / 静态与打包预检（`qa/check_bundle.py`，纯 Python 零依赖）**
   - 检查 `vite.config.ts` 是否设置 `base: './'`
   - 检查源码与 `dist/` 是否存在外部 CDN / 绝对路径 `/assets/`
   - 检查总包体积（警告 > 5MB，拦截 > 10MB）与文件数
   - 检查 `deltaTime` 帧率无关逻辑、`visibilitychange` 自动静音与 `window.__GAME_DEBUG__` 注册
2. **Tier 1 & 2 / 无头 Playwright + SwiftShader 真实模拟试玩（`qa/run_playtest.mjs`）**
   - 自动起本地静态 HTTP 服务托管 `dist/`
   - 使用 `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` 避免无头 Linux 3D/WebGL 黑屏
   - 分别测试桌面横屏（`1280x720`）与手机竖屏（`390x844`）
   - 捕获 `console.error`、`pageerror` 与 HTTP >= 400 资源错误
   - 读取 `window.__GAME_DEBUG__.getInteractiveTargets()` 并执行真实鼠标点击序列，验证状态变化且无崩死
   - 输出关键节点截图到 `qa_report/`
3. **Tier 3 / VLM 视觉审片**
   - 子项目负责人（Gemini Neon）直接读取 `qa_report/*.png` 截图，按 UI 排版、对比度、文字裁切、画面质感、爽感反馈五项打分（任一项严重缺陷直接打回 Codex 修复）。

## 运行示例

```bash
# 静态预检（无需 Node）
python3 qa/check_bundle.py games/<slug>

# 无头 Playwright 试玩评测（需 Node + playwright）
node qa/run_playtest.mjs --dir games/<slug>/dist --out games/<slug>/qa_report --steps 8
```
