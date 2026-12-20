#!/usr/bin/env python3
"""MaterialsLab ShareAgent sidecar：承载 Runtime/插件、MCP 端与浏览器 AI API。

由 Node 服务器（app/scripts/ai-bridge.mjs）作为子进程启动在 loopback 随机端口，
只接受带内部 token 的请求；/api/ai/* 与浏览器请求经 Node 反向代理进入这里。
"""
from __future__ import annotations

import argparse
import hmac
import json
import os
import secrets
import sys
import threading
import traceback
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

_SCRIPT_ROOT = Path(__file__).resolve().parents[2]
if str(_SCRIPT_ROOT) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_ROOT))

from app.vendor.shareagent.runtime import APIError, Runtime  # noqa: E402

MAX_BODY_BYTES = 12 * 1024 * 1024
READY_PREFIX = 'MATERIALSLAB_AI_READY '
MCP_PATH = '/api/ai/mcp'
INTERNAL_HEADER = 'x-materiallab-ai-internal'


def error_payload(message: str, code: str = 'error', **extra: Any) -> dict[str, Any]:
    return {'ok': False, 'error': message, 'message': message, 'code': code, **extra}


class SidecarApp:
    def __init__(self, runtime: Runtime, internal_token: str):
        self.runtime = runtime
        self.internal_token = str(internal_token or '')

    def _authorized(self, headers: dict[str, str]) -> bool:
        provided = headers.get(INTERNAL_HEADER, '')
        return bool(self.internal_token) and hmac.compare_digest(provided, self.internal_token)

    @staticmethod
    def _parse_body(body: bytes) -> tuple[Any, str]:
        if not body:
            return {}, ''
        try:
            parsed = json.loads(body.decode('utf-8'))
        except (UnicodeDecodeError, ValueError) as exc:
            return None, f'请求体不是有效 JSON：{exc}'
        return parsed, ''

    def process(self, method: str, path: str, body: bytes = b'',
                headers: dict[str, str] | None = None) -> tuple[int, Any]:
        hdrs = {str(key).lower(): str(value) for key, value in (headers or {}).items()}
        verb = str(method or 'GET').upper()
        if not self._authorized(hdrs):
            return 403, error_payload('内部鉴权失败。', 'forbidden')
        if verb == 'OPTIONS':
            return 204, None
        path_only = urllib.parse.urlsplit(path).path
        if path_only == MCP_PATH:
            if verb != 'POST':
                return 405, error_payload('方法不允许。', 'method')
            payload, error = self._parse_body(body)
            if error:
                return 400, error_payload(error, 'validation')
            if not isinstance(payload, (dict, list)):
                return 400, error_payload('请求体必须是 JSON 对象或数组。', 'validation')
            try:
                response = self.runtime.handle_mcp_http(payload, hdrs)
            except PermissionError as exc:
                return 403, error_payload(str(exc) or '无效的 ShareAgent MCP token', 'forbidden')
            except APIError as exc:
                return exc.status, exc.payload()
            except Exception as exc:
                traceback.print_exc(file=sys.stderr)
                return 500, error_payload(f'AI 服务内部错误：{exc}', 'internal')
            return 200, response
        if not path_only.startswith('/api/ai/'):
            return 404, error_payload('未找到此接口。', 'route')
        payload: Any = {}
        if body:
            parsed, error = self._parse_body(body)
            if error:
                return 400, error_payload(error, 'validation')
            if not isinstance(parsed, dict):
                return 400, error_payload('请求体必须是 JSON 对象。', 'validation')
            payload = parsed
        try:
            result = self.runtime.handle_api(verb, path, body=payload, headers=hdrs)
        except APIError as exc:
            return exc.status, exc.payload()
        except PermissionError as exc:
            return 403, error_payload(str(exc) or 'forbidden', 'forbidden')
        except Exception as exc:
            traceback.print_exc(file=sys.stderr)
            return 500, error_payload(f'AI 服务内部错误：{exc}', 'internal')
        return 200, result


