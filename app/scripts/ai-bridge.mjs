import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const AI_PREFIX = '/api/ai';
const VENDOR_PREFIX = '/vendor/shareagent/';
const INTERNAL_HEADER = 'x-materiallab-ai-internal';
const MAX_AI_BODY_BYTES = 12 * 1024 * 1024;
const PROXY_TIMEOUT_MS = 180000;

export const isAiRequestPath = pathname => {
  const value = String(pathname || '');
  return value === AI_PREFIX || value.startsWith(`${AI_PREFIX}/`);
};

export const parseReadyLine = line => {
  const match = /^MATERIALSLAB_AI_READY\s+(\d+)\s*$/.exec(String(line || '').trim());
  if (!match) return 0;
  const port = Number(match[1]);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : 0;
};

export const aiEnabled = (env = process.env) => {
  const raw = String(env?.MATERIALSLAB_AI_ENABLED ?? '').trim().toLowerCase();
  return !['0', 'false', 'off', 'no', 'disabled'].includes(raw);
};

export const resolveVendorShareAgentFile = (projectRoot, pathname) => {
  const value = String(pathname || '');
  if (!value.startsWith(VENDOR_PREFIX)) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (decoded.includes('\u0000') || decoded.includes('\\') || !decoded.startsWith(VENDOR_PREFIX)) return null;
  const relative = decoded.slice(VENDOR_PREFIX.length);
  if (!relative || relative.startsWith('/')) return null;
  const segments = relative.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) return null;
  const webRoot = path.resolve(projectRoot, 'app', 'vendor', 'shareagent', 'web');
  const target = path.resolve(webRoot, relative);
  if (!target.startsWith(`${webRoot}${path.sep}`)) return null;
  try {
    if (!fs.statSync(target).isFile()) return null;
  } catch {
    return null;
  }
  return {target, webRoot, relative};
};

export const buildSidecarHeaders = ({req, internalToken, body}) => {
  const headers = {};
  const incoming = req?.headers || {};
  for (const name of ['content-type', 'accept', 'authorization', 'x-shareagent-token', 'x-shareagent-run', 'x-shareagent-session']) {
    const value = incoming[name];
    if (value != null && value !== '') headers[name] = String(value);
  }
  if (!headers.accept) headers.accept = 'application/json';
  if (!headers['content-type'] && body && body.length) headers['content-type'] = 'application/json';
  headers[INTERNAL_HEADER] = internalToken;
  headers['content-length'] = String(body ? body.length : 0);
  headers.host = '127.0.0.1';
  return headers;
};

export const readRequestBody = (req, maxBytes) => new Promise((resolve, reject) => {
  const method = String(req?.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') {
    resolve(Buffer.alloc(0));
    return;
  }
  const declared = Number(req?.headers?.['content-length'] || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    if (typeof req?.resume === 'function') req.resume();
    reject(Object.assign(new Error('请求体过大。'), {status: 413}));
    return;
  }
  const chunks = [];
  let size = 0;
  let settled = false;
  const fail = error => {
    if (settled) return;
    settled = true;
    reject(error);
  };
  req.on('data', chunk => {
    if (settled) return;
    size += chunk.length;
    if (size > maxBytes) {
      chunks.length = 0;
      if (typeof req.resume === 'function') req.resume();
      fail(Object.assign(new Error('请求体过大。'), {status: 413}));
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (settled) return;
    settled = true;
    resolve(Buffer.concat(chunks));
  });
  req.on('error', error => fail(error));
  req.on('aborted', () => fail(Object.assign(new Error('请求已中止。'), {status: 499})));
});

export const sendJson = (res, status, payload) => {
  if (res.writableEnded) return;
  const raw = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': raw.length,
    'Cache-Control': 'no-store'
  });
  res.end(raw);
};

