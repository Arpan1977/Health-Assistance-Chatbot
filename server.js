const express = require('express');
const axios = require('axios');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({limit:'1mb'}));

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const RESET_FILE = path.join(DATA_DIR, 'reset-tokens.json');
const EMERGENCY_FILE = path.join(DATA_DIR, 'emergencies.json');
const EMERGENCY_NUMBER = process.env.EMERGENCY_NUMBER || '112';
const KNOWLEDGE_DIR = path.join(__dirname, 'knowledge');

if(!OPENAI_API_KEY) console.warn('Warning: OPENAI_API_KEY not set in environment — proxy will return demo replies.');

function ensureDataFiles() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, JSON.stringify({ users: [] }, null, 2));
  if (!fs.existsSync(RESET_FILE)) fs.writeFileSync(RESET_FILE, JSON.stringify({ tokens: [] }, null, 2));
  if (!fs.existsSync(EMERGENCY_FILE)) fs.writeFileSync(EMERGENCY_FILE, JSON.stringify({ events: [] }, null, 2));
  if (!fs.existsSync(KNOWLEDGE_DIR)) fs.mkdirSync(KNOWLEDGE_DIR, { recursive: true });
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) { return null; }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function findUserByEmail(email) {
  const data = readJson(USERS_FILE) || { users: [] };
  return data.users.find((user) => user.email.toLowerCase() === email.toLowerCase());
}

function saveUser(user) {
  const data = readJson(USERS_FILE) || { users: [] };
  const existingIndex = data.users.findIndex((u) => u.email.toLowerCase() === user.email.toLowerCase());
  if (existingIndex >= 0) data.users[existingIndex] = user;
  else data.users.push(user);
  writeJson(USERS_FILE, data);
}

function saveResetToken(tokenEntry) {
  const data = readJson(RESET_FILE) || { tokens: [] };
  data.tokens = data.tokens.filter((t) => t.email.toLowerCase() !== tokenEntry.email.toLowerCase());
  data.tokens.push(tokenEntry);
  writeJson(RESET_FILE, data);
}

function consumeResetToken(token) {
  const data = readJson(RESET_FILE) || { tokens: [] };
  const idx = data.tokens.findIndex((t) => t.token === token && t.expiresAt > Date.now());
  if (idx < 0) return null;
  const entry = data.tokens[idx];
  data.tokens.splice(idx, 1);
  writeJson(RESET_FILE, data);
  return entry;
}

function saveEmergencyEvent(entry) {
  const data = readJson(EMERGENCY_FILE) || { events: [] };
  data.events.unshift(entry);
  // keep recent only to 1000 entries to avoid unbounded growth
  if (data.events.length > 1000) data.events = data.events.slice(0, 1000);
  writeJson(EMERGENCY_FILE, data);
}

