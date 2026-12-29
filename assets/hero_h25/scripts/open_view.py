"""Configure interactive 3D viewport to Material Preview framed nicely on ShenYan when opening Blender GUI."""
import bpy
from mathutils import Vector

def setup_viewport():
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type == 'VIEW_3D':
                sp = area.spaces.active
                sp.shading.type = 'MATERIAL'
                sp.shading.use_scene_lights = False
                sp.shading.use_scene_world = False
                sp.shading.studiolight_intensity = 1.15
                sp.clip_start = 0.005
                rv = sp.region_3d
                rv.view_location = Vector((0.0, 0.0, 0.95))
                rv.view_rotation = Vector((0.45, -1.0, 0.16)).to_track_quat('Z', 'Y')
                rv.view_distance = 2.65
                rv.view_perspective = 'PERSP'
    # Keep Armature visible as subtle stick in viewport, select nothing so mesh looks clean
    if "ShenYan" in bpy.data.objects:
        bpy.data.objects["ShenYan"].show_in_front = False
        bpy.data.objects["ShenYan"].hide_viewport = True
    bpy.ops.object.select_all(action='DESELECT')
    return None

bpy.app.timers.register(setup_viewport, first_interval=0.25)
