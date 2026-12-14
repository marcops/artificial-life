"""WebSocket server: runs the world and streams it to the browser.

    python server.py            # then open http://localhost:8765
"""
import argparse
import asyncio
import json
import mimetypes
import pathlib
import time

from websockets.asyncio.server import broadcast, serve
from websockets.datastructures import Headers
from websockets.http11 import Response

from sim import Config, World

WEB = pathlib.Path(__file__).parent / "web"
FPS = 30


class App:
    def __init__(self, cfg: Config):
        self.world = World(cfg)
        self.clients = set()
        self.paused = False
        self.speed = 2   # simulation steps per frame

    def command(self, msg: dict):
        cmd, v = msg.get("cmd"), msg.get("value")
        c = self.world.cfg
        if cmd == "pause":
            self.paused = bool(v)
        elif cmd == "speed":
            self.speed = max(1, min(40, int(v)))
        elif cmd == "learning":
            c.learning = bool(v)
        elif cmd == "mutation":
            c.mutation = max(0.0, min(0.5, float(v)))
        elif cmd == "reset":
            c.n_start = max(1, min(c.max_pop, int(v or c.n_start)))
            c.seed += 1
            self.world.reset()
            broadcast(self.clients, json.dumps(self.world.init_message()))

    async def handler(self, ws):
        self.clients.add(ws)
        try:
            await ws.send(json.dumps(self.world.init_message()))
            async for raw in ws:
                try:
                    self.command(json.loads(raw))
                except (ValueError, TypeError):
                    pass
        finally:
            self.clients.discard(ws)

    async def loop(self):
        while True:
            t0 = time.perf_counter()
            if not self.paused:
                for _ in range(self.speed):
                    self.world.step()
            if self.clients:
                frame = self.world.snapshot()
                frame["paused"], frame["speed"] = self.paused, self.speed
                broadcast(self.clients, json.dumps(frame))
            await asyncio.sleep(max(0.0, 1 / FPS - (time.perf_counter() - t0)))


def static(connection, request):
    if request.path.startswith("/ws"):
        return None
    name = request.path.split("?")[0].lstrip("/") or "index.html"
    f = (WEB / name).resolve()
    if WEB.resolve() not in f.parents or not f.is_file():
        return connection.respond(404, "Not found\n")
    body = f.read_bytes()
    ctype = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
    return Response(200, "OK", Headers([("Content-Type", ctype), ("Content-Length", str(len(body))),
                                        ("Cache-Control", "no-cache")]), body)


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--organisms", type=int, default=100)
    ap.add_argument("--seed", type=int, default=0)
    args = ap.parse_args()

    app = App(Config(n_start=args.organisms, seed=args.seed))
    async with serve(app.handler, args.host, args.port, process_request=static):
        print(f"Artificial life running at http://{args.host}:{args.port}")
        await app.loop()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
