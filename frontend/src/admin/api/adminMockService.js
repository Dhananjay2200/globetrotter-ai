/**
 * Typed mock & adapter service for Admin Panel endpoints that do not yet exist in the FastAPI backend.
 * Every mocked method here is documented in ADMIN_API_TODO.md with its target contract.
 */

const STORAGE_PREFIX = 'wt_admin_mock_';

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, val) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(val));
  } catch {
    // ignore
  }
}

export const adminMockService = {
  getDashboardExtra(articles = []) {
    const publishedCount = articles.filter((a) => a.status === 'published').length;
    const readyCount = articles.filter((a) => a.status === 'quality_passed').length;

    const hourlyPublish = Array.from({ length: 24 }, (_, hour) => ({
      hour: `${String(hour).padStart(2, '0')}:00`,
      published: Math.max(4, Math.round(8 + Math.sin(hour / 3) * 3 + (hour % 4))),
      target: 9,
    }));

    const apiKeys = [
      { id: 'groq-1', provider: 'Groq', masked: 'gsk_••••89a2', rpm: '12 / 30', tpdLeft: '82%', status: 'healthy' },
      { id: 'groq-2', provider: 'Groq', masked: 'gsk_••••44c1', rpm: '9 / 30', tpdLeft: '87%', status: 'healthy' },
      { id: 'nv-1', provider: 'NVIDIA NIM', masked: 'nvapi-••••19f0', rpm: '2 / 40', tpdLeft: '96%', status: 'healthy' },
      { id: 'nv-2', provider: 'NVIDIA NIM', masked: 'nvapi-••••7b3d', rpm: '1 / 40', tpdLeft: '98%', status: 'healthy' },
    ];

    const passFailReasons = [
      { reason: 'Passed Gate (>= 75)', count: Math.max(publishedCount + readyCount, 180), type: 'pass' },
      { reason: 'Word count < 900', count: 8, type: 'fail' },
      { reason: 'MinHash similarity >= 0.30', count: 5, type: 'fail' },
      { reason: 'Unverified claim / outlet mention', count: 3, type: 'fail' },
    ];

    const alerts = [
      { id: 'al-1', level: 'info', title: 'Autopilot slot published', detail: 'Latest World Tourism article pushed to live feed.', time: '4m ago', ack: false },
      { id: 'al-2', level: 'warning', title: 'Groq Key #1 TPD at 82%', detail: 'Auto-balancer shifting overflow to NVIDIA NIM.', time: '28m ago', ack: false },
      { id: 'al-3', level: 'info', title: 'Ready buffer healthy', detail: `${Math.max(readyCount, 24)} articles queued for upcoming slots.`, time: '1h ago', ack: true },
    ];

    const serverHealth = {
      cpuPct: 34,
      ramUsedGb: 11.4,
      ramTotalGb: 31,
      diskPct: 42,
      uptime: '18d 07h',
    };

    return { hourlyPublish, apiKeys, passFailReasons, alerts, serverHealth };
  },

  getCategories(initialNames = []) {
    const saved = readStore('categories', null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    const seeded = initialNames.map((name, idx) => ({
      id: `cat-${idx + 1}`,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      parent: '',
      isDefault: idx === 0,
      showInMenu: true,
      dailySharePct: Math.max(5, Math.round(100 / Math.max(1, initialNames.length))),
      seoIntro: `Explore practical guides, timings, and local insights for ${name}.`,
      order: idx,
    }));
    writeStore('categories', seeded);
    return seeded;
  },

  saveCategories(list) {
    writeStore('categories', list);
    return list;
  },

  getMediaItems(articles = []) {
    const saved = readStore('media', null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    const licences = ['Pixabay', 'Pexels', 'AI', 'Own'];
    const seeded = articles.slice(0, 24).map((a, idx) => ({
      id: `media-${a.id || idx}`,
      url: a.featured_image?.url || '/brand/png/og-default-1200x630.png',
      alt: a.title || 'World Tourism destination',
      licence: licences[idx % licences.length],
      usageCount: (idx % 3) + 1,
      articleSlug: a.slug,
      updatedAt: a.created_at || new Date().toISOString(),
    }));
    writeStore('media', seeded);
    return seeded;
  },

  saveMediaItems(items) {
    writeStore('media', items);
    return items;
  },

  getPipelineData() {
    return {
      live: [
        { attemptId: 'att-901', topic: 'Saputara Monsoon Itinerary', stage: 'S4 Write', provider: 'NVIDIA NIM', elapsedSec: 18 },
        { attemptId: 'att-902', topic: 'Hampi Heritage Trail', stage: 'S7 Quality Gate', provider: 'Groq', elapsedSec: 6 },
      ],
      runs: [
        { id: 'run-410', stage: 'S9 Publish', model: 'llama-3.3-70b', tokensIn: 1420, tokensOut: 2110, latencyMs: 3120, result: 'pass', time: '10:42 IST' },
        { id: 'run-409', stage: 'S7 Gate', model: 'gpt-oss-20b', tokensIn: 2480, tokensOut: 290, latencyMs: 840, result: 'pass', time: '10:40 IST' },
        { id: 'run-408', stage: 'S3 Extract', model: 'gpt-oss-20b', tokensIn: 2910, tokensOut: 480, latencyMs: 920, result: 'pass', time: '10:38 IST' },
      ],
      sources: [
        { id: 'src-1', name: 'Wikivoyage & Wikidata API', type: 'API', enabled: true, lastStatus: '200 OK (64 items)' },
        { id: 'src-2', name: 'Gujarat Tourism Releases', type: 'RSS', enabled: true, lastStatus: '200 OK (18 items)' },
        { id: 'src-3', name: 'PIB Tourism Feed', type: 'RSS', enabled: true, lastStatus: '200 OK (12 items)' },
        { id: 'src-4', name: 'GDELT Travel Queries', type: 'API', enabled: true, lastStatus: '200 OK (41 items)' },
      ],
      topicMatrix: [
        { angle: 'Complete guide', open: 1420, used: 312 },
        { angle: 'Best time to visit', open: 1180, used: 204 },
        { angle: '1/2/3-day itinerary', open: 980, used: 175 },
        { angle: 'Food to try', open: 1090, used: 146 },
        { angle: 'Festivals & events', open: 760, used: 98 },
      ],
      dedupReport: {
        l1Dropped: 38,
        l2Dropped: 19,
        l3Rewritten: 4,
        l4SlugFixed: 2,
        publishedPairsAboveThreshold: 0,
      },
    };
  },

  getSourceRequests() {
    const saved = readStore('source_requests', null);
    if (Array.isArray(saved)) return saved;
    const seeded = [
      {
        id: 'req-101',
        articleCode: 'WT-261210-0014',
        articleTitle: 'Rann of Kutch Winter Travel Guide & Tent Timings',
        requesterName: 'Aarav Mehta',
        email: 'aarav.mehta@example.com',
        reason: 'Verifying permit fee details for a university research paper.',
        status: 'new',
        sources: [
          { publisher: 'Gujarat Tourism Official Portal', title: 'Rann Utsav Permits & Timings', url: 'https://www.gujarattourism.com' },
          { publisher: 'Wikivoyage', title: 'Kutch District Travel Guide', url: 'https://en.wikivoyage.org' },
        ],
        createdAt: new Date(Date.now() - 3600_000).toISOString(),
      },
      {
        id: 'req-102',
        articleCode: 'WT-261209-0088',
        articleTitle: 'Kyoto Autumn Temple Pass & Rail Routes',
        requesterName: 'Meera Nair',
        email: 'meera.nair@example.com',
        reason: 'Fact-checking JR pass regional coverage.',
        status: 'sent',
        sources: [
          { publisher: 'Japan National Tourism Organization', title: 'Kyoto Rail & Pass Guide', url: 'https://www.japan.travel' },
        ],
        createdAt: new Date(Date.now() - 86400_000).toISOString(),
      },
    ];
    writeStore('source_requests', seeded);
    return seeded;
  },

  saveSourceRequests(items) {
    writeStore('source_requests', items);
    return items;
  },

  getSettings() {
    return readStore('settings', {
      general: {
        siteName: 'World Tourism',
        tagline: 'Every place. Every story.',
        grievanceOfficer: 'Compliance Desk (grievance@worldtourism.in)',
        youtube: 'https://www.youtube.com',
        instagram: 'https://www.instagram.com',
        facebook: 'https://www.facebook.com',
        x: 'https://x.com',
      },
      publishing: {
        dailyTarget: 200,
        cadenceMode: 'even_24h',
        bufferTarget: 24,
      },
      hero: {
        halfLifeHours: 24,
        maxHeroHours: 12,
      },
      integrations: {
        groqKey1: 'gsk_••••••••••••89a2',
        nvidiaKey1: 'nvapi-••••••••••19f0',
        pixabayKey: 'pxb_••••••••••42b1',
        pexelsKey: 'pxl_••••••••••91e0',
        ga4Id: 'G-WT••••••12',
        clarityId: 'cl_wt••••89',
        smtpHost: 'smtp.kalpitevolution.in',
      },
      notifications: {
        alertEmail: 'yash@kalpitevolution.com',
        bufferWarningThreshold: 12,
        passRateWarningPct: 70,
      },
      ads: {
        headerLeaderboard: false,
        inArticleSlot: false,
        sidebarSticky: false,
        endOfArticle: false,
        adsTxt: 'google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0',
      },
    });
  },

  saveSettings(settings) {
    writeStore('settings', settings);
    return settings;
  },

  getUsers() {
    const saved = readStore('users', null);
    if (Array.isArray(saved)) return saved;
    const seeded = [
      { id: 'u-1', name: 'Yash Talaviya', email: 'yash@kalpitevolution.com', role: 'Owner', totpEnabled: true, lastLogin: 'Today, 09:15 IST' },
      { id: 'u-2', name: 'Dhananjay', email: 'dhananjay@kalpitevolution.com', role: 'Editor', totpEnabled: true, lastLogin: 'Today, 10:02 IST' },
      { id: 'u-3', name: 'Editorial Analyst', email: 'viewer@worldtourism.in', role: 'Viewer', totpEnabled: false, lastLogin: 'Yesterday, 18:40 IST' },
    ];
    writeStore('users', seeded);
    return seeded;
  },

  saveUsers(users) {
    writeStore('users', users);
    return users;
  },
};
