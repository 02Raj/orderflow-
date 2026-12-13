// Stand-in for RapidAPI Local Business Data and an OpenAI-compatible LLM, so the
// outreach e2e test exercises the real server code without paid API calls.
import { createServer } from 'node:http';

const port = Number(process.argv[2] ?? 43125);

const businesses = [
  {
    name: 'Harbour Lane Cafe', business_id: 'e2e-place-1', type: 'Cafe', full_address: '1 Quay St, Leeds',
    phone_number: '+44 113 000 0001', website: 'https://harbourlane.example', rating: 4.6, review_count: 380,
    place_link: 'https://maps.google.com/?cid=1',
    emails_and_contacts: { emails: ['info@harbourlane.example', 'jobs@harbourlane.example'] },
  },
  {
    name: 'Copper Pot Bistro', business_id: 'e2e-place-2', type: 'Restaurant', full_address: '2 Mill Rd, Leeds',
    phone_number: '+44 113 000 0002', website: 'https://copperpot.example', rating: 4.3, review_count: 150,
    emails_and_contacts: { emails: ['hello@copperpot.example'] },
  },
  {
    name: 'Night Owl Grill', business_id: 'e2e-place-3', type: 'Grill', full_address: '3 Kirk Gate, Leeds',
    phone_number: '+44 113 000 0003', rating: 4.1, review_count: 60, emails_and_contacts: { emails: [] },
  },
];

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });

  if (req.method === 'GET' && url.pathname === '/search') {
    if (req.headers['x-rapidapi-key'] !== 'e2e-rapidapi-key') return send(res, 403, { message: 'bad key' });
    return send(res, 200, { status: 'OK', data: businesses });
  }

  if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
    if (req.headers.authorization !== 'Bearer e2e-llm-key') return send(res, 401, { error: 'bad key' });
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      const body = JSON.parse(raw);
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

  send(res, 404, { message: 'not found' });
}).listen(port, '127.0.0.1');
