# 沈砚（ShenYan）Tripo H2.5 · V7 影视级高还原角色资产包

本目录收录《霜渡 · 枫隐台》主角 **沈砚** 的 **V7 终极高还原版本**：融合 Tripo H2.5 全身服装底模 + Tripo H2.5 50 万面专项高精度 2K PBR 头雕 + Tripo H2.5 48 万面专项青筋肌腱写实双手（左右镜像）+ 独立宋剑与 90 根工程契约骨骼。

## 1. 核心交付清单

- `ShenYan_H25.blend`（43.25 MB）：Blender 5.3.1 完整工程文件（9 组网格、90 骨骼蒙皮、内嵌全部 2K PBR 贴图与法线贴图）
- `ShenYan_H25.glb`（25.11 MB）：已通过全部契约验收的静态 A-pose GLB（Y-up、`+Z` 朝前、零动画、双靴平贴落地 `y = 0`、总高约 `1.79 m`、总面数 `270,698` 三角面）
- `Validation_H25.json`：自动化校验报告（90 骨骼层级、最大权重误差 `1.79e-7`、拔剑分离测试与复导入全部 `PASS`）
- `textures/`：
  - `shenyan_head_v6_basecolor.png` / `shenyan_head_v6_roughness.png`：V6 暖肤色调校与湿润眼角膜 2K 头部 PBR 贴图
  - `shenyan_hand_v7_basecolor.png`：V7 去灰底串色、肤色对齐面部的 2K 青筋肌腱手部贴图
  - `shenyan_v5_basecolor.png` / `shenyan_v3_roughness.png` / `shenyan_v3_metallic.png`：清除白边与衣摆肉色鬼影后的 2K 身体服装 PBR 贴图
- `renders/`：全 8 视角 Cycles AgX 影棚终检成图（`Hero.png`、`Front.png`、`Side.png`、`Back.png`、`Face.png`、`FaceSide.png`、`Hand.png`、`PoseCheck.png`）
- `scripts/`：完整可复现管线脚本（最新构建链：`v5_02_body_hands_boots_pbr.py` → `v6_01_graft_tripo_head.py` → `v7_01_graft_tripo_hands.py` → `v7_02_rig_export_render.py`；视口打开：`open_view.py`）

## 2. V7 核心升级要点

1. **面部与侧颜高还原（对齐 `01.jpg` / `02.jpg`）**：专项 Tripo H2.5 50.1 万面头雕经 `bmesh` 焊接 UV 拼块缝隙防裂纹、保留完整圆润颅顶与 2K 法线细节并保 UV 减面至 9.5 万面，替换顶部 240 缕顺向发髻与深褐核桃木簪。
2. **青筋肌腱写实双手（对齐 `12.jpg`）**：专项 Tripo H2.5 48.3 万面手雕水密焊接并保 UV 减面至每手 2.4 万面（保留完整 2K 手背肌腱/指节法线），左右解剖镜像嫁接至平滑后的皮护腕袖口，精确绑定 30 根手指骨骼。
3. **身体接地、贴图洁净与动态零拉扯**：双靴后跟平整落至 `z = 0`，清除双腿/手臂白边与钱袋/衣摆脏斑，`z >= 0.88` 拓扑测地护栏保证动态拔剑跨步零拉扯尖刺。

## 3. 后续接入提示

- 修改或二次轻量化（如进 Three.js 单文件网页需压至 `< 6 MB` 时，可对头/手/身体按 LOD 减面或启用 Draco/Meshopt 压缩）时，请保持 **90 根骨骼命名与层级契约**、**零动画静态 A-pose 导出** 及 **拔剑分离测试**（`Blade` 位移 `> 0.75m` 时 `Scabbard` 位移 `< 0.001m`）。