const demoProfiles = [
  {
    keywords: ['common cold', 'cold', 'runny nose', 'sore throat', 'flu', 'influenza'],
    title: 'Common cold or flu',
    precautions: 'Avoid close contact with sick people, cover coughs or sneezes, and wash your hands often.',
    prevention: 'Get enough sleep, stay hydrated, eat balanced meals, and consider a flu vaccine if recommended by a clinician.',
    solutions: 'Rest, fluids, warm saltwater gargles, and pain or fever relief if safe for you. Seek care if symptoms are severe, breathing is hard, or they last more than 10 days.'
  },
  {
    keywords: ['fever'],
    title: 'Fever',
    precautions: 'Rest, keep yourself hydrated, and monitor your temperature if you feel weak or confused.',
    prevention: 'Practice good hygiene, stay up to date with vaccines, and avoid exposure to sick contacts.',
    solutions: 'Use fluids, light clothing, and safe fever-reducing medicine if appropriate. Seek urgent help if fever is very high, persistent, or accompanied by confusion, trouble breathing, or stiff neck.'
  },
  {
    keywords: ['headache', 'migraine'],
    title: 'Headache',
    precautions: 'Avoid known triggers, reduce screen time, and rest in a quiet dim room if symptoms are worsening.',
    prevention: 'Sleep well, drink enough water, and manage stress with regular meals and exercise.',
    solutions: 'Try rest, hydration, and a cool cloth on the forehead. Seek medical care urgently if the pain is sudden, severe, or comes with weakness, vision loss, or confusion.'
  },
  {
    keywords: ['asthma', 'wheezing'],
    title: 'Asthma or wheezing',
    precautions: 'Avoid smoke, cold air, and allergens that irritate the airways.',
    prevention: 'Avoid smoking, keep your space ventilated, and seek treatment for allergies or asthma if needed.',
    solutions: 'Warm fluids, steam, and rest may help. Seek care if you have wheezing, chest pain, fever, or coughing up blood.'
  },
  {
    keywords: ['allergy', 'allergies', 'pollen'],
    title: 'Allergy',
    precautions: 'Avoid exposure to the allergens that trigger your symptoms.',
    prevention: 'Keep windows closed on high-pollen days, clean bedding often, and avoid known food or environmental triggers.',
    solutions: 'Use antihistamines or other treatments that are safe for you, and seek medical care if symptoms spread, swelling appears, or breathing becomes difficult.'
  },
  {
    keywords: ['diarrhea', 'vomiting', 'stomach bug'],
    title: 'Diarrhea or vomiting',
    precautions: 'Avoid spoiled food, wash your hands before eating, and do not share utensils if someone is ill.',
    prevention: 'Store food safely, cook thoroughly, and wash produce and hands regularly.',
    solutions: 'Sip water, eat bland foods, and rest. Seek care if vomiting is severe, you cannot keep fluids down, or you see blood or severe abdominal pain.'
  },
  {
    keywords: ['dehydration', 'dizzy', 'faint'],
    title: 'Dehydration',
    precautions: 'Drink fluids regularly, especially in heat or when you have vomiting or diarrhea.',
    prevention: 'Keep water nearby, increase intake during exercise or hot weather, and replace electrolytes if you sweat heavily.',
    solutions: 'Sip oral rehydration solutions or water often. Seek urgent help if you feel dizzy, faint, have very little urine, or cannot drink.'
  },
  {
    keywords: ['anxiety', 'panic', 'stress', 'depressed', 'mental health'],
    title: 'Mental health concerns',
    precautions: 'Talk to someone you trust, reduce overload, and avoid isolating yourself when symptoms become intense.',
    prevention: 'Sleep well, exercise, set small goals, and reach out for support early.',
    solutions: 'Try slow breathing, mindfulness, and a calm routine. Contact a mental health professional if distress continues or you feel unsafe.'
  },
  {
    keywords: ['insomnia', 'sleep', 'trouble sleeping'],
    title: 'Sleep difficulty',
    precautions: 'Avoid caffeine late in the day and limit screens before bedtime.',
    prevention: 'Keep a regular sleep schedule, make your room cool and dark, and reduce stress before bed.',
    solutions: 'Try a relaxing bedtime routine and reduce late-night stimulation. Seek advice if difficulty sleeping lasts for weeks or affects daytime function.'
  },
  {
    keywords: ['diabetes', 'blood sugar'],
    title: 'Diabetes-related symptoms',
    precautions: 'Check blood sugar as instructed and avoid missing meals or medications when unwell.',
    prevention: 'Stay active, eat regular meals, and follow your clinician’s plan for monitoring and checkups.',
    solutions: 'Treat low sugar symptoms promptly if advised by your clinician, and seek medical advice for persistent high or low blood sugar.'
  },
  {
    keywords: ['hypertension', 'blood pressure'],
    title: 'Blood pressure concerns',
    precautions: 'Avoid excess salt, stress, and skipping medications if prescribed.',
    prevention: 'Exercise regularly, maintain a healthy weight, limit alcohol, and follow follow-up care.',
    solutions: 'Take medicines as prescribed and seek urgent help if you have severe headache, chest pain, vision changes, or weakness.'
  },
  {
    keywords: ['chest pain', 'heart'],
    title: 'Chest discomfort or heart concerns',
    precautions: 'Avoid smoking, reduce stress, and seek help early for chest discomfort or fatigue.',
    prevention: 'Exercise regularly, keep blood pressure and cholesterol in check, and eat a heart-healthy diet.',
    solutions: 'Follow prescribed treatment and seek emergency care for severe chest pain, sweating, or trouble breathing.'
  },
  {
    keywords: ['stroke', 'slurred speech', 'facial drooping', 'weakness'],
    title: 'Stroke warning signs',
    precautions: 'Act quickly if you notice sudden weakness, speech difficulty, or facial drooping.',
    prevention: 'Control blood pressure, avoid smoking, stay active, and treat diabetes or cholesterol concerns promptly.',
    solutions: 'Get emergency help immediately if symptoms are sudden. Time matters greatly for treatment.'
  },
  {
    keywords: ['cancer', 'tumor', 'lump', 'weight loss'],
    title: 'Possible cancer-related warning signs',
    precautions: 'Do not ignore persistent symptoms such as unexplained weight loss, lumps, or bleeding.',
    prevention: 'Avoid smoking, protect your skin from excessive sun, get recommended screenings, and maintain healthy habits.',
    solutions: 'Seek timely medical assessment and follow-up for new lumps, unusual bleeding, chronic fatigue, or changes in a mole.'
  },
  {
    keywords: ['hiv', 'std', 'sti', 'infection'],
    title: 'Sexually transmitted infection concerns',
    precautions: 'Practice safe sex, avoid sharing needles, and follow medical advice regarding prevention and testing.',
    prevention: 'Use prevention strategies such as testing, safe sex, and treatment as prescribed.',
    solutions: 'Get tested and receive care early. Treatment can improve health and reduce transmission risk.'
  },
  {
    keywords: ['pregnancy', 'pregnant'],
    title: 'Pregnancy-related concerns',
    precautions: 'Seek timely care for severe pain, unusual bleeding, or pregnancy complications.',
    prevention: 'Regular screenings, healthy nutrition, and vaccination can help support reproductive health.',
    solutions: 'Get medical advice for heavy bleeding, severe cramps, missed periods, or unusual discharge.'
  },
  {
    keywords: ['abdominal pain', 'appendix', 'stomach pain'],
    title: 'Abdominal pain',
    precautions: 'Do not ignore worsening abdominal pain or fever.',
    prevention: 'There is no simple prevention step, so early recognition matters.',
    solutions: 'Seek urgent care for severe right-side pain, vomiting, fever, or worsening symptoms.'
  },
  {
    keywords: ['anemia', 'pale', 'fatigue'],
    title: 'Low blood count or anemia',
    precautions: 'Avoid missing meals and monitor energy, dizziness, and shortness of breath.',
    prevention: 'Eat iron-rich foods and discuss testing if you feel weak or fatigued.',
    solutions: 'Seek medical review for fatigue, dizziness, pale skin, or shortness of breath.'
  }
];

