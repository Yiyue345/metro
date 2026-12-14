// Root assets are served by Astro. Other cities provide their own public directories.
export const cities = [
  { id: 'shenzhen', name: '深圳', initial: 'S', href: '/', assets: 'root' },
  { id: 'beijing', name: '北京', initial: 'B', href: '/beijing/', assets: 'without-maps' },
  { id: 'chengdu', name: '成都', initial: 'C', href: '/chengdu/', assets: 'without-maps' },
  { id: 'chongqing', name: '重庆', initial: 'C', href: '/chongqing/', assets: 'without-maps' },
  { id: 'dalian', name: '大连', initial: 'D', href: '/dalian/', assets: 'without-maps' },
  { id: 'dongguan', name: '东莞', initial: 'D', href: '/dongguan/', assets: 'all' },
  { id: 'guiyang', name: '贵阳', initial: 'G', href: '/guiyang/', assets: 'without-maps' },
  { id: 'hangzhou', name: '杭州', initial: 'H', href: '/hangzhou/', assets: 'without-maps' },
  { id: 'kunming', name: '昆明', initial: 'K', href: '/kunming/', assets: 'without-maps' },
  { id: 'nanning', name: '南宁', initial: 'N', href: '/nanning/', assets: 'all' },
  { id: 'shaoxing', name: '绍兴', initial: 'S', href: '/shaoxing/', assets: 'without-maps' },
  { id: 'shenyang', name: '沈阳', initial: 'S', href: '/shenyang/', assets: 'without-maps' },
  { id: 'tianjin', name: '天津', initial: 'T', href: '/tianjin/', assets: 'without-maps' },
  { id: 'wuhan', name: '武汉', initial: 'W', href: '/wuhan/', assets: 'without-maps' },
];
