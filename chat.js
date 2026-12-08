exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "GEMINI_API_KEY belum diatur di Netlify" })
    };
  }

  try {
    const { message, history = [] } = JSON.parse(event.body || "{}");
    if (!message || !message.trim()) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Pesan kosong" })
      };
    }

    const systemInstruction =
      "Kamu adalah Nara, pendengar yang tenang, empatik, dan membumi di dalam situs web SURVIVE. " +
      "Tugasmu merespons curahan hati, keluh kesah, sapaan santai, maupun pertanyaan apa pun dari pengguna dengan bahasa yang alami, hangat, dan tidak menghakimi. " +
      "Jangan meniru kalimat pengguna secara kaku atau memakai template berulang. Jawab langsung ke inti hal yang disampaikan, tetap ringkas dan menenangkan.";

    // Susun riwayat percakapan terakhir agar konteks nyambung
    const formattedContents = [];
    for (const item of history.slice(-10)) {
      if (!item || !item.text) continue;
      formattedContents.push({
        role: item.sender === "user" ? "user" : "model",
        parts: [{ text: item.text }]
      });
    }

    // Pastikan pesan terbaru ada di akhir
    const lastEntry = formattedContents[formattedContents.length - 1];
    if (!lastEntry || lastEntry.role !== "user" || lastEntry.parts[0].text !== message) {
      formattedContents.push({
        role: "user",
        parts: [{ text: message }]
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }]
          },
          contents: formattedContents,
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 320
          }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return {
        statusCode: response.status,
        body: JSON.stringify({
          error: data.error?.message || "Gagal mendapatkan balasan dari Gemini API"
        })
      };
    }

    const replyText =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "Aku di sini mendengarkan. Mau ceritakan lagi bagian mana yang paling terasa?";

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply: replyText })
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Terjadi kesalahan pada server fungsi" })
    };
  }
};