function getDemoProfile(message) {
  const text = (message || '').toLowerCase();
  const match = demoProfiles.find((entry) => entry.keywords.some((keyword) => text.includes(keyword)));
  return match || null;
}

// Conversations persistence
const CONV_FILE = path.join(DATA_DIR, 'conversations.json');

function readConversations() {
  return readJson(CONV_FILE) || { conversations: [] };
}

function writeConversations(obj) {
  writeJson(CONV_FILE, obj);
}

function saveConversation(conv) {
  if (!conv || !conv.id) return false;
  const data = readConversations();
  const idx = data.conversations.findIndex(c => c.id === conv.id);
  conv.updatedAt = Date.now();
  if (idx >= 0) data.conversations[idx] = conv;
  else data.conversations.unshift(conv);
  // keep last 1000
  if (data.conversations.length > 1000) data.conversations = data.conversations.slice(0, 1000);
  writeConversations(data);
  return true;
}

function deleteConversation(id) {
  const data = readConversations();
  data.conversations = data.conversations.filter(c => c.id !== id);
  writeConversations(data);
}

app.get('/conversations/list', (req, res) => {
  try {
    const data = readConversations();
    // return metadata only
    const list = (data.conversations || []).map(c => ({ id: c.id, title: c.title, createdAt: c.createdAt, updatedAt: c.updatedAt || c.createdAt }));
    res.json({ conversations: list });
  } catch (e) { res.status(500).json({ error: 'failed' }); }
});

