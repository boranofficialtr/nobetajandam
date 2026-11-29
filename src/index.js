const PROMPT = `Bu görsel bir hastane servisinin aylık nöbet çizelgesidir. Fotoğraf yan dönük, eğik veya perspektifli olabilir; tabloyu zihninde düzelterek oku.
Yapı: ilk sütun "ADI-SOYADI" (personel adları); sonra 1'den 31'e gün sütunları (hafta sonu sütunları gri gölgeli olabilir); en sağda "ÇALIŞTIĞI SAAT / ÇALIŞMASI GEREKEN / ALACAĞI FARK" toplam sütunları vardır, bunları KULLANMA. Başlıkta ay "Ara.26" gibi kısaltılmıştır (Oca,Şub,Mar,Nis,May,Haz,Tem,Ağu,Eyl,Eki,Kas,Ara + iki haneli yıl).
Yalnızca şu JSON'u döndür, başka hiçbir şey yazma:
{"year":2026,"month":12,"people":[{"name":"AD SOYAD","cells":["Dİ","Dİ","","8"]}]}
- year/month: başlıktan; okunamıyorsa null.
- cells: gün sırasıyla, index 0 = 1. gün (en fazla 31 eleman). Değerler yalnızca "8","16","24","R","Dİ","Yİ","." veya boş "" olabilir; "Di" yazılmışsa "Dİ", "Yi" yazılmışsa "Yİ" yaz. Kalın veya ince yazı fark etmez. Okunamayan hücre için "?".
- Her kişinin hücrelerini yalnızca kendi satırından al; komşu satırlarla karıştırma ve sütunu gün başlığındaki sayıyla eşleştir.
- Başlık, toplam ve imza satırlarını people'a ekleme.`;

async function analyze(request, env) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'ANTHROPIC_API_KEY tanımlı değil' }, 501);
  if (env.ACCESS_CODE && request.headers.get('x-access-code') !== env.ACCESS_CODE) return json({ error: 'Erişim kodu hatalı' }, 401);
  let image;
  try { ({ image } = await request.json()); } catch { return json({ error: 'Geçersiz istek' }, 400); }
  if (!image || image.length > 7_000_000) return json({ error: 'Görsel yok veya çok büyük' }, 413);

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: env.MODEL || 'claude-sonnet-5-5',
      max_tokens: 12000,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
        { type: 'text', text: PROMPT }
      ] }]
    })
  });
  if (!r.ok) return json({ error: `Yapay zekâ servisi hata verdi (${r.status})` }, 502);
  const out = await r.json();
  const text = (out.content || []).map(c => c.text || '').join('');
  const m = text.match(/\{[\s\S]*\}/);
  let data; try { data = JSON.parse(m[0]); } catch { return json({ error: 'Yanıt çözümlenemedi' }, 502); }
  const people = (data.people || []).filter(p => p && p.name).map(p => ({
    name: String(p.name).trim(),
    cells: Array.isArray(p.cells) ? Object.fromEntries(p.cells.map((v, i) => [i + 1, String(v ?? '').trim()])) : (p.cells || {})
  }));
  return json({ year: data.year || null, month: data.month || null, people });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/analyze') {
      if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
      return analyze(request, env);
    }
    return env.ASSETS.fetch(request);
  }
};
