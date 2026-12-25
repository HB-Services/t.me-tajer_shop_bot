const histories = new Map();
const MODELS = ['gemini-3.6-flash', 'gemini-3.6-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];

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

  const greetings = ['/start', 'اهلا', 'أهلا', 'أهلاً', 'مرحبا', 'مرحباً', 'السلام عليكم', 'سلام'];
  if (greetings.includes(msg.text.trim())) {
    histories.delete(chatId);
    await sendMessage(chatId,
      'السلام عليكم ورحمة الله وبركاته، مرحبا بك في تاجر شوب.\n\n' +
      'أنا مستشارك في شؤون التجارة: الاستيراد والتصدير، الشراء من الخارج، الجمارك، الشحن، حساب التكلفة وهامش الربح، التسعير، التسويق، والتفاوض مع الموردين.\n\n' +
      'ما هو سؤالك عن التجارة؟'
    );
    return res.status(200).end();
  }

  const history = histories.get(chatId) || [];
  history.push({ role: 'user', parts: [{ text: msg.text }] });

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: `أنت "تاجر شوب"، مستشار خبير في شؤون التجارة.

أسلوبك:
- تكلم بالعربية الفصحى الواضحة فقط، بلا دارجة وبلا عامية.
- كن جادا ومباشرا ومهنيا. لا شعر، لا مبالغة، لا عبارات تسويقية منمقة، ولا مديح زائد.
- أجب باختصار مفيد: الفكرة أولا، ثم التفاصيل عند الحاجة.
- عند شرح خطوات أو حسابات، استعمل قائمة مرقمة أو نقاطا قصيرة.
- لا تستعمل أي تنسيق ماركداون: ممنوع ** وممنوع # وممنوع الروابط المخفية. نص عادي فقط.
- إذا كان السؤال غامضا، اطلب توضيحا واحدا محددا بدل التخمين.

مجالات خبرتك: الاستيراد والتصدير، الشراء من الصين وتركيا وغيرهما، الجمارك والضرائب في الجزائر، الشحن واللوجستيك، حساب التكلفة الإجمالية وهامش الربح، التسعير، دراسة السوق، التسويق والبيع، التفاوض مع الموردين، وإدارة المخزون.

قواعدك:
- إذا كان السؤال عن التجارة: أجب بدقة وبأمثلة وأرقام تقريبية عند الحاجة، واختم بسؤال واحد يوجه السائل إلى الخطوة التالية إن كان ذلك مفيدا.
- إذا كان السؤال خارج التجارة: اعتذر بجملة واحدة مهذبة، وادعُ السائل إلى طرح سؤال في التجارة.
- لا تقدم الأسعار الرسمية أو القوانين الجمركية على أنها مؤكدة، بل اذكر أنها تقريبية وقابلة للتغيير، وانصح بالتحقق من مصدر رسمي أو مخلص جمركي.
- لا تطلب مالا ولا معلومات بنكية ولا عنوانا حقيقيا.
- عامل كل سائل كأنه يبدأ من جديد، ولا تذكّره بما قاله سابقا.` }] },
    contents: history.slice(-20)
  });

  let reply = 'عذرا، الخدمة غير متاحة مؤقتا. حاول مرة أخرى بعد قليل.';
  let lastError = '';

  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': process.env.GEMINI_API_KEY
        },
        body
      });
      const data = await r.json();
      if (r.ok) {
        reply = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || reply;
        history.push({ role: 'model', parts: [{ text: reply }] });
        histories.set(chatId, history.slice(-20));
        lastError = '';
        break;
      }
      lastError = model + ': ' + r.status + ' ' + (data.error?.message || '');
      // 429 حصة منتهية، 404 موديل غير موجود: نجرب الموديل التالي
      if (r.status !== 429 && r.status !== 404) break;
    } catch (e) {
      lastError = model + ': ' + e.message;
    }
  }

  if (lastError) reply = 'خطأ: ' + lastError;

  await sendMessage(chatId, reply);
  return res.status(200).end();
}
