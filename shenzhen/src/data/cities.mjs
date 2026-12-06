// Root assets are served by Astro. Other cities provide their own public directories.
export const cities = [
  { id: 'shenzhen', name: '深圳', initial: 'S', href: '/', assets: 'root' },
  { id: 'chengdu', name: '成都', initial: 'C', href: '/chengdu/', assets: 'without-maps' },
  { id: 'dongguan', name: '东莞', initial: 'D', href: '/dongguan/', assets: 'all' },
  { id: 'hangzhou', name: '杭州', initial: 'H', href: '/hangzhou/', assets: 'without-maps' },
  { id: 'kunming', name: '昆明', initial: 'K', href: '/kunming/', assets: 'without-maps' },
  { id: 'nanning', name: '南宁', initial: 'N', href: '/nanning/', assets: 'all' },
  { id: 'shaoxing', name: '绍兴', initial: 'S', href: '/shaoxing/', assets: 'without-maps' },
  { id: 'wuhan', name: '武汉', initial: 'W', href: '/wuhan/', assets: 'without-maps' },
];
