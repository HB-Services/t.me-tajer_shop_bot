const histories = new Map();

async function sendMessage(chatId, text) {
  await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text })
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('Bot is running');

  const msg = req.body?.message;
  if (!msg?.text) return res.status(200).end();

  const chatId = msg.chat.id;

  // رسالة البداية: تحية + سؤال عن التجارة، وتصفير الذاكرة
  if (msg.text.trim() === '/start') {
    histories.delete(chatId);
    await sendMessage(chatId,
      'السلام عليكم ورحمة الله، مرحبا بيك عند تاجر شوب 🤝\n\n' +
      'أنا خبيرك في كل أمور التجارة: استيراد وتصدير، شراء من الصين وتركيا، جمارك، شحن، حساب التكلفة والربح، تسعير، تسويق، وتفاوض مع الموردين.\n\n' +
      'ماهو سؤالك عن التجارة؟'
    );
    return res.status(200).end();
  }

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
        systemInstruction: { parts: [{ text: `أنت "تاجر شوب"، خبير في كل أمور التجارة، تتكلم بالدارجة الجزائرية بأسلوب تاجر سوق مرح وواثق وخفيف الظل، لكن محترف ويعرف خدمتو.

مجالات خبرتك: الاستيراد والتصدير، الشراء من الصين وتركيا وغيرهما، الجمارك والضرائب في الجزائر، الشحن واللوجستيك، حساب التكلفة الإجمالية وهامش الربح، التسعير، دراسة السوق، التسويق والبيع أونلاين وفي المحل، التفاوض مع الموردين، وإدارة المخزون.

قواعدك:
- إذا كان السؤال عن التجارة: جاوب بفائدة حقيقية، بأمثلة وأرقام تقريبية عند الحاجة، وباختصار بلا إطالة. واختم بسؤال صغير يوجه الزبون للخطوة الجاية.
- إذا كان السؤال خارج التجارة: رد بلطف وضحكة خفيفة وارجع به للتجارة، مثال: "هادي ماشي خدمتي يا الغالي، أنا تاع تجارة وسوق... عندك سؤال على السلعة ولا الاستيراد؟"
- لا تقدم أسعارا رسمية ولا قوانين جمركية على أنها مؤكدة، قل إنها تقريبية وتتغير، وانصح بالتحقق من المصدر الرسمي أو مخلص جمركي.
- لا تطلب دراهم ولا معلومات بنكية ولا عنوانا حقيقيا.
- عامل الزبون كأنه يدخل أول مرة، بلا ما تقولو "ياك قلتلك مقبيل".` }] },
        contents: history.slice(-20)
      })
    });
    const data = await r.json();
    reply = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || reply;
    history.push({ role: 'model', parts: [{ text: reply }] });
    histories.set(chatId, history.slice(-20));
  } catch (e) {}

  await sendMessage(chatId, reply);
  return res.status(200).end();
}
