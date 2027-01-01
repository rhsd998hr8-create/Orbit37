// Orbit37 AI Worker — deployed from the connected GitHub repository.
const ALLOWED_ORIGIN = "https://rhsd998hr8-create.github.io";

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);

    if (origin && origin !== ALLOWED_ORIGIN) {
      return new Response("Origin not allowed", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (request.method === "GET") {
      return Response.json(
        { status: "ok", service: "Orbit37 AI", configured: Boolean(env.OPENAI_API_KEY) },
        { headers }
      );
    }

    if (request.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405, headers });
    }

    if (!env.OPENAI_API_KEY) {
      return Response.json({ error: "OpenAI API anahtarı ayarlanmamış." }, { status: 503, headers });
    }

    try {
      const raw = await request.text();
      if (raw.length > 50000) {
        return Response.json({ error: "İstek verisi çok büyük." }, { status: 413, headers });
      }

      const data = JSON.parse(raw);
      const prompt = [
        "Sen Orbit 37 rulet takip uygulamasının analiz yardımcısısın.",
        "Mevcut algoritmanın tahminlerini yeniden yazmak yerine onları eleştirel biçimde değerlendir ve ortak bir özet sun.",
        "Yalnızca gönderilen verilere dayan. Eksik veriden sayı, frekans veya olasılık uydurma.",
        "Avrupa ruleti çark sırasını dikkate al; komşuluk/ bölge değerlendirmelerinde çakışma varsa açıkça belirt.",
        "Mevcut algoritma adayları ile senin veri-temelli değerlendirmeni ayrı ayrı açıkla; kesişen adayları ve anlaşmazlıkları belirt.",
        "Renk, düzine ve sütun için sadece geçmiş frekanslarını özetle; bunları gelecek turun olasılığı gibi sunma.",
        "Rulet dönüşleri bağımsızdır; geçmiş sonuçlar gelecek sonucu güvenilir biçimde tahmin ettirmez. Kazanç garantisi veya kesinlik iddiası kullanma.",
        "Türkçe, kısa ve anlaşılır yanıt ver.",
        "",
        "UYGULAMA VERİLERİ:",
        JSON.stringify(data)
      ].join("\n");

      const apiResponse = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-6-luna",
          store: false,
          reasoning: { effort: "low" },
          instructions: "Veri analizi yap; kumar oynama teşviki, garanti veya kesin tahmin verme.",
          input: prompt,
          max_output_tokens: 3000
        })
      });

      const result = await apiResponse.json();
      if (!apiResponse.ok) {
        return Response.json(
          { error: result.error?.message || "OpenAI API isteği başarısız oldu." },
          { status: 502, headers }
        );
      }

      const answer = (
        result.output_text ||
        (result.output || [])
          .flatMap(item => item.content || [])
          .filter(item => item.type === "output_text" || item.type === "text")
          .map(item => item.text || "")
          .join("\n")
      ).trim();

      if (!answer) {
        return Response.json({
          error: "OpenAI yanıtı geldi ancak metin alanı boş.",
          response_status: result.status || "unknown",
          incomplete_reason: result.incomplete_details?.reason || null,
          output_types: (result.output || []).map(item => item.type),
          usage: result.usage || null
        }, { status: 502, headers });
      }

      return Response.json({ answer }, { headers });
    } catch (error) {
      return Response.json({ error: "İstek okunamadı veya işlenemedi." }, { status: 400, headers });
    }
  }
};
