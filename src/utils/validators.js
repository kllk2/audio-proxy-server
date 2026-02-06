// src/utils/validators.js

// 验证 URL 格式
function isValidUrl(urlString) {
  try {
    const url = new URL(urlString);
    
    // 检查协议
    if (!['http:', 'https:'].includes(url.protocol)) {
      return false;
    }
    
    // 检查主机名
    if (!url.hostname || url.hostname.length < 1) {
      return false;
    }
    
    return true;
  } catch {
    return false;
  }
}

// 检查是否是音频 URL
function isAudioUrl(url) {
  const audioExtensions = [
    '.mp3', '.m4a', '.flac', '.wav', '.ogg', '.aac', 
    '.wma', '.m4r', '.mp4', '.webm', '.opus', '.oga'
  ];
  
  const audioPatterns = [
    /\.mp3(\?|$)/i,
    /\.m4a(\?|$)/i,
    /\.flac(\?|$)/i,
    /\.wav(\?|$)/i,
    /\.ogg(\?|$)/i,
    /audio|song|music|track/i
  ];
  
  const urlLower = url.toLowerCase();
  
  // 检查扩展名
  if (audioExtensions.some(ext => urlLower.includes(ext))) {
    return true;
  }
  
  // 检查路径中是否包含音频相关关键字
  if (audioPatterns.some(pattern => pattern.test(urlLower))) {
    return true;
  }
  
  // 检查 Content-Type（需要请求后检查）
  return false;
}

// 清理 URL（移除多余参数）
function sanitizeUrl(url) {
  try {
    const urlObj = new URL(url);
    
    // 移除跟踪参数
    const trackingParams = [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_term',
      'utm_content', 'fbclid', 'gclid', 'msclkid',
      '_ga', '_gl', 'yclid', 'ref', 'fb_ref'
    ];
    
    trackingParams.forEach(param => {
      urlObj.searchParams.delete(param);
    });
    
    return urlObj.toString();
  } catch {
    return url;
  }
}

// 提取域名
function extractDomain(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

// 检查是否是支持的域名
function isSupportedDomain(url, allowedDomains) {
  const domain = extractDomain(url);
  if (!domain) return false;
  
  return allowedDomains.some(allowed => domain.includes(allowed));
}

module.exports = {
  isValidUrl,
  isAudioUrl,
  sanitizeUrl,
  extractDomain,
  isSupportedDomain
};