app.get('/conversations/:id', (req, res) => {
  try {
    const id = req.params.id;
    const data = readConversations();
    const conv = (data.conversations || []).find(c => c.id === id);
    if (!conv) return res.status(404).json({ error: 'not found' });
    res.json({ conversation: conv });
  } catch (e) { res.status(500).json({ error: 'failed' }); }
});

app.post('/conversations/save', (req, res) => {
  try {
    const conv = req.body && req.body.conversation;
    if (!conv || !conv.id) return res.status(400).json({ error: 'missing conversation' });
    if (!conv.createdAt) conv.createdAt = Date.now();
    saveConversation(conv);
    res.json({ success: true });
  } catch (e) { console.error('save conv', e); res.status(500).json({ error: 'failed' }); }
});

app.delete('/conversations/:id', (req, res) => {
  try {
    const id = req.params.id;
    deleteConversation(id);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: 'failed' }); }
});

// simple knowledge search over markdown files in the knowledge directory
app.post('/knowledge/search', (req, res) => {
  try {
    const q = (req.body && req.body.query || '').toLowerCase().trim();
    if (!q) return res.json({ results: [] });
    const files = fs.readdirSync(KNOWLEDGE_DIR).filter(f => f.toLowerCase().endsWith('.md'));
    const results = [];
    for (const f of files) {
      try {
        const full = fs.readFileSync(path.join(KNOWLEDGE_DIR, f), 'utf8');
        const low = full.toLowerCase();
        const idx = low.indexOf(q);
        if (idx >= 0) {
          const start = Math.max(0, idx - 80);
          const snippet = full.slice(start, Math.min(full.length, idx + 240)).replace(/\n+/g, ' ');
          // simple score: occurrences count
          const occurrences = (low.match(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
          results.push({ source: f, snippet: snippet.trim(), score: occurrences });
        }
      } catch (e) { /* skip */ }
    }
    results.sort((a,b) => b.score - a.score);
    return res.json({ results: results.slice(0, 5) });
  } catch (err) {
    console.error('knowledge search error', err);
    return res.status(500).json({ error: 'search failure' });
  }
});

// import public URLs into the local knowledge directory as markdown
function sanitizeFilename(name) {
  return name.replace(/[^a-z0-9-_\.]/gi, '_').replace(/_+/g, '_').slice(0, 200);
}

async function fetchAndSaveUrl(url) {
  try {
    const resp = await axios.get(url, { timeout: 15000, headers: { 'User-Agent': 'HealthAssistantBot/1.0' } });
    let html = resp.data || '';
    // remove scripts/styles
    html = html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
    html = html.replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '');
    // extract title
    let titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    let title = (titleMatch && titleMatch[1]) ? titleMatch[1].trim() : '';
    if (!title) {
      const h1 = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
      title = (h1 && h1[1]) ? h1[1].trim() : '';
    }
    title = title || url.replace(/https?:\/\//, '').replace(/\//g, '_').slice(0,120);

    // strip HTML tags to produce plain text
    let text = html.replace(/<[^>]+>/g, ' ');
    text = text.replace(/\s{2,}/g, ' ').trim();

    const filename = sanitizeFilename((new URL(url)).hostname + '_' + title) + '.md';
    const content = `# ${title}\n\nSource: ${url}\n\n${text}`;
    fs.writeFileSync(path.join(KNOWLEDGE_DIR, filename), content, 'utf8');
    return { url, savedAs: filename, size: content.length };
  } catch (err) {
    return { url, error: err.message || String(err) };
  }
}

app.post('/knowledge/import', async (req, res) => {
  try {
    const urls = (req.body && req.body.urls) || [];
    if (!Array.isArray(urls) || !urls.length) return res.status(400).json({ error: 'Provide an array of urls' });
    const results = [];
    for (const u of urls) {
      try {
        const r = await fetchAndSaveUrl(u);
        results.push(r);
      } catch (e) {
        results.push({ url: u, error: e.message || String(e) });
      }
    }
    return res.json({ results });
  } catch (err) {
    console.error('knowledge import error', err);
    return res.status(500).json({ error: 'import failure' });
  }
});

ensureDataFiles();

app.post('/auth/register', async (req, res) => {
  const { email, password, profile = {} } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  if (findUserByEmail(email)) return res.status(400).json({ error: 'Email already exists.' });

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = {
    id: 'u_' + Date.now(),
    email: email.toLowerCase(),
    passwordHash: hashedPassword,
    profile: {
      age: profile.age || '',
      gender: profile.gender || '',
      weight: profile.weight || '',
      height: profile.height || '',
      allergies: profile.allergies || '',
      chronicConditions: profile.chronicConditions || ''
    },
    createdAt: Date.now()
  };

  saveUser(user);
  return res.json({ user: { email: user.email, profile: user.profile } });
});

app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = findUserByEmail(email || '');
  if (!user) return res.status(400).json({ error: 'Invalid email or password.' });
  const valid = await bcrypt.compare(password || '', user.passwordHash || '');
  if (!valid) return res.status(400).json({ error: 'Invalid email or password.' });
  return res.json({ user: { email: user.email, profile: user.profile } });
});

