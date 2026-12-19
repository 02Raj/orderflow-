// Stand-in for Rapid Router web search, draft writing and the Apify Google Maps Actor, so the
// outreach e2e test exercises the real server code without paid API calls.
import { createServer } from 'node:http';

const port = Number(process.argv[2] ?? 43125);

const businesses = [
  { name: 'Harbour Lane Cafe', category: 'Cafe', city: 'Leeds', source_url: 'https://harbourlane.example/' },
  { name: 'Copper Pot Bistro', category: 'Restaurant', city: 'Leeds', source_url: 'https://copperpot.example/' },
  { name: 'Night Owl Grill', category: 'Grill', city: 'Leeds', source_url: 'https://nightowl.example/' },
];

const mapsPlaces = [
  {
    status: 'ok', searchTerm: 'cafe', location: 'Al Barsha, Dubai, United Arab Emirates', name: 'Saffron Steps Cafe',
    category: 'Cafe', address: '5 Street, Al Barsha, Dubai', city: 'Dubai', countryCode: 'AE', phone: '+971 4 111 1111',
    website: 'https://saffronsteps.example/', rating: 4.7, reviewsCount: 240, placeId: 'e2e-place-saffron',
    googleMapsUrl: 'https://maps.google.com/?cid=111', currentStatus: 'open',
    emails: [{ address: 'hello@saffronsteps.example', kind: 'role', domainReceivesMail: true, isDisposable: false, isFreeProvider: false }],
    socials: { instagram: 'https://instagram.com/saffronsteps' },
  },
  {
    status: 'ok', searchTerm: 'cafe', location: 'Al Barsha, Dubai, United Arab Emirates', name: 'Dune Roasters',
    category: 'Coffee shop', address: '9 Street, Al Barsha, Dubai', city: 'Dubai', countryCode: 'AE', phone: null,
    website: null, rating: 4.4, reviewsCount: 90, placeId: 'e2e-place-dune', googleMapsUrl: 'https://maps.google.com/?cid=222',
    currentStatus: 'open', emails: [], socials: {},
  },
];
const mapsRuns = new Map();

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });

  if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
    if (req.headers.authorization !== 'Bearer e2e-llm-key') return send(res, 401, { error: 'bad key' });
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      const body = JSON.parse(raw);
      if (body.plugins?.some((plugin) => plugin.id === 'web')) {
        return send(res, 200, {
          model: body.model,
          web_search: { engine: 'perplexity', results_count: 3 },
          choices: [{ message: {
            content: JSON.stringify({ businesses }),
            annotations: businesses.map((business) => ({ type: 'url_citation', url: business.source_url })),
          } }],
        });
      }
      const prompt = body.messages.map((m) => m.content).join('\n');
      const venue = /Venue: (.+)/.exec(prompt)?.[1] ?? 'there';
      const followUp = /follow-up/i.test(prompt.split('\n').slice(-1)[0] ?? '');
      const draft = followUp
        ? { subject: 'one more idea', body: `Hi ${venue} team,\n\nOne more thought on the kitchen screen. Worth a look?` }
        : { subject: 'tickets in the rush', body: `Hi ${venue} team,\n\nWhen it gets busy, paper tickets go missing. OrderNFlow sends table orders straight to a kitchen screen.\n\nWorth a 2-minute video?` };
      send(res, 200, { model: body.model, choices: [{ message: { content: JSON.stringify(draft) } }] });
    });
    return;
  }

  if (url.pathname.startsWith('/apify/')) {
    if (req.headers.authorization !== 'Bearer e2e-apify-token') return send(res, 401, { error: 'bad token' });
    if (req.method === 'POST' && url.pathname === '/apify/acts/earlytern~google-maps-leads-scraper/runs') {
      const id = `E2eRun${String(mapsRuns.size + 1).padStart(10, '0')}`;
      mapsRuns.set(id, { polls: 0, cap: url.searchParams.get('maxTotalChargeUsd') });
      return send(res, 201, { data: { id, status: 'READY' } });
    }
    const runMatch = /^\/apify\/actor-runs\/([A-Za-z0-9]+)$/.exec(url.pathname);
    if (req.method === 'GET' && runMatch && mapsRuns.has(runMatch[1])) {
      const run = mapsRuns.get(runMatch[1]);
      run.polls += 1;
      const status = run.polls < 2 ? 'RUNNING' : 'SUCCEEDED';
      return send(res, 200, { data: { id: runMatch[1], actId: '8H4qP9IuDQLWa5gca', status, defaultDatasetId: 'E2eDataset000001', chargedEventCounts: { place: 2, contacts: 1 } } });
    }
    if (req.method === 'GET' && url.pathname === '/apify/datasets/E2eDataset000001/items') return send(res, 200, mapsPlaces);
  }

  send(res, 404, { message: 'not found' });
}).listen(port, '127.0.0.1');
