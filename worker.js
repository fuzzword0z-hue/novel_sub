// Cloudflare Worker — 소설 페이지 주소를 받아 HTML을 대신 가져온다 (주소로 번역에 필요).
// Cloudflare 대시보드 → Workers → 새 Worker에 이 코드를 붙여넣고,
// Settings → Variables 에 비밀값 TOKEN(아무 긴 문자열)을 "Secret"으로 추가하세요.
// 번역기 설정 탭에 Worker 주소와 같은 TOKEN을 넣으면 주소만으로 번역할 수 있습니다.
// (번역용 Google Gemini API는 브라우저에서 직접 부르므로 이 Worker를 거치지 않습니다)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'X-Token, Content-Type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);

    // 비밀값이 맞을 때만 동작 → 남이 내 Worker를 프록시로 쓰지 못하게
    if (!env.TOKEN || req.headers.get('X-Token') !== env.TOKEN) return new Response('forbidden', { status: 403, headers: CORS });

    const target = url.searchParams.get('url');
    if (!target || !/^https?:\/\//.test(target)) return new Response('bad url', { status: 400, headers: CORS });

    const r = await fetch(target, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9,ja;q=0.8,en;q=0.7',
      },
      redirect: 'follow',
    });
    // 중국 사이트의 GBK 등 인코딩을 UTF-8로 변환
    const buf = await r.arrayBuffer();
    const ct = r.headers.get('Content-Type') || '';
    let charset = (ct.match(/charset=([\w-]+)/i) || [])[1];
    if (!charset) {
      const head = new TextDecoder('ascii').decode(buf.slice(0, 2048));
      charset = (head.match(/charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
    }
    let html;
    try { html = new TextDecoder(charset).decode(buf); } catch { html = new TextDecoder().decode(buf); }
    return new Response(html, { status: r.status, headers: { ...CORS, 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
  },
};
