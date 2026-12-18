"""Run with the already installed mcp-for-blender stdio server."""
import json, os, sys, subprocess, pathlib
os.environ.update(DISABLE_TELEMETRY="1",BLENDER_HOST="127.0.0.1",BLENDER_PORT="19876")
server=subprocess.Popen(sys.argv[1:],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding="utf-8")
def call(method, params, i=None):
    msg=dict(jsonrpc="2.0", method=method, params=params)
    if i: msg['id']=i
    print(json.dumps(msg),file=server.stdin,flush=True)
    if i:
        for line in server.stdout:
            data=json.loads(line)
            if data.get('id')==i:
                if 'error' in data: raise RuntimeError(data['error'])
                return data['result']
        raise RuntimeError("Servidor desconectado")
try:
    print(call('initialize',dict(protocolVersion="2025-03-26",capabilities={},clientInfo=dict(name='umbria',version='1')),1)['serverInfo'])
    call("notifications/initialized",{})
    tools=call("tools/list",{},2)["tools"]
    print([x["name"] for x in tools])
    src=pathlib.Path("tools/assets.py")
    code="print(bpy.app.version_string)"
    if src.exists(): code="OUT="+repr(str(pathlib.Path("public/models").resolve()))+"\n"+src.read_text(encoding="utf-8")
    if os.getenv('UMBRIA_CAST_ONLY'): code="CAST_ONLY=True\n"+code
    print(call('tools/call',dict(name='execute_blender_code',arguments=dict(code=code)),3)['content'])
finally:
    server.stdin.close()
    server.wait(10)

