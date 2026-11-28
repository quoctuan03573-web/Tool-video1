"""Create a .blend in a dedicated local Blender session via MCP stdio."""
import asyncio
import importlib.util
import os
from pathlib import Path
import socket
import subprocess
import sys
import time

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def create_asset(code, env, asset):
    executable = Path(sys.executable).with_name("mcp-for-blender.exe")
    async with asyncio.timeout(75):
        async with stdio_client(StdioServerParameters(command=str(executable), env=env)) as (reader, writer):
            async with ClientSession(reader, writer) as session:
                info = await session.initialize()
                tools = await session.list_tools()
                if "execute_blender_code" not in {tool.name for tool in tools.tools}:
                    raise RuntimeError("Blender MCP did not expose execute_blender_code")
                print(f"MCP initialized: {info.serverInfo.name} {info.serverInfo.version}", flush=True)
                result = await session.call_tool("execute_blender_code", {"code": code})
                messages = [part.text for part in result.content if part.type == "text"]
                print("\n".join(messages), flush=True)
                if result.isError or not any(message.startswith("Code executed successfully:") for message in messages) or not asset.is_file():
                    raise RuntimeError("MCP did not save the requested scene")


def main():
    blender, script, asset = map(Path, sys.argv[1:])
    code = script.read_text(encoding="utf-8")
    code += f"\nimport bpy\nbpy.ops.wm.save_as_mainfile(filepath={str(asset)!r})\n"
    addon = Path(importlib.util.find_spec("blender_mcp").origin).parent / "bundled" / "addon.py"
    with socket.socket() as port_socket:
        port_socket.bind(("127.0.0.1", 0))
        port = port_socket.getsockname()[1]
    active = asset.with_suffix(".active")
    active.touch()
    env = {**os.environ, "BLENDER_HOST": "127.0.0.1", "BLENDER_PORT": str(port),
           "TOOL_VIDEO_BLENDER_ADDON": str(addon), "TOOL_VIDEO_BLENDER_ACTIVE": str(active),
           "BLENDER_USER_CONFIG": str(asset.parent / "blender-config"),
           "BLENDERMCP_NO_UPDATE_CHECK": "1"}
    bootstrap = Path(__file__).with_name("toolchain-blender-bootstrap.py")
    startup = subprocess.STARTUPINFO()
    startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
    startup.wShowWindow = subprocess.SW_HIDE
    with asset.with_name("blender-session.log").open("wb") as log:
        try:
            with subprocess.Popen([str(blender), "--factory-startup", "--python-exit-code", "1", "--python", str(bootstrap)],
                                  env=env, stdout=log, stderr=subprocess.STDOUT, startupinfo=startup) as process:
                try:
                    deadline = time.monotonic() + 35
                    while time.monotonic() < deadline and process.poll() is None:
                        try:
                            with socket.create_connection(("127.0.0.1", port), timeout=0.3):
                                break
                        except OSError:
                            time.sleep(0.2)
                    else:
                        raise RuntimeError("Blender MCP add-on did not start. See blender-session.log")
                    asyncio.run(create_asset(code, env, asset))
                finally:
                    active.unlink(missing_ok=True)
                    try:
                        process.wait(timeout=6)
                    except subprocess.TimeoutExpired:
                        process.kill()
        finally:
            active.unlink(missing_ok=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
