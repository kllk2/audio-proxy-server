// src/utils/headers.js

// 随机用户代理（防止被屏蔽）
const userAgents = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/120.0',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
];

// 获取随机用户代理
function getUserAgent() {
  return userAgents[Math.floor(Math.random() * userAgents.length)];
}

// 根据域名获取 Referer
function getRefererByDomain(hostname) {
  const refererMap = {
    'kuwo.cn': 'http://www.kuwo.cn/',
    'music.163.com': 'https://music.163.com/',
    'y.qq.com': 'https://y.qq.com/',
    'xiami.com': 'https://www.xiami.com/',
    'kugou.com': 'https://www.kugou.com/',
    'netease.com': 'https://music.163.com/'
  };
  
  for (const [domain, referer] of Object.entries(refererMap)) {
    if (hostname.includes(domain)) {
      return referer;
    }
  }
  
  return 'https://music.163.com/'; // 默认
}

// 根据 URL 获取主机名
function getHostnameByUrl(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

// 获取完整的请求头配置
function getHeadersByUrl(url, options = {}) {
  const hostname = getHostnameByUrl(url);
  const referer = getRefererByDomain(hostname);
  
  const headers = {
    'User-Agent': getUserAgent(),
    'Accept': '*/*',
    'Accept-Encoding': 'identity',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    'Connection': 'keep-alive',
    ...options.customHeaders
  };
  
  if (referer) {
    headers['Referer'] = referer;
    headers['Origin'] = new URL(referer).origin;
  }
  
  // 特定域名添加特定头
  if (hostname.includes('kuwo.cn')) {
    headers['Host'] = hostname;
    headers['Sec-Fetch-Dest'] = 'audio';
    headers['Sec-Fetch-Mode'] = 'no-cors';
    headers['Sec-Fetch-Site'] = 'cross-site';
  }
  
  return headers;
}

module.exports = {
  getUserAgent,
  getRefererByDomain,
  getHostnameByUrl,
  getHeadersByUrl
};