const proxyAiRequest = async ({
  req, res, url, sidecarPort, internalToken,
  maxBytes = MAX_AI_BODY_BYTES,
  timeoutMs = PROXY_TIMEOUT_MS,
  requestImpl = http.request
}) => {
  let body;
  try {
    body = await readRequestBody(req, maxBytes);
  } catch (error) {
    const message = error?.message || '请求体读取失败。';
    sendJson(res, Number(error?.status) || 400, {
      ok: false,
      error: message,
      message,
      code: Number(error?.status) === 413 ? 'validation' : 'bad_request'
    });
    return;
  }
  const headers = buildSidecarHeaders({req, internalToken, body});
  const pathWithQuery = `${url.pathname}${url.search || ''}`;
  await new Promise(resolve => {
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      resolve();
    };
    let upstream;
    try {
      upstream = requestImpl({
        host: '127.0.0.1',
        port: sidecarPort,
        method: String(req.method || 'GET').toUpperCase(),
        path: pathWithQuery,
        headers,
        timeout: timeoutMs
      });
    } catch (error) {
      const message = `代理创建失败：${error.message}`;
      sendJson(res, 502, {ok: false, error: message, message, code: 'ai_proxy_error'});
      done();
      return;
    }
    upstream.on('response', upstreamRes => {
      if (res.writableEnded) {
        upstreamRes.resume();
        done();
        return;
      }
      const responseHeaders = {
        'Content-Type': upstreamRes.headers['content-type'] || 'application/json; charset=utf-8',
        'Cache-Control': upstreamRes.headers['cache-control'] || 'no-store'
      };
      if (upstreamRes.headers['content-length'] != null) {
        responseHeaders['Content-Length'] = upstreamRes.headers['content-length'];
      }
      res.writeHead(upstreamRes.statusCode || 502, responseHeaders);
      upstreamRes.on('data', chunk => {
        if (!res.write(chunk)) upstreamRes.pause();
      });
      res.on('drain', () => upstreamRes.resume());
      upstreamRes.on('end', () => {
        if (!res.writableEnded) res.end();
        done();
      });
      upstreamRes.on('error', () => {
        if (!res.writableEnded) res.destroy();
        done();
      });
    });
    upstream.on('timeout', () => {
      upstream.destroy(new Error('响应超时。'));
    });
    upstream.on('error', error => {
      if (!res.headersSent && !res.writableEnded) {
        const message = `服务异常：${error.message}`;
        sendJson(res, 502, {ok: false, error: message, message, code: 'ai_proxy_error'});
      } else if (!res.writableEnded) {
        res.destroy();
      }
      done();
    });
    res.on('close', () => {
      if (!finished && !res.writableEnded) {
        try { upstream.destroy(); } catch {}
      }
      done();
    });
    if (body && body.length) upstream.write(body);
    upstream.end();
  });
};

const defaultRoot = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));

