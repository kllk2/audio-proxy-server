// api/search-proxy.js
const axios = require('axios');
const https = require('https');
const { getRefererByDomain, getUserAgent } = require('../src/utils/headers');
const { isValidUrl } = require('../src/utils/validators');

// 创建 axios 实例
const axiosInstance = axios.create({
  httpsAgent: new https.Agent({
    rejectUnauthorized: false,
    keepAlive: true
  }),
  timeout: 10000,
  maxRedirects: 3,
  responseType: 'json',
});

module.exports = async (req, res) => {
  // 设置 CORS 头
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Origin');
  
  // 处理预检请求
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }
  
  // 只允许 GET 请求
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  
  try {
    const { 
      url: targetUrl,
      keyword,
      platform = 'kuwo',
      page = 1,
      limit = 30 
    } = req.query;
    
    // 如果有直接 URL，使用它
    if (targetUrl) {
      const decodedUrl = decodeURIComponent(targetUrl);
      
      if (!isValidUrl(decodedUrl)) {
        res.status(400).json({ error: 'Invalid URL format' });
        return;
      }
      
      const headers = {
        'User-Agent': getUserAgent(),
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      };
      
      const referer = getRefererByDomain(new URL(decodedUrl).hostname);
      if (referer) {
        headers['Referer'] = referer;
        headers['Origin'] = new URL(referer).origin;
      }
      
      const response = await axiosInstance.get(decodedUrl, { headers });
      res.json(response.data);
      return;
    }
    
    // 根据平台构建搜索 URL
    let searchUrl;
    const encodedKeyword = encodeURIComponent(keyword || '');
    
    switch (platform.toLowerCase()) {
      case 'kuwo':
        searchUrl = `http://search.kuwo.cn/r.s?&correct=1&vipver=1&stype=comprehensive&encoding=utf8&rformat=json&mobi=1&show_copyright_off=1&searchapi=6&all=${encodedKeyword}&pn=${page}&rn=${limit}`;
        break;
      case 'netease':
        searchUrl = `https://music.163.com/api/search/get?s=${encodedKeyword}&type=1&offset=${(page-1)*limit}&limit=${limit}`;
        break;
      case 'qq':
        searchUrl = `https://c.y.qq.com/soso/fcgi-bin/client_search_cp?p=${page}&n=${limit}&w=${encodedKeyword}&format=json`;
        break;
      default:
        res.status(400).json({ error: 'Unsupported platform' });
        return;
    }
    
    // 设置请求头
    const headers = {
      'User-Agent': getUserAgent(),
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': getRefererByDomain(searchUrl.includes('kuwo.cn') ? 'kuwo.cn' : 
                                   searchUrl.includes('163.com') ? 'music.163.com' : 'y.qq.com'),
    };
    
    // 发送搜索请求
    const response = await axiosInstance.get(searchUrl, { headers });
    
    // 处理响应
    let data = response.data;
    
    // 酷我音乐返回的是 JSONP 格式，需要处理
    if (typeof data === 'string' && data.includes('(') && data.includes(')')) {
      try {
        const jsonpMatch = data.match(/^\w+\((.+)\)$/);
        if (jsonpMatch) {
          data = JSON.parse(jsonpMatch[1]);
        }
      } catch (e) {
        console.error('JSONP parse error:', e);
      }
    }
    
    // 统一响应格式
    const result = {
      success: true,
      platform,
      keyword,
      page: parseInt(page),
      limit: parseInt(limit),
      data: data,
      timestamp: new Date().toISOString()
    };
    
    res.json(result);
    
  } catch (error) {
    console.error('Search proxy error:', error.message);
    
    const statusCode = error.response?.status || 500;
    res.status(statusCode).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
};