class SidecarHandler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'MaterialsLabAISidecar/1.0'

    def log_message(self, fmt: str, *args: Any) -> None:
        if str(os.environ.get('MATERIALSLAB_AI_DEBUG') or '').strip() not in ('', '0', 'false', 'off'):
            sys.stderr.write('%s - %s\n' % (self.address_string(), fmt % args))
            sys.stderr.flush()

    def _handle(self) -> None:
        try:
            length_header = self.headers.get('Content-Length')
            try:
                length = int(length_header or 0)
            except ValueError:
                length = 0
            if length < 0 or length > MAX_BODY_BYTES:
                self._send(413, error_payload('请求体过大。', 'validation'))
                return
            body = self.rfile.read(length) if length else b''
            headers = {str(key).lower(): str(value) for key, value in self.headers.items()}
            status, payload = self.server.app.process(self.command, self.path, body, headers)
            self._send(status, payload)
        except (BrokenPipeError, ConnectionResetError):
            return
        except Exception as exc:
            traceback.print_exc(file=sys.stderr)
            try:
                self._send(500, error_payload(f'AI sidecar 请求处理失败：{exc}', 'internal'))
            except Exception:
                pass

    def _send(self, status: int, payload: Any) -> None:
        if status == 204 or payload is None:
            self.send_response(status)
            self.send_header('Content-Length', '0')
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            return
        raw = json.dumps(payload, ensure_ascii=False, default=str).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(raw)
            try:
                self.wfile.flush()
            except Exception:
                pass

    do_GET = _handle
    do_POST = _handle
    do_PUT = _handle
    do_PATCH = _handle
    do_DELETE = _handle
    do_OPTIONS = _handle
    do_HEAD = _handle


class SidecarHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, server_address: tuple[str, int], app: SidecarApp):
        self.app = app
        super().__init__(server_address, SidecarHandler)


def build_runtime(root: str | Path, config: dict[str, Any] | None = None) -> Runtime:
    root_path = Path(root).expanduser().resolve()
    if str(root_path) not in sys.path:
        sys.path.insert(0, str(root_path))
    runtime = Runtime(root_path, config=config)
    try:
        runtime.plugin.runtime = runtime
    except Exception:
        pass
    return runtime


def publish_base_url(env: dict[str, str] | None = None) -> str:
    values = os.environ if env is None else env
    public = str(values.get('MATERIALSLAB_PUBLIC_BASE_URL') or '').strip().rstrip('/')
    if public:
        return public
    return str(values.get('MATERIALSLAB_NODE_BASE_URL') or '').strip().rstrip('/')


def serve(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='MaterialsLab ShareAgent sidecar')
    parser.add_argument('--root', default=str(_SCRIPT_ROOT))
    parser.add_argument('--port', type=int, default=0)
    parser.add_argument('--publish-url', default='')
    parser.add_argument('--watch-stdin', action='store_true', help='stdin 关闭（父进程退出）时自动退出')
    args = parser.parse_args(argv)
    root = Path(args.root).expanduser().resolve()
    if str(root) not in sys.path:
        sys.path.insert(0, str(root))
    internal_token = str(os.environ.get('MATERIALSLAB_AI_INTERNAL_TOKEN') or '').strip() or secrets.token_urlsafe(32)
    runtime = build_runtime(root)
    app = SidecarApp(runtime, internal_token=internal_token)
    server = SidecarHTTPServer(('127.0.0.1', max(0, min(int(args.port or 0), 65535))), app)
    actual_port = int(server.server_address[1])
    publish_url = str(args.publish_url or '').strip().rstrip('/') or publish_base_url() or f'http://127.0.0.1:{actual_port}'
    if args.watch_stdin:
        def _watch_parent() -> None:
            try:
                while sys.stdin.buffer.read(1):
                    pass
            except Exception:
                pass
            os._exit(0)

        threading.Thread(target=_watch_parent, name='materialslab-ai-parent-watch', daemon=True).start()
    try:
        runtime.publish_server(publish_url)
    except Exception:
        traceback.print_exc(file=sys.stderr)
    sys.stdout.write(f'{READY_PREFIX}{actual_port}\n')
    sys.stdout.flush()
    try:
        server.serve_forever(poll_interval=0.25)
    except KeyboardInterrupt:
        pass
    finally:
        try:
            server.server_close()
        except Exception:
            pass
    return 0


def main(argv: list[str] | None = None) -> int:
    return serve(argv)


if __name__ == '__main__':
    raise SystemExit(main())
