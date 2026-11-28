"""Start the official add-on in a fresh, interactive Blender process."""
import importlib.util
import os
import sys
import time

import bpy

spec = importlib.util.spec_from_file_location("tool_video_blender_mcp", os.environ["TOOL_VIDEO_BLENDER_ADDON"])
addon = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = addon
spec.loader.exec_module(addon)
addon.register()
addon._blendermcp_unregister_auto_start()
server = addon.BlenderMCPServer(host="127.0.0.1", port=int(os.environ["BLENDER_PORT"]))
server.start()
deadline = time.monotonic() + 125

def stop_with_parent():
    if time.monotonic() < deadline and os.path.isfile(os.environ["TOOL_VIDEO_BLENDER_ACTIVE"]):
        return 2.0
    server.stop()
    bpy.ops.wm.quit_blender()
    return None

bpy.app.timers.register(stop_with_parent, first_interval=2)
