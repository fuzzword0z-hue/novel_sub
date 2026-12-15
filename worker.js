// 선택 사항: Cloudflare Worker — 소설 페이지 주소를 받아 HTML을 대신 가져온다.
// Cloudflare 대시보드 → Workers → 새 Worker에 이 코드를 붙여넣고,
// Settings → Variables 에 비밀값 TOKEN(아무 긴 문자열)을 "Secret"으로 추가하세요.
// 번역기 설정 탭에 Worker 주소와 같은 TOKEN을 넣으면 [번역] 탭에 "본문 주소" 칸이 생깁니다.
// (DEEPSEEK=1 변수를 추가하면 /deepseek/... 경로로 딥시크 API 중계도 됩니다 — 브라우저에서 직접 호출이 막힐 때만)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'X-Token, Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);

    // 딥시크 중계 (선택). API 키는 브라우저가 Authorization 헤더로 보냄.
    if (env.DEEPSEEK === '1' && url.pathname.startsWith('/deepseek/')) {
      const r = await fetch('https://api.deepseek.com/' + url.pathname.slice(10), {
        method: req.method, headers: { 'Content-Type': 'application/json', Authorization: req.headers.get('Authorization') || '' }, body: req.body,
      });
      return new Response(r.body, { status: r.status, headers: { ...CORS, 'Content-Type': r.headers.get('Content-Type') || 'text/plain' } });
    }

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