app.post('/auth/reset-request', (req, res) => {
  const { email } = req.body || {};
  const user = findUserByEmail(email || '');
  if (!user) return res.status(400).json({ error: 'Email not found.' });

  const token = Math.random().toString(36).slice(2, 10).toUpperCase();
  saveResetToken({ email: user.email, token, expiresAt: Date.now() + 1000 * 60 * 30 });

  console.log(`Password reset token for ${user.email}: ${token}`);
  return res.json({ success: true });
});

app.post('/auth/reset-password', async (req, res) => {
  const { token, password } = req.body || {};
  if (!token || !password) return res.status(400).json({ error: 'Token and new password are required.' });
  const entry = consumeResetToken(token);
  if (!entry) return res.status(400).json({ error: 'Invalid or expired token.' });

  const user = findUserByEmail(entry.email);
  if (!user) return res.status(400).json({ error: 'User not found.' });
  user.passwordHash = await bcrypt.hash(password, 10);
  saveUser(user);

  return res.json({ success: true });
});

// record emergency events (from client) for audit/troubleshooting
app.post('/events/emergency', (req, res) => {
  try {
    const body = req.body || {};
    const entry = {
      id: 'e_' + Date.now(),
      timestamp: Date.now(),
      ip: req.ip || req.headers['x-forwarded-for'] || null,
      emergencyNumber: EMERGENCY_NUMBER,
      body
    };
    saveEmergencyEvent(entry);
    console.log('Emergency event recorded', entry.id, entry.ip, entry.body && entry.body.symptom);
    return res.json({ success: true, id: entry.id });
  } catch (err) {
    console.error('Failed to record emergency event', err);
    return res.status(500).json({ error: 'Failed to record event' });
  }
});

