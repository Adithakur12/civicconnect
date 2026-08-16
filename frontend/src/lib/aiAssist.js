/** Free on-device AI assist — keyword + multilang heuristics (no paid LLM key) */

const CATEGORY_PATTERNS = [
  {
    category: 'garbage',
    keys: ['garbage', 'trash', 'waste', 'dump', 'litter', 'कचरा', 'कचरो', 'குப்பை', 'చెత్త', 'আবর্জনা', 'कचरा', 'स्वच्छता'],
  },
  {
    category: 'roads',
    keys: ['pothole', 'road', 'footpath', 'गड्ढा', 'सड़क', 'ரஸ்தா', 'రోడ్డు', 'রাস্তা', 'રોડ', 'खड्डा'],
  },
  {
    category: 'streetlight',
    keys: ['streetlight', 'street light', 'lamp', 'बत्ती', 'लाइट', 'தெருவிளக்கு', 'వీధి దీపం', 'রাস্তার বাতি'],
  },
  {
    category: 'water',
    keys: ['water', 'leak', 'pipe', 'flood', 'drain', 'पानी', 'नल', 'நீர்', 'నీరు', 'জল', 'પાણી'],
  },
];

const REPLIES = {
  en: {
    askMore: 'Got it. Any extra detail — landmark or how long it has been like this?',
    draftReady: (c, title) =>
      `I classified this as “${c}”. Suggested title: “${title}”. Shall I file the complaint automatically with your live GPS?`,
    greet: 'Tell me the civic issue (pothole, garbage, water leak, dark street…).',
    contacts: 'You can also open Department Contacts for official helplines on Google Maps / call / WhatsApp.',
  },
  hi: {
    askMore: 'समझ गया। कोई और विवरण? जैसे लैंडमार्क या कब से समस्या है?',
    draftReady: (c, title) =>
      `मैंने इसे “${c}” में वर्गीकृत किया। शीर्षक: “${title}”। क्या मैं लाइव GPS के साथ शिकायत ऑटो-फाइल करूँ?`,
    greet: 'समस्या बताएँ (गड्ढा, कचरा, पानी लीक, अँधेरी सड़क…).',
    contacts: 'आधिकारिक हेल्पलाइन के लिए विभाग संपर्क भी खोल सकते हैं।',
  },
};

function langPack(lang) {
  return REPLIES[lang] || REPLIES.en;
}

export function detectCategory(text = '') {
  const t = text.toLowerCase();
  let best = { category: 'other', score: 0 };
  for (const rule of CATEGORY_PATTERNS) {
    const hits = rule.keys.filter((k) => t.includes(k.toLowerCase())).length;
    if (hits > best.score) best = { category: rule.category, score: hits };
  }
  return {
    category: best.category,
    confidence: best.score > 0 ? Math.min(0.55 + best.score * 0.12, 0.95) : 0.4,
  };
}

export function buildTitle(text, category) {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 90);
  if (clean.length > 12) return clean;
  const labels = {
    garbage: 'Garbage / sanitation issue',
    roads: 'Road / pothole issue',
    streetlight: 'Streetlight issue',
    water: 'Water / drainage issue',
    other: 'Civic issue report',
  };
  return labels[category] || labels.other;
}

/**
 * Conversational state machine for auto-file.
 * returns { reply, draft?, readyToFile? }
 */
export function aiChatTurn({ message, history = [], lang = 'en', geo }) {
  const pack = langPack(lang);
  const text = (message || '').trim();
  if (!text) return { reply: pack.greet };

  const lower = text.toLowerCase();
  if (/(contact|helpline|department|संपर्क|হেল্পলাইন)/i.test(text)) {
    return { reply: pack.contacts, openContacts: true };
  }

  const { category, confidence } = detectCategory(text);
  const title = buildTitle(text, category);
  const description = text;

  const userTurns = history.filter((m) => m.role === 'user').length;
  if (userTurns < 1 && confidence < 0.55) {
    return {
      reply: `${pack.askMore}`,
      draft: { title, description, category, confidence, lat: geo?.lat, lng: geo?.lng },
    };
  }

  return {
    reply: pack.draftReady(category, title),
    draft: {
      title,
      description,
      category,
      confidence,
      lat: geo?.lat ?? null,
      lng: geo?.lng ?? null,
      ai_source: 'civicassist-chat',
      ai_confidence: confidence,
    },
    readyToFile: true,
  };
}