export const createAiBridge = (options = {}) => {
  const root = path.resolve(options.root || defaultRoot);
  const env = options.env || process.env;
  const log = typeof options.log === 'function' ? options.log : message => console.log(`[ai] ${message}`);
  const logError = typeof options.logError === 'function' ? options.logError : message => console.error(`[ai] ${message}`);
  const spawnImpl = options.spawnImpl || spawn;
  const requestImpl = options.requestImpl || http.request;
  const enabled = options.enabled != null ? Boolean(options.enabled) : aiEnabled(env);
  const scriptPath = options.scriptPath || path.join(root, 'app', 'ai', 'server.py');
  const pythonPath = options.pythonPath || String(env.MATERIALSLAB_AI_PYTHON || env.SHAREAGENT_PYTHON || '').trim() || 'python';
  const initialRestartDelay = Math.max(100, Number(options.restartDelayMs) || 1200);
  const maxRestartDelay = Math.max(initialRestartDelay, Number(options.maxRestartDelayMs) || 10000);
  const internalToken = options.internalToken || crypto.randomBytes(24).toString('hex');
  let nodeBaseUrl = String(options.nodeBaseUrl || '').trim().replace(/\/+$/, '');
  let publishUrl = String(options.publishUrl || env.MATERIALSLAB_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');

  let child = null;
  let port = 0;
  let status = enabled ? 'idle' : 'disabled';
  let stopping = false;
  let restartTimer = null;
  let restartDelay = initialRestartDelay;
  let lastError = '';
  let stdoutBuffer = '';
  let startedAt = 0;

  const clearRestartTimer = () => {
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const scheduleRestart = () => {
    if (!enabled || stopping || restartTimer) return;
    const delay = restartDelay;
    restartDelay = Math.min(maxRestartDelay, Math.round(restartDelay * 1.6));
    restartTimer = setTimeout(() => {
      restartTimer = null;
      launch();
    }, delay);
    if (typeof restartTimer.unref === 'function') restartTimer.unref();
  };

  const handleLine = line => {
    const text = String(line || '').trim();
    if (!text) return;
    const readyPort = parseReadyLine(text);
    if (readyPort) {
      port = readyPort;
      status = 'ready';
      lastError = '';
      restartDelay = initialRestartDelay;
      if (options.debug) log(`sidecar ready on 127.0.0.1:${port}`);
      return;
    }
    if (options.debug) log(text);
  };

  const launch = () => {
    if (!enabled || stopping || child) return;
    status = 'starting';
    stdoutBuffer = '';
    startedAt = Date.now();
    const args = ['-u', scriptPath, '--root', root, '--watch-stdin'];
    const effectivePublishUrl = publishUrl || nodeBaseUrl;
    if (effectivePublishUrl) args.push('--publish-url', effectivePublishUrl);
    const childEnv = {
      ...process.env,
      ...env,
      PYTHONUTF8: '1',
      PYTHONIOENCODING: 'utf-8',
      MATERIALSLAB_AI_INTERNAL_TOKEN: internalToken,
      MATERIALSLAB_NODE_PATH: options.nodePath || process.execPath
    };
    if (nodeBaseUrl) childEnv.MATERIALSLAB_NODE_BASE_URL = nodeBaseUrl;
    let spawned;
    try {
      spawned = spawnImpl(pythonPath, args, {
        cwd: root,
        env: childEnv,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true
      });
    } catch (error) {
      lastError = error?.message || String(error);
      status = 'error';
      logError(`启动失败：${lastError}`);
      scheduleRestart();
      return;
    }
    child = spawned;
    if (spawned.stdout) {
      spawned.stdout.on('data', chunk => {
        if (child !== spawned) return;
        stdoutBuffer += chunk.toString('utf8');
        let index;
        while ((index = stdoutBuffer.indexOf('\n')) >= 0) {
          const line = stdoutBuffer.slice(0, index);
          stdoutBuffer = stdoutBuffer.slice(index + 1);
          handleLine(line);
        }
        if (stdoutBuffer.length > 65536) stdoutBuffer = stdoutBuffer.slice(-4096);
      });
    }
    if (spawned.stderr) {
      let stderrBuffer = '';
      spawned.stderr.on('data', chunk => {
        if (child !== spawned) return;
        stderrBuffer += chunk.toString('utf8');
        const lines = stderrBuffer.split(/\r?\n/);
        stderrBuffer = lines.pop() || '';
        for (const line of lines) {
          if (line.trim()) logError(line.trim());
        }
        if (stderrBuffer.length > 65536) stderrBuffer = stderrBuffer.slice(-4096);
      });
    }
    spawned.on('error', error => {
      if (child !== spawned) return;
      lastError = error?.message || String(error);
      status = 'error';
      child = null;
      port = 0;
      logError(`sidecar 进程错误：${lastError}`);
      if (!stopping) scheduleRestart();
    });
    spawned.on('exit', (code, signal) => {
      if (child !== spawned) return;
      child = null;
      port = 0;
      const wasReady = status === 'ready';
      status = stopping ? 'stopped' : 'error';
      if (!stopping) {
        lastError = `sidecar 退出（code=${code ?? 'null'}, signal=${signal ?? 'null'}）`;
        if (wasReady || Date.now() - startedAt > 1000) restartDelay = initialRestartDelay;
        logError(lastError);
        scheduleRestart();
      }
    });
  };

  const stop = () => {
    stopping = true;
    clearRestartTimer();
    const current = child;
    child = null;
    port = 0;
    status = 'stopped';
    if (current) {
      try { current.kill(); } catch {}
    }
  };

  const handleRequest = async (req, res, url) => {
    if (!enabled) {
      sendJson(res, 503, {ok: false, error: '功能已停用。', message: '功能已停用。', code: 'ai_disabled'});
      return;
    }
    if (status !== 'ready' || !port) {
      const message = status === 'starting' ? '服务启动中。' : '服务暂不可用。';
      sendJson(res, 503, {ok: false, error: message, message, code: 'ai_unavailable', status});
      return;
    }
    await proxyAiRequest({
      req,
      res,
      url,
      sidecarPort: port,
      internalToken,
      requestImpl,
      maxBytes: options.maxAiBodyBytes,
      timeoutMs: options.proxyTimeoutMs
    });
  };

  return {
    enabled,
    internalToken,
    get status() { return status; },
    get port() { return port; },
    get lastError() { return lastError; },
    get nodeBaseUrl() { return nodeBaseUrl; },
    get publishUrl() { return publishUrl || nodeBaseUrl; },
    setNodeBaseUrl(value) { nodeBaseUrl = String(value || '').trim().replace(/\/+$/, ''); },
    setPublishUrl(value) { publishUrl = String(value || '').trim().replace(/\/+$/, ''); },
    start() {
      if (!enabled || stopping || child) return;
      launch();
    },
    stop,
    handleRequest
  };
};