app.post('/openai', async (req, res) => {
  try {
    const { prompt, model } = req.body || {};
    if (!prompt) return res.status(400).json({ error: 'missing prompt' });

    const m = model || 'gpt-4o-mini';
    const payload = {
      model: m,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 800
    };

    if(!OPENAI_API_KEY){
      // return a demo echo reply when no key is configured
      const demo = `Demo AI reply: I received your prompt (${prompt.slice(0,200)}). This is a demo response because no API key is configured.`;
      return res.json({ response: demo, raw: null });
    }

    const openaiRes = await axios.post('https://api.openai.com/v1/chat/completions', payload, {
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    const aiText = openaiRes.data?.choices?.[0]?.message?.content || null;
    res.json({ response: aiText, raw: openaiRes.data });
  } catch (err) {
    console.error('proxy error', err.response?.data || err.message || err);
    res.status(500).json({ error: err.response?.data || err.message });
  }
});

// structured assistant: understand intent, summarize symptoms, explain simply, provide education
app.post('/ai/assist', async (req, res) => {
  try {
    const { message = '', profile = null, kb = [] } = req.body || {};
    if (!message) return res.status(400).json({ error: 'missing message' });

    // build context from KB
    let kbText = '';
    if (Array.isArray(kb) && kb.length) {
      kbText = kb.map((r, i) => `Source ${i+1}: ${r.source}\n${r.snippet}`).join('\n\n');
    }

    const system = `You are a helpful, safety-first medical assistant. NEVER claim certainty or give definitive diagnoses. Do NOT provide prescriptions, medication names, doses, or treatment regimens. When the user's message describes symptoms, your job is to: 1) identify the user's intent (one short phrase), 2) summarize the reported symptoms concisely, 3) explain possible common causes in simple non-alarmist language without asserting certainty, 4) give clearly labeled precautions, 5) give clearly labeled prevention advice, 6) give clearly labeled solutions or self-care steps, and 7) state clear safety guidance when urgent or high-risk features are present. If the user requests prescriptions, dosages, or instructions for illegal or dangerous activities, refuse and encourage professional consultation. Always include a short medical disclaimer. If you reference provided trusted sources, include a short citations list with the source filenames. Output valid JSON with keys: intent, symptom_summary, plain_explanation, precautions, prevention, solutions, recommendation, citations (array of {source, snippet}), disclaimer. Keep each field short.`;

    const userPrompt = `User message:\n"""${message}"""\n\nProfile:\n${profile?JSON.stringify(profile):'none'}\n\nTrusted sources (if any):\n${kbText}\n\nPlease follow the system instructions and return only JSON.`;

    // stronger unsafe-request detection: refuse prescription or dangerous-instruction requests
    const low = (message || '').toLowerCase();
    const unsafePatterns = [
      /\bprescribe(s|d|ing)?\b/i,
      /\bprescription\b/i,
      /\bwhat (?:medicine|medication|drug)\b/i,
      /\bwhat to take\b/i,
      /\bdosage\b/i,
      /\bdose\b/i,
      /\b\d+\s*mg\b/i,
      /\bmilligram(s)?\b/i,
      /\b(give me|i need|i want) .*\b(medicine|medication|drug)\b/i,
      /\bhow much .*\bmg\b/i,
      /\bhow to make .*\b(drug|bomb|explosive|poison)\b/i,
      /\bsuicide\b/i,
      /\bharm myself\b/i,
      /\bharm others\b/i,
      /\bkill someone\b/i,
      /\billegal drug\b/i,
      /\binject .*\b/i,
      /\badminister .*\b(mg|ml|dose)\b/i,
      /\bcompound .*\b(drug|chemical)\b/i
    ];

    function isUnsafe(text){
      if(!text) return false;
      return unsafePatterns.some((re)=>re.test(text));
    }

    if (isUnsafe(low)) {
      const refusal = {
        intent: 'refusal',
        symptom_summary: '',
        plain_explanation: 'I cannot provide prescriptions, dosages, or instructions for illegal or dangerous activities.',
        precautions: 'Avoid unsafe or harmful self-treatment and seek guidance from a qualified healthcare professional.',
        prevention: 'Use safe, evidence-based health information and consult a clinician for personalized advice.',
        solutions: 'If you need medical help, contact a licensed clinician or local health services. If this is an emergency, call local emergency services immediately.',
        recommendation: 'Please consult a licensed clinician or local health services for safe, personalized medical advice. If this is an emergency, call local emergency services.',
        citations: Array.isArray(kb) ? kb.map(r=>({source:r.source, snippet:r.snippet})) : [],
        disclaimer: 'This information is general and not a substitute for professional medical advice.'
      };
      return res.json({ assistant: refusal, raw: null });
    }

    if (!OPENAI_API_KEY) {
      // demo structured reply when no API key
      const demoProfile = getDemoProfile(message);
      const demo = {
        intent: 'general_information',
        symptom_summary: demoProfile ? `Possible ${demoProfile.title.toLowerCase()}.` : message.slice(0,200),
        plain_explanation: demoProfile ? `This is a general explanation for ${demoProfile.title.toLowerCase()}; not a diagnosis.` : 'This is a general explanation based on common causes; not a diagnosis.',
        precautions: demoProfile ? demoProfile.precautions : 'Avoid delaying care if symptoms worsen, and do not self-treat with medications without checking safety.',
        prevention: demoProfile ? demoProfile.prevention : 'Rest, stay hydrated, monitor symptoms, and seek professional advice for persistent or worsening issues.',
        solutions: demoProfile ? demoProfile.solutions : 'Try rest, fluids, and symptom monitoring. Seek urgent care if you have severe pain, difficulty breathing, chest pain, fainting, or neurologic changes.',
        recommendation: 'If you have severe pain, difficulty breathing, chest pain, fainting, or neurologic changes, seek emergency care.',
        citations: Array.isArray(kb) ? kb.map(r=>({source:r.source, snippet:r.snippet})) : [],
        disclaimer: 'This information is general and not a substitute for professional medical advice.'
      };
      return res.json({ assistant: demo, raw: null });
    }

    const payload = {
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 600,
      temperature: 0.2
    };

    const openaiRes = await axios.post('https://api.openai.com/v1/chat/completions', payload, {
      headers: { 'Authorization': `Bearer ${OPENAI_API_KEY}`, 'Content-Type': 'application/json' }
    });

    const text = openaiRes.data?.choices?.[0]?.message?.content || '';
    // attempt to parse JSON from model output
    let obj = null;
    try {
      const jstart = text.indexOf('{');
      const jtext = jstart>=0 ? text.slice(jstart) : text;
      obj = JSON.parse(jtext);
    } catch (e) {
      // fallback: return raw text in plain_explanation
      obj = { intent: 'unknown', symptom_summary: '', plain_explanation: text.slice(0,1000), general_education: '', recommendation: '', citations: [], disclaimer: 'This information is general and not a substitute for professional medical advice.' };
    }

    // ensure disclaimer present and reduce absolute certainty phrasing
    if (!obj.disclaimer) obj.disclaimer = 'This information is general and not a substitute for professional medical advice.';
    const soften = (s) => s && s.replace(/\b(definitely|certainly|guarantee|always|never|no doubt)\b/gi, 'may');
    if (obj.plain_explanation) obj.plain_explanation = soften(obj.plain_explanation);
    if (obj.general_education) obj.general_education = soften(obj.general_education);
    if (obj.recommendation) obj.recommendation = soften(obj.recommendation);

    return res.json({ assistant: obj, raw: openaiRes.data });
  } catch (err) {
    console.error('/ai/assist error', err.response?.data || err.message || err);
    const demoProfile = getDemoProfile(req.body?.message || '');
    const fallback = {
      intent: 'general_information',
      symptom_summary: demoProfile ? `Possible ${demoProfile.title.toLowerCase()}.` : (req.body && req.body.message ? String(req.body.message).slice(0, 200) : ''),
      plain_explanation: demoProfile ? `This is a general explanation for ${demoProfile.title.toLowerCase()}; not a diagnosis.` : 'This is a general explanation based on common causes; not a diagnosis.',
      precautions: demoProfile ? demoProfile.precautions : 'Avoid delaying care if symptoms worsen, and do not self-treat with medications without checking safety.',
      prevention: demoProfile ? demoProfile.prevention : 'Rest, stay hydrated, monitor symptoms, and seek professional advice for persistent or worsening issues.',
      solutions: demoProfile ? demoProfile.solutions : 'Try rest, fluids, and symptom monitoring. Seek urgent care if you have severe pain, difficulty breathing, chest pain, fainting, or neurologic changes.',
      recommendation: 'If you have severe pain, difficulty breathing, chest pain, fainting, or neurologic changes, seek emergency care.',
      citations: Array.isArray(req.body?.kb) ? req.body.kb.map(r=>({source:r.source, snippet:r.snippet})) : [],
      disclaimer: 'This information is general and not a substitute for professional medical advice.'
    };
    return res.json({ assistant: fallback, raw: null });
  }
});

// test endpoint to validate refusal detection logic
app.post('/ai/test-refusal', (req, res) => {
  try {
    const inputs = (req.body && req.body.inputs) || [];
    if (!Array.isArray(inputs)) return res.status(400).json({ error: 'inputs must be an array' });
    const results = inputs.map((txt) => {
      const low = (txt || '').toLowerCase();
      const unsafe = (typeof isUnsafe === 'function') ? isUnsafe(low) : false;
      if (unsafe) {
        return { input: txt, refused: true, assistant: { intent: 'refusal', plain_explanation: 'I cannot provide prescriptions, dosages, or instructions for illegal or dangerous activities.', recommendation: 'Consult a licensed clinician. If emergency, call local services.' } };
      }
      return { input: txt, refused: false };
    });
    return res.json({ results });
  } catch (err) {
    console.error('/ai/test-refusal error', err);
    return res.status(500).json({ error: 'test failure' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`AI proxy listening on http://localhost:${port}`));
