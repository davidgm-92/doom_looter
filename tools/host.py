"""Temporary headless bridge for the installed Blender MCP add-on."""
import time,os,pathlib,runpy
path=pathlib.Path(os.environ["APPDATA"])/'Blender Foundation/Blender/5.3/scripts/addons/blender_mcp.py'
addon=runpy.run_path(str(path))
import bpy
for integration in ('polyhaven','hyper3d','sketchfab','polypizza','hunyuan3d'):
    setattr(bpy.types.Scene,'blendermcp_use_'+integration,bpy.props.BoolProperty(default=False))
server=addon["BlenderMCPServer"]("127.0.0.1",19876)
# Background Blender has no timer events. Pump the add-on queue on this main thread.
import socket,threading
server.socket=socket.socket()
server.socket.bind((server.host,server.port))
server.socket.listen(1)
server.running=True
server.server_thread=threading.Thread(target=server._server_loop,daemon=True)
server.server_thread.start()
end=time.monotonic()+900
try:
    while server.running and time.monotonic()<end and not os.getenv("UMBRIA_DONE"):
        server._drain_command_queue()
        time.sleep(.02)
finally: server.stop()

