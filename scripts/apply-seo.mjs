import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteUrl = "https://litelab-commons.github.io";
const generatedAt = new Date().toISOString().slice(0, 10);
const analyticsBlock = `<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "2a407e01ef7944938b627c3b61b6370e"}'></script><!-- End Cloudflare Web Analytics -->`;

const descriptions = {
  "": "LiteLab Commonsは、企業研修・自治体講座・学校授業で今日から使えるITリテラシー教材、ミニアプリ、訓練ツールを集めたオープンハブです。",
  "ai-safe-checker": "AI利用前に入力内容や公開範囲を確認し、情報漏えい・著作権・個人情報のリスクを考えるための教育用チェックツールです。",
  "fraud-game-v2": "投資詐欺の会話や勧誘の違和感を、選択式シミュレーションで体験しながら学べるITリテラシー教材です。",
  "incident-sugoroku": "サイバーインシデント対応の流れを、すごろく形式で楽しく体験できる研修・授業向け教材です。",
  "linux-command-terminal": "Linuxコマンドの基礎をブラウザ上のターミナル風UIで練習できる、初学者向けの学習ツールです。",
  "local-survey-system": "講座や授業のアンケートをローカル環境で集計できる、外部サービスに頼らないミニツールです。",
  "netmonitor-tkinter": "ネットワーク接続状況をローカルで確認し、通信の見方を学ぶためのPython/Tkinter製ミニツールです。",
  "network-detective": "ネットワーク機器や通信の基本を、探索型の画面で学べる初学者向け教材です。",
  "network-terminal-lab": "ポート番号、DNS、通信確認などネットワーク基礎をターミナル風UIで体験できる学習ラボです。",
  "network-troubleshooting-lab": "ネットワーク障害の切り分けを、状況判断と調査の流れで学ぶトラブルシューティング教材です。",
  "packet-wiring-lab": "PC、ルーター、スイッチなどをつなぎながら、ネットワーク構成と通信の基礎を学べる教材です。",
  "programming-lab": "ブラウザで動くプログラミング体験ラボ。初学者がコードの動きと考え方を試せる教材です。",
  "prompt-anonymizer": "生成AIに入力する前の文章から個人情報や機密情報を見直す、プロンプト匿名化の教育用ツールです。",
  "romance-scam-sim": "ロマンス詐欺で使われる接近や信頼形成の流れを、会話型シミュレーションで疑似体験し、危険なサインを学べる教材です。",
  "ransomware-sim": "ランサムウェア感染時の判断を体験し、初動対応や社内連携の重要性を学ぶ教育用シミュレーションです。",
  "ransomware-triage-basic": "ランサムウェア疑いの初動対応を、確認・隔離・報告の観点で整理する基礎訓練教材です。",
  "scam-detector": "サポート詐欺サイトの特徴を学び、注意点を確認するための教育用判定ツールです。",
  "scs-self-check": "SCS評価制度の星3・星4に向けた確認観点を整理する非公式の自己診断ナビです。",
  "site-checker": "不審サイトを開く前に確認すべき観点を学ぶ、ITリテラシー講座向けのミニツールです。",
  "sns-fraud-simulation": "SNS型投資詐欺の誘導パターンを疑似体験し、危険なサインを学ぶ教育用シミュレーションです。",
  "tcp-janken-lab": "TCP通信の考え方をじゃんけん対戦で体験できる、ネットワーク学習向けPython教材です。",
  "terminal-treasure-hunt": "ターミナル操作とファイル探索の基本を、宝探し形式で学べるコマンド練習教材です。",
  "winsec-tool-lite": "Windows端末の基本的なセキュリティ確認をローカルで行う、研修・点検向けの軽量ミニツールです。"
};

function findIndexPages(dir) {
  const pages = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "artifacts") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) pages.push(...findIndexPages(full));
    if (entry.isFile() && entry.name === "index.html") pages.push(full);
  }
  return pages;
}

function pageSlug(file) {
  const rel = path.relative(root, file).replaceAll(path.sep, "/");
  return rel === "index.html" ? "" : rel.replace(/\/index\.html$/, "");
}

function canonicalFor(slug) {
  return slug ? `${siteUrl}/${slug}/` : `${siteUrl}/`;
}

function escapeAttr(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function seoBlock({ title, description, canonical }) {
  return [
    `<meta name="description" content="${escapeAttr(description)}">`,
    `<meta name="robots" content="index, follow">`,
    `<link rel="canonical" href="${canonical}">`,
    `<meta property="og:site_name" content="LiteLab Commons">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${escapeAttr(title)}">`,
    `<meta property="og:description" content="${escapeAttr(description)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta name="twitter:card" content="summary">`
  ].join("\n");
}

function applyMeta(file) {
  const slug = pageSlug(file);
  const canonical = canonicalFor(slug);
  let html = fs.readFileSync(file, "utf8");
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1].trim();
  if (!title) return;

  const description = descriptions[slug] ?? `${title}は、LiteLab Commonsで公開しているITリテラシー教育向けの教材・ミニツールです。`;
  html = html
    .replace(/\n<meta name="description" content="[^"]*">/gi, "")
    .replace(/\n\s*<meta name="robots" content="index, follow"\s*\/?>/gi, "")
    .replace(/\n\s*<link rel="canonical" href="[^"]*"\s*\/?>/gi, "")
    .replace(/\n\s*<meta property="og:[^"]+" content="[^"]*"\s*\/?>/gi, "")
    .replace(/\n\s*<meta name="twitter:card" content="[^"]*"\s*\/?>/gi, "");

  html = html.replace(/(<title>[\s\S]*?<\/title>)/i, `$1\n${seoBlock({ title, description, canonical })}`);
  html = html
    .replace(/\s*<!-- Cloudflare Web Analytics -->[\s\S]*?<!-- End Cloudflare Web Analytics -->/gi, "")
    .replace(/<\/body>/i, `${analyticsBlock}\n</body>`);
  fs.writeFileSync(file, html, "utf8");
}

const pages = findIndexPages(root).sort((a, b) => pageSlug(a).localeCompare(pageSlug(b)));
for (const page of pages) applyMeta(page);

const sitemapUrls = pages.map((page) => {
  const slug = pageSlug(page);
  const lastmod = fs.statSync(page).mtime.toISOString().slice(0, 10);
  return `  <url>\n    <loc>${canonicalFor(slug)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`;
});

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.join("\n")}\n</urlset>\n`;
fs.writeFileSync(path.join(root, "sitemap.xml"), sitemap, "utf8");

const robots = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
fs.writeFileSync(path.join(root, "robots.txt"), robots, "utf8");

fs.writeFileSync(path.join(root, ".nojekyll"), "", "utf8");

console.log(`Updated SEO metadata and Cloudflare Web Analytics for ${pages.length} pages.`);
console.log(`Generated sitemap.xml and robots.txt on ${generatedAt}.`);
