// 本地静态服务器。用法：node tools/serve.mjs [--port 5173] [--lan]
// 默认只监听本机。加 --lan 会监听局域网，这时 assets/private（私人图片）不提供服务。
// 试玩脚本（tools/playtest.mjs）也会直接用这里导出的 createServer 和 listen。
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const send = (res, status, text) => {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
};

/** 创建服务器但不监听。root 是网站根目录。 */
export function createServer({ root = ROOT, allowPrivate = true } = {}) {
  const privateDir = path.join(root, 'assets', 'private') + path.sep;
  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      let rel = decodeURIComponent(pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root, '.' + rel);
      if (file !== root && !file.startsWith(root + path.sep)) return send(res, 403, '禁止访问');
      if (!allowPrivate && file.startsWith(privateDir)) return send(res, 403, '局域网模式下不提供 private 目录');
      const info = await stat(file).catch(() => null);
      if (!info || !info.isFile()) return send(res, 404, `找不到 ${rel}`);
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(await readFile(file));
    } catch (err) {
      send(res, 500, '服务器出错：' + err.message);
    }
  });
}

/** 开始监听，返回同一个 server 对象。端口传 0 表示随便挑一个空端口。 */
export function listen(server, port = 0, host = '127.0.0.1') {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const lan = args.includes('--lan');
  const pi = args.indexOf('--port');
  const port = pi >= 0 ? Number(args[pi + 1]) : 5173;
  listen(createServer({ allowPrivate: !lan }), port, lan ? '0.0.0.0' : '127.0.0.1')
    .then((server) => {
      console.log(`摄影系统课：http://127.0.0.1:${server.address().port}/${lan ? '  （局域网模式，private 目录不提供服务）' : ''}`);
      console.log('按 Ctrl+C 停止。');
    })
    .catch((err) => {
      console.error('启动失败：' + err.message);
      process.exit(1);
    });
}
