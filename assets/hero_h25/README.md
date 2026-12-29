# 沈砚（ShenYan）Tripo H2.5 · V4 精修资产交接包

本目录收录基于 **Tripo H2.5 白模** 完成 V3 身体分离/光线投射 PBR 烘焙与 V4 头部/五官/束发整体重塑后的最新角色资产，供 **Codex** 后续精修细节与接入管线使用。

## 1. 目录清单

- `ShenYan_H25.blend`：Blender 5.3.1 完整工程文件（含 90 根契约骨骼、独立剑鞘/剑柄/剑刃与 V4 精雕头部/束发）
- `ShenYan_H25.glb`：已通过 `Validation_H25.json` 验收的静态 A-pose GLB（Y-up、`+Z` 朝前、零动画、脚底落地 `y=0`、总高约 `1.805m`）
- `Validation_H25.json`：自动化校验报告（90 骨骼层级、权重归一化误差 `1.79e-7`、拔剑分离测试全部 `PASS`）
- `textures/`：2048×2048 光线投射去遮挡 PBR 贴图（身体 `shenyan_v3_*.png`）及匀光去阴影面部贴图（`shenyan_face_*.png`）
- `scripts/`：可复现管线脚本
  - `v3_01_mesh.py`：切除 H2.5 黏连手臂桥接面（795 面）与原融合佩剑，建立独立宋剑（剑鞘/剑格缠柄/青锋剑刃）
  - `v3_02_raycast_pbr.py`：BVH 光线投射遮挡剔除烘焙身体 2K PBR 贴图
  - `v4_01_head_and_hair.py`：切除白模泥塑头发，重建精雕头部、匀光五官、独立 3D 眼球眼睑、820 缕露额后梳发丝 + 260 缕顺向发髻与胡桃木簪
  - `v4_02_rig_export_render.py`：确定性图论测地蒙皮（90 骨骼）、导出 GLB、执行拔剑复检与 Cycles AgX 影棚渲染
  - `open_view.py`：在 Blender 视口中以 Material Preview 模式打开模型
- `renders/`：V4 Cycles AgX 影棚验收图（`Hero.png`、`Face.png`、`FaceSide.png`、`PoseCheck.png`）

## 2. 给 Codex 的细节精修建议

1. **侧颜耳前鬓角过渡（`renders/FaceSide.png`）**：当前发际线在耳前 `|a| ∈ [1.18, 1.48]` 区间（见 `scripts/v4_01_head_and_hair.py` 中的 `hairline_z`）过渡略偏平直，可进一步羽化/削薄鬓角过渡，使耳前轮廓更自然。
2. **下颌与颈部侧颜衔接**：正面与 3/4 视角衔接干净，纯侧面下巴至喉结线条略紧绷，可在头模网格或 `v4_01_head_and_hair.py` 中微调下颌角与颈前弧度。
3. **WebGL 轻量化（如直接进网页端）**：当前 `ShenYan_H25.glb` 约 `18.87 MB`（总面数 `476,586` 三角面，其中束发网格占 `91,206` 面）；若需直接加载进 Three.js 单文件网页，可对发丝与衣袍按 LOD 减面并转插片/法线贴图，或使用 Draco/Meshopt 压缩。
4. **注意保持契约**：修改后请继续满足 90 根骨骼命名与层级（`ShenYan` → `Hips` … `Blade`/`Scabbard`）、静态零动画导出及拔剑分离校验（`Blade` 移动 `> 0.75m` 时 `Scabbard` 位移 `< 0.001m`）。
