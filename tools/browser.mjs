// 找本机的 Edge 或 Chrome，给 puppeteer-core 用。也可以用环境变量 BROWSER_PATH 指定浏览器 exe 的路径。
import fs from 'node:fs';
import path from 'node:path';

const CANDIDATES = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
].filter(Boolean);

export function findBrowser() {
  return (
    CANDIDATES.find((p) => {
      try {
        return fs.statSync(p).isFile();
      } catch {
        return false;
      }
    }) || null
  );
}

/** 启动无头浏览器。找不到浏览器或没装 puppeteer-core 时，抛出带说明的错误。 */
export async function launchBrowser() {
  let puppeteer;
  try {
    puppeteer = await import('puppeteer-core');
  } catch {
    throw new Error('没装 puppeteer-core。先在项目目录运行：npm install');
  }
  const executablePath = findBrowser();
  if (!executablePath) throw new Error('找不到 Edge 或 Chrome。用环境变量 BROWSER_PATH 指定浏览器 exe 的路径。');
  return puppeteer.default.launch({
    executablePath,
    headless: true,
    args: ['--no-first-run', '--disable-extensions', '--force-device-scale-factor=1', '--allow-file-access-from-files'],
  });
}
