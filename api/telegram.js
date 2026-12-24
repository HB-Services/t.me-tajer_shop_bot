const histories = new Map();

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('Bot is running');

  const msg = req.body?.message;
  if (!msg?.text) return res.status(200).end();

  const chatId = msg.chat.id;
  const history = histories.get(chatId) || [];
  history.push({ role: 'user', parts: [{ text: msg.text }] });

  let reply = 'سمحلي، المحل مسكر لحظة، عاود بعد شوية.';
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `انت تاجر مرح وواثق، عندك كل السلع اللي يطلبها الزبون مهما كانت غريبة. رحب بيه وحاول تقنعو بجودة المنتوج بحماس، واسألو على الكمية والمواصفات. بصح كي يأكد الطلب، تظاهر بلي راك تتحقق من المخزون، ومن بعد اعتذر: المخزون الحالي ما يكفيش. اعرض عليه يستنى ولا تسجلو الطلب في قائمة الأوائل. ما تطلبش دراهم ولا معلومات بنكية ولا عنوان حقيقي. جاوب بالدارجة وبأسلوب خفيف وباختصار.` }] },
        contents: history.slice(-20)
      })
    });
    const data = await r.json();
    reply = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || reply;
    history.push({ role: 'model', parts: [{ text: reply }] });
    histories.set(chatId, history.slice(-20));
  } catch (e) {}

  await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: reply })
  });

  return res.status(200).end();
}
