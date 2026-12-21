# Habitat Sketch

在第一视角 RGB 中探索室内住宅，同时维护一张可编辑、跨回合保存的俯视草图。适用于人工操作、Skydive 桌面测试和 Python 策略实验。

**研究问题**　Agent 能否在执行任务时顺手记录无关地标，并在后续回合复用和修正这些记忆？

当前版本使用静态场景。画布不会自动生成地图，也不会自动匹配物体。由操作者判断实体身份并选择修改哪一条记录。移动标记只改变草图，不会搬动仿真中的家具。

## 下载两个住宅

[ReplicaCAD.zip](https://github.com/ShinjukuZhu/HabitatSketch/releases/download/scenes-v1/ReplicaCAD.zip) · [apartment_1.zip](https://github.com/ShinjukuZhu/HabitatSketch/releases/download/scenes-v1/apartment_1.zip) · [来源及许可](SCENES.md)

默认安装脚本会从上游自动下载。需要离线准备场景时，把两个压缩包解压到项目根目录，合并 scenes 文件夹，保留原有配置和清单。Apartment 1 仅供非商业使用。双击启动文件进入新版。旧版 8766 / 8767 可保留作对照，新版 8776 / 8777 在首次运行时导入旧草图，之后独立保存，不会继续同步。

## 在已安装的 Mac 上运行

在访达中双击下表的启动文件。保留打开的终端窗口，浏览器会在服务就绪后打开。关闭网页不会结束服务。要退出，请在对应终端按 Control+C。

| 启动文件 | 场景与任务 | 本机地址 |
| --- | --- | --- |
| ReplicaCAD.command | 从客厅走到木楼梯底部，推荐首测 | http://127.0.0.1:8776/ |
| Apartment.command | 靠近门旁的黑白挂画 | http://127.0.0.1:8777/ |
| Start.command | 简易双室，穿门找红柜 | http://127.0.0.1:8775/ |

同一端口的多个网页共用一个仿真实例。演示时只操作其中一个窗口。

## 从零安装

目标环境为 Apple Silicon Mac、原生 arm64 CPython 3.9、Xcode Command Line Tools 和 zstd。需要访问 PyPI、aihabitat 的 Conda 频道及 Hugging Face。仓库不含数据集，使用前请查阅 [ReplicaCAD baked lighting](https://huggingface.co/datasets/ai-habitat/ReplicaCAD_baked_lighting) 和 [Habitat test scenes](https://huggingface.co/datasets/ai-habitat/habitat_test_scenes) 的使用条款。

如未安装开发工具，先运行 `xcode-select --install` 并等待安装结束。可用 Homebrew 安装 zstd。

```bash
git clone https://github.com/ShinjukuZhu/HabitatSketch.git
cd HabitatSketch
brew install zstd  # 已安装时跳过
./setup.sh
./ReplicaCAD.command
```

安装器默认使用 /usr/bin/python3。如果它不是 3.9，请改用 `PYTHON=/path/to/python3.9 ./setup.sh`。安装器建立项目内的 py 虚拟环境，校验并提取 Habitat-Sim 0.3.3 的 macOS arm64 构建，编译 OpenGL 兼容库，生成双室场景，下载并校验两个住宅的资源。兼容库由 run-native 仅在启动仿真的子进程中加载。首次启动可能需要等待渲染和导航网格初始化。

## 第一回合

1. 等待「进行中」和 RGB 画面出现。
2. 点击前进、左转、右转，或用 W、A、D。每次前进 0.25 米，转向 15°。每步观察新画面。前方受阻时换方向。
3. 默认是空白纸。左键拖动绘制深灰实线地形，右键拖动绘制蓝色虚线轨迹。圆点表示起点，箭头表示前进方向。单键设备可点「轨迹」后用左键画一笔，松开恢复地形。取消勾选「显示轨迹」可单独查看地形，导出仍包含隐藏轨迹。点击「文字」，先输入，再点画布放置一次，自动回到地形。内容、符号和比例自由决定。
4. 「选择」可拖动整笔或文字，修改备注后点击更新。移动、更新、删除后回到地形，Esc 可直接返回。列表方位按当前草图各笔迹中心的相对分布划分，与真实环境方位无关。悬停高亮，点击定位并选中。「橡皮」沿拖动轨迹局部擦除，可选小、中、大。点击文字删除整条。用「选择」再点「删除」可删除整笔。可撤销、重做。任意倍率下双指滑动、按住中键或 Option + 左键拖动均可平移，也可点「平移」后左键拖动一次，松手回到地形。平移期间右键不绘制轨迹，撤销不会退出平移，Esc 可取消。用加减按钮缩放，点「全图」找回整张图。初始视窗为 800 × 520，坐标可向四周延伸至 ±1000 万。PNG 自动容纳全部内容，JSON 保留原始坐标和视窗。旧版线段和标记继续可用。快捷键 1–5 对应地形、轨迹、文字、选择和橡皮。
5. 到达目标后点击「停止」，查看判定。PNG 导出当前页，JSON 导出所有图页。点「新回合」保留同一住宅的草图。需要空图时先导出备份，再在普通模式清空。

点击「＋ 新建图页」自由命名，用页签切换，「重命名」修改当前页名称。各页独立显示和缩放。清空只影响当前页，撤销按操作顺序跨页生效。旧图自动导入。PNG 导出当前页，JSON 保存所有图页和笔迹。选「粗细 → 色块」可以用宽笔铺出空间。

Python 策略可返回 `{"a":"page_add","name":"局部图"}` 或 `{"a":"page_rename","id":1,"name":"总图"}`。下一次观察从 `pages` 读取图页 ID，新增笔迹时用 `mark.floor` 指定对应 ID。此字段沿用历史名称，和物理楼层无关。

每回合上限为 100 个移动或转向动作。只有前进和转向计入导航，停止不计步。绘图操作单独累计，不限次数。达到导航上限后仍可修改草图。新回合两项计数归零，已保存的笔迹保留。暂停后可继续或开新回合。此计数无法控制外部桌面模型的运行时间和费用。

## Skydive 与 Python

桌面测试只需把浏览器窗口放到前台，手动启动 Skydive。可复制 [SKYDIVE.md](SKYDIVE.md) 中的指令。项目不会自动请求任何模型或读取 API 密钥。

Python 路径独立于桌面操作。在已启动的 ReplicaCAD 上运行以下只读检查。

```bash
py/bin/python - <<'PY'
from bridge import request
s = request('cad')
print(s['task'], s['status'], s['steps'], len(s['marks']))
PY
```

如需接入策略，调用 `agent_loop.run(decide, scene='cad', budget=24)`。回调接收 PNG 字节与上下文字典，每次返回一个动作字典，例如 `{"a":"turn_right"}`。动作格式见 [agent_loop.py](agent_loop.py)。底层写操作须带最新 rev，出现 HTTP 409 应重新观察。默认 24 次回调与 GUI 导航计数独立。

## 验证与复盘

运行 `py/bin/python qa/verify.py`。测试在独立的 20766 和 20767 端口及临时目录执行，检查地图跨重启恢复、暂停、版本冲突、100 步导航上限及绘图独立计数、两条固定路线和逐步截图。预期分别打印 cad PASS 16 steps 和 apt PASS 11 steps。固定动作测试验证系统运行，不能衡量模型的导航能力。

- runs/回合ID/000.png 是起点，后续编号对应导航步。绘图不产生新视角。
- runs/回合ID.jsonl 逐次保存动作、状态、地图快照和评估用真实位姿。不要将日志目录暴露给被测 Agent。网页观察不提供深度、全局位姿或目标坐标，但有动作、任务、受阻提示和自绘草图。
- runs/cad-paper.json 和 runs/apt-paper.json 分别持久化当前草图。重启服务保留草图，不恢复旧回合步数和撤销栈。

若页面断连，确认对应终端仍在运行，再双击启动文件。检查 `curl http://127.0.0.1:8776/health` 是否返回 ready 为 true。若端口被占用，先确认占用进程。资源校验失败时先检查报错文件，移走不完整副本后重试安装。软件渲染偶有局部黑块，建议先使用 ReplicaCAD。

## 录制演示

建议 60–75 秒，横屏 16:9。录制任务页、鼠标和导航计数，隐藏聊天、终端与通知。保留一份原速连续录像，剪辑时注明加速和人工介入。

| 时间 | 镜头 | 要验证的行为 |
| --- | --- | --- |
| 0–8 秒 | 展示任务和空白画布 | 观察从 RGB 开始 |
| 8–35 秒 | 边走边画墙、门和非目标物体 | 同时获得任务外知识 |
| 35–50 秒 | 换视角后调整一个待确认标记，到达后停止 | 按新证据修正同一条记录 |
| 50–65 秒 | 开新回合，保留草图，让 Agent 指出刚记录的地标 | 区分保存成功与实际使用记忆 |
| 最后 5 秒 | 展示结果、步数和导出的全图 | 报告实际成功或失败 |

仅当 Agent 确实使用旧图时才称为记忆复用。当前任务和出生点固定，第二回合沿用同一住宅，不能据此声称跨任务迁移或动态环境适应。
