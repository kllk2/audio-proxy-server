// api/audio-proxy.js
const axios = require('axios');
const https = require('https');
const { getRefererByDomain, getUserAgent } = require('../src/utils/headers');
const { isValidUrl, isAudioUrl, sanitizeUrl } = require('../src/utils/validators');

// 创建自定义 axios 实例
const axiosInstance = axios.create({
  httpsAgent: new https.Agent({
    rejectUnauthorized: false,
    keepAlive: true,
    maxSockets: 50
  }),
  timeout: 30000,
  maxRedirects: 5,
  responseType: 'stream',
  maxContentLength: 50 * 1024 * 1024, // 50MB
});

// 域名白名单（安全考虑）
const ALLOWED_DOMAINS = [
  'kuwo.cn',
  'music.163.com',
  'y.qq.com',
  'xiami.com',
  'kugou.com',
  'netease.com',
  'bdstatic.com',
  'qpic.cn'
];

module.exports = async (req, res) => {
  // 设置 CORS 头
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type, Accept, Origin');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range');
  res.setHeader('Access-Control-Max-Age', '86400');
  
  // 处理预检请求
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }
  
  // 只允许 GET 请求
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  
  try {
    // 获取目标 URL
    const { url: targetUrl, type = 'audio' } = req.query;
    
    if (!targetUrl) {
      res.status(400).json({ 
        error: 'URL parameter is required',
        example: '/api/audio?url=https://example.com/audio.mp3'
      });
      return;
    }
    
    // 解码 URL
    const decodedUrl = decodeURIComponent(targetUrl);
    
    // 验证 URL
    if (!isValidUrl(decodedUrl)) {
      res.status(400).json({ error: 'Invalid URL format' });
      return;
    }
    
    // 安全检查：限制允许的域名
    const urlObj = new URL(decodedUrl);
    const isDomainAllowed = ALLOWED_DOMAINS.some(domain => urlObj.hostname.includes(domain));
    
    if (!isDomainAllowed) {
      console.warn(`Blocked domain: ${urlObj.hostname}`);
      res.status(403).json({ 
        error: 'Domain not allowed',
        allowedDomains: ALLOWED_DOMAINS 
      });
      return;
    }
    
    // 检查是否是音频文件
    if (type === 'audio' && !isAudioUrl(decodedUrl)) {
      console.warn(`Non-audio URL requested as audio: ${decodedUrl}`);
    }
    
    // 准备请求头
    const headers = {
      'User-Agent': getUserAgent(),
      'Accept': '*/*',
      'Accept-Encoding': 'identity', // 重要：音频流不要压缩
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Connection': 'keep-alive',
      'DNT': '1',
      'Upgrade-Insecure-Requests': '1',
    };
    
    // 设置 Referer（根据域名）
    const referer = getRefererByDomain(urlObj.hostname);
    if (referer) {
      headers['Referer'] = referer;
      headers['Origin'] = new URL(referer).origin;
    }
    
    // 传递 Range 头（支持音频跳转）
    if (req.headers.range) {
      headers['Range'] = req.headers.range;
      console.log(`Range request: ${req.headers.range} for ${decodedUrl}`);
    }
    
    // 如果是酷我音乐，添加特定头
    if (urlObj.hostname.includes('kuwo.cn')) {
      headers['Host'] = urlObj.hostname;
      headers['Sec-Fetch-Dest'] = 'audio';
      headers['Sec-Fetch-Mode'] = 'no-cors';
      headers['Sec-Fetch-Site'] = 'cross-site';
    }
    
    // 发送请求
    console.log(`Proxying: ${decodedUrl}`);
    const startTime = Date.now();
    
    const response = await axiosInstance.get(decodedUrl, { headers });
    
    const endTime = Date.now();
    console.log(`Proxy completed in ${endTime - startTime}ms: ${decodedUrl}`);
    
    // 设置响应状态码
    res.status(response.status);
    
    // 复制重要头信息
    const headersToCopy = [
      'content-type',
      'content-length',
      'content-range',
      'accept-ranges',
      'etag',
      'last-modified',
      'cache-control',
      'expires'
    ];
    
    headersToCopy.forEach(header => {
      if (response.headers[header]) {
        res.setHeader(header, response.headers[header]);
      }
    });
    
    // 确保内容类型
    if (!res.getHeader('content-type')) {
      res.setHeader('content-type', 'audio/mpeg');
    }
    
    // 缓存控制
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Vary', 'Origin');
    
    // 流式传输
    response.data.pipe(res);
    
    // 错误处理
    response.data.on('error', (error) => {
      console.error('Stream error:', error.message);
      if (!res.headersSent) {
        res.status(500).json({ 
          error: 'Stream error',
          message: error.message 
        });
      }
    });
    
    // 处理客户端断开连接
    req.on('close', () => {
      console.log('Client disconnected');
      if (response.data.destroy) {
        response.data.destroy();
      }
    });
    
  } catch (error) {
    console.error('Proxy error:', error.message);
    
    // 提供更详细的错误信息
    let statusCode = 500;
    let errorMessage = 'Proxy failed';
    
    if (error.response) {
      statusCode = error.response.status;
      errorMessage = `Upstream error: ${statusCode}`;
    } else if (error.code === 'ECONNREFUSED') {
      statusCode = 502;
      errorMessage = 'Connection refused';
    } else if (error.code === 'ETIMEDOUT') {
      statusCode = 504;
      errorMessage = 'Request timeout';
    }
    
    if (!res.headersSent) {
      res.status(statusCode).json({
        error: errorMessage,
        message: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }
};