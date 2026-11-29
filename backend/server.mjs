import http from 'node:http';

const origin = 'https://orange920413-eng.github.io';
const upstream = 'https://gin-greeny-shanghai-2027.bettergreeny.chatgpt.site/api/reply';
const keyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

http.createServer(async (req, res) => {
  const finish = (status, value) => {
    res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'});
    res.end(JSON.stringify(value));
  };
  if (req.method === 'GET' && req.url === '/health') return finish(200, {ok:true});
  if (req.url !== '/api/reply') return finish(404, null);
  if (req.headers.origin && req.headers.origin !== origin) return finish(403, null);
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return finish(204, null);
  if (!['GET','POST'].includes(req.method)) return finish(405, null);
  try {
    const headers = {Origin: origin};
    let body;
    if (req.method === 'POST') {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 4096) return finish(413, null);
        chunks.push(chunk);
      }
      let data;
      try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
      catch { return finish(400, null); }
      if (!keyPattern.test(data?.editKey) || typeof data.name !== 'string' ||
          !data.name.trim() || data.name.length > 80 || typeof data.attending !== 'boolean' ||
          !Number.isSafeInteger(data.guests) || (data.attending ? data.guests < 1 : data.guests !== 0)) return finish(400, null);
      body = JSON.stringify({editKey:data.editKey, name:data.name.trim(), attending:data.attending, guests:data.guests});
      headers['Content-Type'] = 'text/plain;charset=UTF-8';
    } else {
      const auth = req.headers.authorization || '';
      if (!auth.startsWith('Bearer ') || !keyPattern.test(auth.slice(7))) return finish(401, null);
      headers.Authorization = auth;
    }
    const result = await fetch(upstream, {method:req.method, headers, body, redirect:'error', signal:AbortSignal.timeout(7000)});
    const value = await result.json();
    finish(result.status, value);
  } catch { finish(502, null); }
}).listen(Number(process.env.PORT || 8080), '0.0.0.0');
