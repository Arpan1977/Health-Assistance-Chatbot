const authScreen = document.getElementById('authScreen');
const appShell = document.getElementById('appShell');
const chatMessages = document.getElementById('chatMessages');
const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');
const typingIndicator = document.getElementById('typingIndicator');
const phoneInput = document.getElementById('phoneInput');
const otpButton = document.getElementById('otpButton');
const otpSection = document.getElementById('otpSection');
const otpInput = document.getElementById('otpInput');
const verifyButton = document.getElementById('verifyButton');
const authMessage = document.getElementById('authMessage');
const googleBtn = document.getElementById('googleBtn');
const userBadge = document.getElementById('userBadge');
const userAvatar = document.getElementById('userAvatar');
const userDetails = document.getElementById('userDetails');
const showLoginBtn = document.getElementById('showLoginBtn');
const showRegisterBtn = document.getElementById('showRegisterBtn');
const showResetBtn = document.getElementById('showResetBtn');
const loginForm = document.getElementById('loginForm');
const loginEmailInput = document.getElementById('loginEmailInput');
const loginPasswordInput = document.getElementById('loginPasswordInput');
const registerForm = document.getElementById('registerForm');
const registerEmailInput = document.getElementById('registerEmailInput');
const registerPasswordInput = document.getElementById('registerPasswordInput');
const registerConfirmPasswordInput = document.getElementById('registerConfirmPasswordInput');
const profileAgeInput = document.getElementById('profileAgeInput');
const profileGenderInput = document.getElementById('profileGenderInput');
const profileWeightInput = document.getElementById('profileWeightInput');
const profileHeightInput = document.getElementById('profileHeightInput');
const profileAllergiesInput = document.getElementById('profileAllergiesInput');
const profileChronicInput = document.getElementById('profileChronicInput');
const resetRequestForm = document.getElementById('resetRequestForm');
const resetEmailInput = document.getElementById('resetEmailInput');
const resetPasswordForm = document.getElementById('resetPasswordForm');
const resetTokenInput = document.getElementById('resetTokenInput');
const resetNewPasswordInput = document.getElementById('resetNewPasswordInput');
const resetConfirmPasswordInput = document.getElementById('resetConfirmPasswordInput');
const API_BASE = window.API_BASE || 'http://localhost:3000';
// language (en, ne)
let LANG = localStorage.getItem('health-lang') || 'en';

const I18N = {
  en: {
    medical_disclaimer: 'Medical disclaimer: I provide general information only and am not a substitute for professional medical advice. Always consult a qualified healthcare professional for personal medical concerns.',
    emergency_label: 'EMERGENCY',
    call_help: 'Please call emergency services as soon as possible.',
    dismiss: 'Dismiss',
    how_long: 'How long have you had the',
    consult_provider: 'please consult your healthcare provider before taking medications.'
  },
  ne: {
    medical_disclaimer: 'चिकित्सकीय अस्वीकरण: म सामान्य जानकारी मात्र प्रदान गर्छु र व्यक्तिगत चिकित्सकीय सल्लाहको विकल्प हुँदैन। व्यक्तिगत चिन्ताको लागि योग्य स्वास्थ्यकर्मीसँग सल्लाह लिनुहोस्।',
    emergency_label: 'आपतकालीन',
    call_help: 'आपतकालीन सेवामा फोन गर्नुहोस्',
    dismiss: 'बन्द गर्नुहोस्',
    how_long: 'कति समयदेखि तपाईंसँग',
    consult_provider: 'दवाइ लिनु अघि कृपया आफ्नो स्वास्थ्य सेवा प्रदायकसँग सल्लाह गर्नुहोस्।'
  }
};

// Structured symptom UI elements
const symptomForm = document.getElementById('symptomForm');
const symptomInput = document.getElementById('symptomInput');
const durationInput = document.getElementById('durationInput');
const severityInput = document.getElementById('severityInput');
const ageInput = document.getElementById('ageInput');
const conditionsInput = document.getElementById('conditionsInput');
const pregnancyInput = document.getElementById('pregnancyInput');
const useStructuredBtn = document.getElementById('useStructuredBtn');

// Persistent user profile stored separately
function saveUserProfile(profile){
  try{ localStorage.setItem('health-user-profile', JSON.stringify(profile)); }catch(e){}
}

function loadUserProfile(){
  try{ const raw = localStorage.getItem('health-user-profile'); return raw?JSON.parse(raw):null; }catch(e){ return null; }
}

async function postJson(path, body){
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body)
    });
    return await res.json();
  } catch (err) {
    console.error('Network error', err);
    return { error: 'Network error' };
  }
}

async function getJson(path){
  try{ const res = await fetch(`${API_BASE}${path}`); return await res.json(); }catch(e){ console.error('GET error', e); return { error: 'Network error' }; }
}

function normalizeProfile(raw) {
  if (!raw) return null;
  return {
    age: raw.age || '',
    gender: raw.gender || '',
    weight: raw.weight || '',
    height: raw.height || '',
    allergies: raw.allergies || '',
    chronicConditions: raw.chronicConditions || ''
  };
}

function hasFirebaseAuth() {
  return !!(
    window.FIREBASE_CONFIG &&
    window.firebase &&
    firebase.auth &&
    Array.isArray(firebase.apps) &&
    firebase.apps.length > 0
  );
}

function buildStructuredSummary() {
  const data = {
    symptom: (symptomInput && symptomInput.value.trim()) || '',
    duration: (durationInput && durationInput.value.trim()) || '',
    severity: (severityInput && severityInput.value) || '',
    age: (ageInput && ageInput.value) || '',
    existing: (conditionsInput && conditionsInput.value.trim()) || '',
    pregnancy: (pregnancyInput && pregnancyInput.value) || 'unknown'
  };
  return data;
}

function getStructuredReply(data) {
  // Basic safe guidance and follow-ups based on structured data
  const symptom = data.symptom || 'symptom';
  const duration = data.duration;
  const severity = data.severity || 'unspecified';
  const age = data.age;
  const existing = data.existing;
  const pregnancy = data.pregnancy;

  // Urgent flags
  if (severity === 'severe') {
    const warn = `Your report indicates a severe ${symptom}. This may require urgent care. If you have severe pain, fainting, difficulty breathing, or altered consciousness, seek emergency care now.`;
    showEmergencyWarning(warn);
    return warn;
  }

  if (!duration) {
    followUpState = 'awaitingDuration';
    followUpSymptom = symptom || 'symptom';
    return `How long have you had the ${followUpSymptom.toLowerCase()}?`;
  }

  // Pregnancy-specific caution
  if (pregnancy === 'yes') {
    return `Because you reported pregnancy and have a ${symptom} for ${duration}, please consult your healthcare provider before taking medications. Rest, hydration, and contacting your clinician is recommended.`;
  }

  // Age and existing conditions influence
  let advice = `You report ${symptom} for ${duration}. Severity: ${severity}.`;
  if (existing) advice += ` Known conditions: ${existing}.`;
  if (age) advice += ` Age: ${age}.`;
  advice += ' For mild to moderate headache without fever or vomiting, try rest and hydration; consult a clinician before taking any medication. Seek care if symptoms worsen, you have fever, vomiting, or neurologic signs.';

  // Ask about fever/vomiting if not already covered by follow-up state
  followUpState = 'awaitingSymptomCheck';
  followUpSymptom = symptom || 'symptom';
  return advice + ` Do you also have fever or vomiting with your ${followUpSymptom.toLowerCase()}?`;
}

function applyUserProfile(profile){
  if(!profile) return;
  userBadge.textContent = profile.name || 'User';
  if(profile.name){ userAvatar.textContent = profile.name.split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase(); }
}

// load profile on startup
const _profile = loadUserProfile();
if(_profile) applyUserProfile(_profile);

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function addMessage(text, sender, persist = true) {
  const bubble = document.createElement('div');
  bubble.className = `message ${sender}`;
  bubble.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');
  chatMessages.appendChild(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  // persist user messages and completed bot messages when requested
  if (persist && (sender === 'user' || sender === 'bot')) {
    saveMessageToHistory({sender, text, time: Date.now()});
  }
}
// Conversation management: store multiple conversations
const CONV_KEY = 'health-conversations';
let conversations = [];
let currentConversationId = null;
let followUpState = null;
let followUpSymptom = null;
let emergencyActive = false;

function showEmergencyWarning(msg) {
  if (emergencyActive) return;
  emergencyActive = true;
  // disable composer
  try { messageInput.disabled = true; } catch(e){}
  try { document.querySelectorAll('.composer button').forEach(b=>b.disabled = true); } catch(e){}

  const existing = document.getElementById('emergencyBanner');
  if (existing) { existing.remove(); }
  const b = document.createElement('div');
  b.id = 'emergencyBanner';
  b.className = 'emergency-banner';
  b.innerHTML = `<div class="msg">${escapeHtml(I18N[LANG].emergency_label)}: ${escapeHtml(msg)}</div><div class="actions"><button id="callHelpBtn">${escapeHtml(I18N[LANG].call_help)}</button><button id="dismissEmergencyBtn">${escapeHtml(I18N[LANG].dismiss)}</button></div>`;
  document.body.appendChild(b);

  const callBtn = document.getElementById('callHelpBtn');
  const dismissBtn = document.getElementById('dismissEmergencyBtn');
  if (callBtn) callBtn.addEventListener('click', ()=>{
    // provide instruction; cannot place calls from browser
    window.open('tel:112');
  });
  if (dismissBtn) dismissBtn.addEventListener('click', ()=>{ hideEmergencyWarning(); });

  // send an anonymized event to the server for logging
  try{
    const payload = { message: msg, symptom: followUpSymptom || null, timestamp: Date.now(), profile: loadUserProfile() };
    postJson('/events/emergency', payload).then((resp)=>{ console.log('Emergency logged', resp); }).catch(()=>{});
  }catch(e){ console.error('Emergency log failed', e); }
}

function hideEmergencyWarning() {
  emergencyActive = false;
  try { messageInput.disabled = false; } catch(e){}
  try { document.querySelectorAll('.composer button').forEach(b=>b.disabled = false); } catch(e){}
  const existing = document.getElementById('emergencyBanner');
  if (existing) existing.remove();
  resetFollowUp();
}

function resetFollowUp() {
  followUpState = null;
  followUpSymptom = null;
}

function loadConversations(){
  try{
    const raw = localStorage.getItem(CONV_KEY);
    conversations = raw?JSON.parse(raw):[];
  }catch(e){ conversations = []; }
  if(!conversations || !conversations.length){
    const c = createConversation('New conversation');
    conversations = [c];
    currentConversationId = c.id;
    saveConversations();
  }
}

// load conversations from server and merge new ones
async function loadServerConversations(){
  try{
    const res = await getJson('/conversations/list');
    if (res && Array.isArray(res.conversations) && res.conversations.length){
      const serverList = res.conversations;
      const localIds = (conversations || []).map(c=>c.id);
      for(const meta of serverList){
        if(!localIds.includes(meta.id)){
          // fetch full conversation
          try{
            const full = await getJson(`/conversations/${meta.id}`);
            if(full && full.conversation){ conversations.push(full.conversation); }
          }catch(e){ console.error('failed fetch conv', meta.id, e); }
        }
      }
      if(conversations.length) { saveConversations(); renderConversationList(); renderCurrentConversation(); }
    }
  }catch(e){ console.error('loadServerConversations', e); }
}

async function syncConversationToServer(conv){
  try{
    await postJson('/conversations/save', { conversation: conv });
  }catch(e){ console.error('syncConversationToServer', e); }
}

function saveConversations(){
  try{ localStorage.setItem(CONV_KEY, JSON.stringify(conversations)); }catch(e){ console.error('saveConvos', e); }
}

function createConversation(title){
  const id = 'c_' + Date.now();
  const conv = {id, title: title || 'Conversation', createdAt: Date.now(), messages: []};
  conversations.unshift(conv);
  currentConversationId = id;
  saveConversations();
  renderConversationList();
  renderCurrentConversation();
  return conv;
}

function getCurrentConversation(){
  return conversations.find(c=>c.id === currentConversationId) || conversations[0] || null;
}

function saveMessageToHistory(msg){
  try{
    const conv = getCurrentConversation();
    if(!conv){ console.warn('no conversation'); return; }
    conv.messages.push(msg);
    // update title if first user message
    if(!conv.title || conv.title === 'New conversation'){ conv.title = msg.sender === 'user' ? msg.text.slice(0,40) : conv.title; }
    saveConversations();
    renderConversationList();
    // sync to server
    try{ syncConversationToServer(conv); }catch(e){ console.error('sync failed', e); }
  }catch(e){ console.error('saveMessage', e); }
}

function clearHistory(){
  const conv = getCurrentConversation();
  if(!conv) return;
  conv.messages = [];
  saveConversations();
  chatMessages.innerHTML = '';
  resetFollowUp();
  setAuthMessage('Current conversation cleared.');
  renderConversationList();
}

function exportHistory(){
  try{
    const conv = getCurrentConversation();
    const raw = JSON.stringify(conv || {}, null, 2);
    const blob = new Blob([raw], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = (conv?.title || 'conversation') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }catch(e){ console.error('export', e); }
}

function renderConversationList(){
  const list = document.getElementById('conversationList');
  if(!list) return;
  list.innerHTML = '';
  for(const c of conversations){
    const li = document.createElement('li');
    li.className = 'conversation-item' + (c.id===currentConversationId? ' active':'');
    li.dataset.id = c.id;
    li.innerHTML = `
      <div class="conversation-meta">
        <div class="conversation-title">${escapeHtml(c.title || 'Conversation')}</div>
        <div class="conversation-time">${new Date(c.createdAt).toLocaleString()}</div>
      </div>
      <button class="conversation-delete" data-id="${c.id}">Delete</button>
    `;
    li.addEventListener('click', (event)=>{
      if(event.target && event.target.matches('.conversation-delete')) return;
      currentConversationId = c.id; renderConversationList(); renderCurrentConversation();
    });
    const deleteBtn = li.querySelector('.conversation-delete');
    deleteBtn.addEventListener('click', (event)=>{
      event.stopPropagation();
      if(confirm('Delete this chat session?')){
        deleteConversationById(c.id);
      }
    });
    list.appendChild(li);
  }
}

function deleteConversationById(id){
  conversations = conversations.filter(c => c.id !== id);
  if(currentConversationId === id){
    const next = conversations[0];
    currentConversationId = next ? next.id : null;
  }
  saveConversations();
  renderConversationList();
  renderCurrentConversation();
  try{ fetch(`${API_BASE}/conversations/${id}`, { method:'DELETE' }); }catch(e){ console.error('delete remote conversation', e); }
}

function renderCurrentConversation(){
  chatMessages.innerHTML = '';
  const conv = getCurrentConversation();
  if(!conv) return;
  for(const m of conv.messages){ addMessage(m.text, m.sender, false); }
}

// initialize conversations and UI
loadConversations();
renderConversationList();
renderCurrentConversation();
// then merge server conversations
loadServerConversations();

if (_profile) {
  userBadge.textContent = _profile.name || _profile.email || 'User';
  renderUserDetails(_profile.profile || normalizeProfile(_profile));
  showApp();
  if (getCurrentConversation()?.messages.length === 0) {
    setTimeout(() => {
      streamBotReply('Welcome back! I am your Health AI assistant. Ask me anything about a condition, symptom, or wellness concern.');
    }, 250);
  }
}

if (showLoginBtn) showLoginBtn.addEventListener('click', () => setActiveTab(showLoginBtn));
if (showRegisterBtn) showRegisterBtn.addEventListener('click', () => setActiveTab(showRegisterBtn));
if (showResetBtn) showResetBtn.addEventListener('click', () => setActiveTab(showResetBtn));

if (loginForm) loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = loginEmailInput.value.trim();
  const password = loginPasswordInput.value;
  if (!email || !password) return setAuthMessage('Please enter email and password.', true);
  const response = await postJson('/auth/login', { email, password });
  if (response.error) return setAuthMessage(response.error, true);
  loginSuccess({ email: response.user.email, profile: response.user.profile });
});

if (registerForm) registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = registerEmailInput.value.trim();
  const password = registerPasswordInput.value;
  const confirmPassword = registerConfirmPasswordInput.value;
  if (!email || !password || !confirmPassword) return setAuthMessage('Please complete all registration fields.', true);
  if (password !== confirmPassword) return setAuthMessage('Passwords do not match.', true);
  const profile = {
    age: profileAgeInput.value.trim(),
    gender: profileGenderInput.value,
    weight: profileWeightInput.value.trim(),
    height: profileHeightInput.value.trim(),
    allergies: profileAllergiesInput.value.trim(),
    chronicConditions: profileChronicInput.value.trim()
  };
  const response = await postJson('/auth/register', { email, password, profile });
  if (response.error) return setAuthMessage(response.error, true);
  loginSuccess(response.user);
});

// structured data button
if (useStructuredBtn) useStructuredBtn.addEventListener('click', () => {
  const data = buildStructuredSummary();
  if (!data.symptom) return setAuthMessage('Please enter a primary symptom in the structured form.', true);
  addMessage(`${data.symptom} (structured)`, 'user');
  const reply = getStructuredReply(data);
  streamBotReply(reply);
});

if (resetRequestForm) resetRequestForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = resetEmailInput.value.trim();
  if (!email) return setAuthMessage('Please enter your email.', true);
  const response = await postJson('/auth/reset-request', { email });
  if (response.error) return setAuthMessage(response.error, true);
  setAuthMessage('Reset token sent. Use it in the Reset tab.', false);
  setActiveTab(showResetBtn);
});

if (resetPasswordForm) resetPasswordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const token = resetTokenInput.value.trim();
  const newPassword = resetNewPasswordInput.value;
  const confirmPassword = resetConfirmPasswordInput.value;
  if (!token || !newPassword || !confirmPassword) return setAuthMessage('Please fill in all password reset fields.', true);
  if (newPassword !== confirmPassword) return setAuthMessage('Passwords do not match.', true);
  const response = await postJson('/auth/reset-password', { token, password: newPassword });
  if (response.error) return setAuthMessage(response.error, true);
  setAuthMessage('Password reset successful. You can now login.', false);
  setActiveTab(showLoginBtn);
});

// new chat button
const newChatBtn = document.getElementById('newChatBtn');
if(newChatBtn) newChatBtn.addEventListener('click', ()=>{ createConversation('New conversation'); resetFollowUp(); setAuthMessage('Started new chat.'); });

function showTypingIndicator() {
  typingIndicator.classList.remove('hidden');
}

function hideTypingIndicator() {
  typingIndicator.classList.add('hidden');
}

function streamBotReply(text) {
  const bubble = document.createElement('div');
  bubble.className = 'message bot';
  chatMessages.appendChild(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  showTypingIndicator();

  const words = text.split(/(\s+)/);
  let index = 0;

  const interval = setInterval(() => {
    if (index >= words.length) {
      clearInterval(interval);
      hideTypingIndicator();
      chatMessages.scrollTop = chatMessages.scrollHeight;
      // when done, save final bot message
      saveMessageToHistory({sender:'bot', text, time: Date.now()});
      return;
    }

    const token = words[index];
    bubble.textContent += token;
    index += 1;
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }, 45);
}

// AI integration: if window.AI_CONFIG is present, attempt to fetch AI reply
async function fetchAIReply(prompt){
  try{
    const cfg = window.AI_CONFIG || {provider:'none'};
    if(cfg.provider === 'none') return null;

    if(cfg.provider === 'openai-direct'){
      // direct call to OpenAI REST (insecure for client-side keys)
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method:'POST',
        headers:{'Content-Type':'application/json', Authorization: 'Bearer ' + cfg.apiKey},
        body: JSON.stringify({model: cfg.model || 'gpt-4o-mini', messages:[{role:'user', content: prompt}], max_tokens:800})
      });
      const j = await res.json();
      return j?.choices?.[0]?.message?.content || null;
    }

    if(cfg.provider === 'openai' || cfg.provider === 'proxy'){
      // proxy endpoint expected to accept {prompt, model}
      const res = await fetch(cfg.endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({prompt, model: cfg.model})});
      const j = await res.json();
      return j?.response || null;
    }

    // add other providers here
    return null;
  }catch(e){ console.error('AI fetch error', e); return null; }
}

function showApp() {
  authScreen.classList.add('hidden');
  appShell.classList.remove('hidden');
  messageInput.focus();
  // persistent medical disclaimer banner
  try {
    let d = document.getElementById('medicalDisclaimer');
    if (!d) {
      d = document.createElement('div');
      d.id = 'medicalDisclaimer';
      d.className = 'medical-disclaimer';
      d.textContent = I18N[LANG].medical_disclaimer;
      const header = document.querySelector('.header') || appShell;
      if (header && header.parentNode) header.parentNode.insertBefore(d, header.nextSibling || header);
    }
  } catch (e) { /* ignore */ }
}

function createLanguageSelector(){
  try{
    const header = document.querySelector('.header') || document.body;
    if(!header) return;
    if(document.getElementById('langSelect')) return;
    const sel = document.createElement('select');
    sel.id = 'langSelect';
    sel.style.marginLeft = '8px';
    const optEn = document.createElement('option'); optEn.value='en'; optEn.textContent='English';
    const optNe = document.createElement('option'); optNe.value='ne'; optNe.textContent='नेपाली';
    sel.appendChild(optEn); sel.appendChild(optNe);
    sel.value = LANG;
    sel.addEventListener('change', ()=>{
      LANG = sel.value; localStorage.setItem('health-lang', LANG);
      // update disclaimer if present
      const d = document.getElementById('medicalDisclaimer'); if(d) d.textContent = I18N[LANG].medical_disclaimer;
    });
    // insert near header
    header.insertBefore(sel, header.firstChild);
  }catch(e){}
}

function setAuthMessage(message, isError = false) {
  authMessage.textContent = message;
  authMessage.style.color = isError ? '#b91c1c' : '#0f766e';
}

function setActiveTab(target) {
  document.querySelectorAll('.auth-tab').forEach((tab) => tab.classList.toggle('active', tab === target));
  document.querySelectorAll('.auth-form').forEach((form) => form.classList.add('hidden'));
  if (target === showLoginBtn) loginForm.classList.remove('hidden');
  if (target === showRegisterBtn) registerForm.classList.remove('hidden');
  if (target === showResetBtn) {
    resetRequestForm.classList.remove('hidden');
    resetPasswordForm.classList.remove('hidden');
  }
}

function clearAuthForms() {
  loginEmailInput.value = '';
  loginPasswordInput.value = '';
  registerEmailInput.value = '';
  registerPasswordInput.value = '';
  registerConfirmPasswordInput.value = '';
  profileAgeInput.value = '';
  profileGenderInput.value = '';
  profileWeightInput.value = '';
  profileHeightInput.value = '';
  profileAllergiesInput.value = '';
  profileChronicInput.value = '';
  resetEmailInput.value = '';
  resetTokenInput.value = '';
  resetNewPasswordInput.value = '';
  resetConfirmPasswordInput.value = '';
  otpInput.value = '';
  if (otpSection) otpSection.classList.add('hidden');
}

function performLogout() {
  if (hasFirebaseAuth()) {
    firebase.auth().signOut().catch(() => {});
  }
  localStorage.removeItem('health-user-profile');
  authScreen.classList.remove('hidden');
  appShell.classList.add('hidden');
  chatMessages.innerHTML = '';
  currentConversationId = null;
  emergencyActive = false;
  resetFollowUp();
  userBadge.textContent = 'Guest';
  userAvatar.textContent = 'G';
  userDetails.textContent = '';
  if (typeof setActiveTab === 'function' && showLoginBtn) {
    setActiveTab(showLoginBtn);
  }
  clearAuthForms();
}

function renderUserDetails(profile) {
  if (!profile) {
    userDetails.textContent = '';
    return;
  }
  const lines = [];
  if (profile.age) lines.push(`Age: ${profile.age}`);
  if (profile.gender) lines.push(`Gender: ${profile.gender}`);
  if (profile.weight) lines.push(`Weight: ${profile.weight} kg`);
  if (profile.height) lines.push(`Height: ${profile.height} cm`);
  if (profile.allergies) lines.push(`Allergies: ${profile.allergies}`);
  if (profile.chronicConditions) lines.push(`Conditions: ${profile.chronicConditions}`);
  userDetails.textContent = lines.join(' · ');
}

function loginSuccess(user) {
  const label = user.name || user.email || 'User';
  userBadge.textContent = label;
  saveUserProfile(user);
  renderUserDetails(user.profile || user);
  setAuthMessage('Signed in successfully.');
  showApp();
  // start a fresh conversation on login (like ChatGPT)
  setTimeout(() => {
    createConversation('New chat — ' + (label || 'You'));
    streamBotReply('Hello! I am your Health AI assistant. I can explain minor and major health topics, symptoms, precautions, preventive measures, and solutions in a clear and conversational way. Ask me anything about a condition, disease, or wellness concern.');
  }, 250);
}

// logout handler
const logoutBtn = document.getElementById('logoutBtn');
if(logoutBtn){
  logoutBtn.addEventListener('click', (event)=>{
    event.preventDefault();
    performLogout();
    setAuthMessage('Signed out.');
  });
}

// clear/export handlers
const clearBtn = document.getElementById('clearHistory');
if(clearBtn) clearBtn.addEventListener('click', ()=>{ clearHistory(); setAuthMessage('Chat history cleared.'); });
const exportBtn = document.getElementById('exportHistory');
if(exportBtn) exportBtn.addEventListener('click', ()=>{ exportHistory(); setAuthMessage('Export started.'); });

// legacy loadHistory removed; conversations initialize later

googleBtn.addEventListener('click', () => {
  console.log('Demo Google button clicked');
  // If Firebase is configured, use real sign-in flow
  if (window.FIREBASE_CONFIG && window.firebase && firebase.auth) {
    console.log('Firebase config detected — using Firebase Google sign-in');
    const provider = new firebase.auth.GoogleAuthProvider();
    firebase.auth().signInWithPopup(provider)
      .then((result) => {
        const user = result.user;
        loginSuccess(user.displayName || 'Google User');
      })
      .catch((err) => {
        console.error('Firebase Google sign-in error', err);
        setAuthMessage('Google sign-in failed: ' + err.message, true);
      });
    return;
  }

  // fallback demo
  loginSuccess('Google Demo');
});

otpButton.addEventListener('click', () => {
  const phone = phoneInput.value.trim();
  const validPhone = /^(\+977|977)?9[78]\d{8}$/.test(phone) || /^98\d{8}$/.test(phone) || /^97\d{8}$/.test(phone);

  if (!validPhone) {
    setAuthMessage('Please enter a valid Nepali mobile number, such as 98XXXXXXXX.', true);
    return;
  }

  // If Firebase is configured, use real phone auth (requires reCAPTCHA on page)
  if (window.FIREBASE_CONFIG && window.firebase && firebase.auth) {
    setAuthMessage('Sending OTP via Firebase...');
    // render invisible recaptcha container if not present
    if (!window.recaptchaVerifier) {
      const r = document.createElement('div');
      r.id = 'recaptcha-container';
      r.style.display = 'none';
      document.body.appendChild(r);
      window.recaptchaVerifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', {size: 'invisible'});
    }
    firebase.auth().signInWithPhoneNumber(phone.startsWith('+')?phone:`+977${phone.replace(/^0+/,'')}`, window.recaptchaVerifier)
      .then((confirmationResult) => {
        window._firebaseConfirmation = confirmationResult;
        otpSection.classList.remove('hidden');
        setAuthMessage('OTP sent via Firebase. Check your phone.');
      })
      .catch((err) => {
        console.error('Firebase phone error', err);
        setAuthMessage('Failed to send OTP: ' + err.message, true);
      });
    return;
  }

  // demo flow
  otpSection.classList.remove('hidden');
  setAuthMessage(`OTP sent to ${phone}. Demo OTP: 123456`);
});

verifyButton.addEventListener('click', () => {
  const enteredOtp = otpInput.value.trim();
  if (window._firebaseConfirmation) {
    window._firebaseConfirmation.confirm(enteredOtp)
      .then((res) => {
        const user = res.user;
        loginSuccess(user.phoneNumber || 'Phone User');
      })
      .catch((err) => {
        console.error('Firebase confirm error', err);
        setAuthMessage('OTP verification failed: ' + err.message, true);
      });
    return;
  }

  // demo fallback
  if (enteredOtp === '123456') {
    loginSuccess('Phone OTP');
  } else {
    setAuthMessage('Invalid OTP. Try 123456 for the demo.', true);
  }
});

const diseaseProfiles = [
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
    keywords: ['headache', 'migraine', 'cluster headache'],
    title: 'Headache or migraine',
    precautions: 'Avoid known triggers, reduce screen time, and rest in a quiet dim room if symptoms are worsening.',
    prevention: 'Sleep well, drink enough water, and manage stress with regular meals and exercise.',
    solutions: 'Try rest, hydration, and a cool cloth on the forehead. Seek medical care urgently if the pain is sudden, severe, or comes with weakness, vision loss, or confusion.'
  },
  {
    keywords: ['cough', 'bronchitis', 'pneumonia'],
    title: 'Cough or chest infection',
    precautions: 'Avoid smoke, cold air, and allergens that irritate the airways.',
    prevention: 'Avoid smoking, keep your space ventilated, and seek treatment for allergies or asthma if needed.',
    solutions: 'Warm fluids, steam, and rest may help. Seek care if you have wheezing, chest pain, fever, or coughing up blood.'
  },
  {
    keywords: ['asthma', 'wheezing'],
    title: 'Asthma',
    precautions: 'Avoid triggers such as smoke, dust, pollen, cold air, and strong odors.',
    prevention: 'Use your prescribed inhaler as directed, keep your environment clean, and follow your asthma action plan.',
    solutions: 'Take prescribed medication and seek urgent care if you cannot breathe normally, your lips turn blue, or your inhaler is not helping.'
  },
  {
    keywords: ['allergy', 'allergic', 'hay fever'],
    title: 'Allergy',
    precautions: 'Avoid exposure to the allergens that trigger your symptoms.',
    prevention: 'Keep windows closed on high-pollen days, clean bedding often, and avoid known food or environmental triggers.',
    solutions: 'Use antihistamines or other treatments that are safe for you, and seek medical care if symptoms spread, swelling appears, or breathing becomes difficult.'
  },
  {
    keywords: ['stomach', 'nausea', 'vomit', 'food poisoning', 'diarrhea', 'abdominal pain'],
    title: 'Stomach upset or food poisoning',
    precautions: 'Avoid spoiled food, wash your hands before eating, and do not share utensils if someone is ill.',
    prevention: 'Store food safely, cook thoroughly, and wash produce and hands regularly.',
    solutions: 'Sip water, eat bland foods, and rest. Seek care if vomiting is severe, you cannot keep fluids down, or you see blood or severe abdominal pain.'
  },
  {
    keywords: ['dehydration', 'thirst', 'electrolyte'],
    title: 'Dehydration',
    precautions: 'Drink fluids regularly, especially in heat or when you have vomiting or diarrhea.',
    prevention: 'Keep water nearby, increase intake during exercise or hot weather, and replace electrolytes if you sweat heavily.',
    solutions: 'Sip oral rehydration solutions or water often. Seek urgent help if you feel dizzy, faint, have very little urine, or cannot drink.'
  },
  {
    keywords: ['anxiety', 'stress', 'panic', 'depression', 'bipolar', 'schizophrenia'],
    title: 'Mental health concern',
    precautions: 'Talk to someone you trust, reduce overload, and avoid isolating yourself when symptoms become intense.',
    prevention: 'Sleep well, exercise, set small goals, and reach out for support early.',
    solutions: 'Try slow breathing, mindfulness, and a calm routine. Contact a mental health professional if distress continues or you feel unsafe.'
  },
  {
    keywords: ['insomnia', 'sleep', 'sleeping', 'sleep problem'],
    title: 'Sleep problem',
    precautions: 'Avoid caffeine late in the day and limit screens before bedtime.',
    prevention: 'Keep a regular sleep schedule, make your room cool and dark, and reduce stress before bed.',
    solutions: 'Try a relaxing bedtime routine and reduce late-night stimulation. Seek advice if difficulty sleeping lasts for weeks or affects daytime function.'
  },
  {
    keywords: ['diabetes', 'blood sugar', 'glucose', 'hypoglycemia', 'hyperglycemia'],
    title: 'Blood sugar concern',
    precautions: 'Check blood sugar as instructed and avoid missing meals or medications when unwell.',
    prevention: 'Stay active, eat regular meals, and follow your clinician’s plan for monitoring and checkups.',
    solutions: 'Treat low sugar symptoms promptly if advised by your clinician, and seek medical advice for persistent high or low blood sugar.'
  },
  {
    keywords: ['blood pressure', 'hypertension', 'high blood pressure'],
    title: 'High blood pressure',
    precautions: 'Avoid excess salt, stress, and skipping medications if prescribed.',
    prevention: 'Exercise regularly, maintain a healthy weight, limit alcohol, and follow follow-up care.',
    solutions: 'Take medicines as prescribed and seek urgent help if you have severe headache, chest pain, vision changes, or weakness.'
  },
  {
    keywords: ['heart disease', 'heart attack', 'angina', 'cardiac'],
    title: 'Heart disease or cardiac concern',
    precautions: 'Avoid smoking, reduce stress, and seek help early for chest discomfort or fatigue.',
    prevention: 'Exercise regularly, keep blood pressure and cholesterol in check, and eat a heart-healthy diet.',
    solutions: 'Follow prescribed treatment and seek emergency care for severe chest pain, sweating, or trouble breathing.'
  },
  {
    keywords: ['stroke', 'cerebrovascular'],
    title: 'Stroke',
    precautions: 'Act quickly if you notice sudden weakness, speech difficulty, or facial drooping.',
    prevention: 'Control blood pressure, avoid smoking, stay active, and treat diabetes or cholesterol concerns promptly.',
    solutions: 'Get emergency help immediately if symptoms are sudden. Time matters greatly for treatment.'
  },
  {
    keywords: ['cancer', 'tumor', 'leukemia', 'lymphoma', 'melanoma', 'breast cancer', 'lung cancer'],
    title: 'Cancer or tumor concern',
    precautions: 'Do not ignore persistent symptoms such as unexplained weight loss, lumps, or bleeding.',
    prevention: 'Avoid smoking, protect your skin from excessive sun, get recommended screenings, and maintain healthy habits.',
    solutions: 'Seek timely medical assessment and follow-up for new lumps, unusual bleeding, chronic fatigue, or changes in a mole.'
  },
  {
    keywords: ['hiv', 'aids', 'human immunodeficiency'],
    title: 'HIV or AIDS',
    precautions: 'Practice safe sex, avoid sharing needles, and follow medical advice regarding prevention and testing.',
    prevention: 'Use prevention strategies such as testing, safe sex, and treatment as prescribed.',
    solutions: 'Get tested and receive care early. Treatment can improve health and reduce transmission risk.'
  },
  {
    keywords: ['kidney disease', 'kidney failure', 'renal'],
    title: 'Kidney disease',
    precautions: 'Avoid dehydration, manage blood pressure, and use medications carefully.',
    prevention: 'Stay hydrated, control blood pressure and diabetes, and avoid unnecessary over-the-counter drugs.',
    solutions: 'Seek follow-up care for swelling, reduced urine, or persistent fatigue.'
  },
  {
    keywords: ['epilepsy', 'seizure', 'convulsion'],
    title: 'Seizure or epilepsy',
    precautions: 'Protect the person from injury and do not put anything in the mouth during a seizure.',
    prevention: 'Follow prescribed treatment and avoid triggers that are known to worsen seizures.',
    solutions: 'Seek emergency help if seizures last a long time, repeat, or the person does not wake up.'
  },
  {
    keywords: ['pregnancy', 'pregnant', 'menstrual', 'period', 'menopause', 'pcos'],
    title: 'Women health or reproductive concern',
    precautions: 'Seek timely care for severe pain, unusual bleeding, or pregnancy complications.',
    prevention: 'Regular screenings, healthy nutrition, and vaccination can help support reproductive health.',
    solutions: 'Get medical advice for heavy bleeding, severe cramps, missed periods, or unusual discharge.'
  },
  {
    keywords: ['std', 'sti', 'sexually transmitted', 'syphilis', 'gonorrhea', 'herpes', 'chlamydia'],
    title: 'Sexually transmitted infection',
    precautions: 'Use protection and avoid sharing needles or personal items that may spread infection.',
    prevention: 'Get tested, practice safe sex, and seek prompt treatment if symptoms appear.',
    solutions: 'Seek care for sores, discharge, pain, or rash. Early treatment helps prevent complications.'
  },
  {
    keywords: ['appendicitis', 'appendix'],
    title: 'Appendicitis',
    precautions: 'Do not ignore worsening abdominal pain or fever.',
    prevention: 'There is no simple prevention step, so early recognition matters.',
    solutions: 'Seek urgent care for severe right-side pain, vomiting, fever, or worsening symptoms.'
  },
  {
    keywords: ['anemia', 'iron deficiency'],
    title: 'Anemia or iron deficiency',
    precautions: 'Avoid missing meals and monitor energy, dizziness, and shortness of breath.',
    prevention: 'Eat iron-rich foods and discuss testing if you feel weak or fatigued.',
    solutions: 'Seek medical review for fatigue, dizziness, pale skin, or shortness of breath.'
  },
  {
    keywords: ['osteoporosis', 'bone density', 'weak bones'],
    title: 'Bone or osteoporosis concern',
    precautions: 'Prevent falls and protect bones with safe movement.',
    prevention: 'Get enough calcium and vitamin D, stay active, and follow screening advice.',
    solutions: 'Seek care for fractures, height loss, or back pain that may reflect bone loss.'
  },
  {
    keywords: ['eye', 'vision', 'blur', 'glaucoma', 'cataract'],
    title: 'Eye or vision concern',
    precautions: 'Protect the eyes from injury and avoid rubbing them.',
    prevention: 'Get regular eye checks and protect eyes from strain and UV exposure.',
    solutions: 'Seek care for sudden vision loss, flashes, pain, or persistent blurring.'
  },
  {
    keywords: ['hearing', 'ear pain', 'ear infection'],
    title: 'Ear or hearing concern',
    precautions: 'Avoid inserting objects into the ear and protect hearing from loud noise.',
    prevention: 'Keep ears dry, follow ear care advice, and limit prolonged loud exposure.',
    solutions: 'Seek care for ear pain, discharge, hearing loss, or dizziness.'
  }
];

function getBotReply(message) {
  const text = message.toLowerCase().trim();

  if (!text) {
    return 'Please tell me what you need help with.';
  }

  const urgentSignals = ['emergency', 'chest pain', 'trouble breathing', 'seizure', 'bleeding', 'fainting', 'sudden weakness', 'slurred speech'];
  if (urgentSignals.some((signal) => text.includes(signal))) {
    // show emergency banner and stop conversational flow
    const warn = 'This may be an emergency. Call local emergency services immediately (e.g., 112) or go to the nearest emergency department.';
    resetFollowUp();
    showEmergencyWarning(warn);
    return warn;
  }

  const yesPattern = /\b(yes|yep|yeah|yup|sure|positive|have)\b/;
  const noPattern = /\b(no|nope|nah|not really|do not|dont|never)\b/;
  const durationPattern = /\b(\d+\s*(hour|hours|day|days|week|weeks|month|months)|yesterday|today|for \d+|since|last night)\b/;

  if (followUpState === 'awaitingDuration') {
    if (durationPattern.test(text)) {
      followUpState = 'awaitingSymptomCheck';
      return LANG === 'ne' ? `के तपाईंसँग ${followUpSymptom.toLowerCase()} संग ज्वर वा उल्टी पनि छ?` : `Do you also have fever or vomiting with your ${followUpSymptom.toLowerCase()}?`;
    }
    return LANG === 'ne' ? `${I18N[LANG].how_long} ${followUpSymptom.toLowerCase()}?` : `How long have you had the ${followUpSymptom.toLowerCase()}?`;
  }

  if (followUpState === 'awaitingSymptomCheck') {
    if (yesPattern.test(text)) {
      resetFollowUp();
      const warn = `Because you have fever or vomiting with your ${followUpSymptom.toLowerCase()}, this may be more serious. If you have severe features (difficulty breathing, fainting, severe bleeding, seizures), seek emergency care now.`;
      // escalate if high-risk keywords present
      if (/(chest pain|trouble breathing|seizure|faint|bleed)/.test(text)) { showEmergencyWarning(warn); }
      return warn;
    }
    if (noPattern.test(text)) {
      resetFollowUp();
      return `If your ${followUpSymptom.toLowerCase()} started recently and you do not have fever or vomiting, try rest, hydration, light pain relief if appropriate, and monitor symptoms. Seek care if it becomes severe or does not improve.`;
    }
    return `Do you have fever or vomiting with your ${followUpSymptom.toLowerCase()}?`;
  }

  for (const entry of diseaseProfiles) {
    if (entry.keywords.some((keyword) => text.includes(keyword))) {
      followUpState = 'awaitingDuration';
      followUpSymptom = entry.title;
      return `How long have you had the ${entry.title.toLowerCase()}?`;
    }
  }

  if (text.includes('thank')) {
    return 'You are welcome. I am here to help with general wellness questions.';
  }

  return 'I can explain many health topics, including symptoms, causes, precautions, prevention, and solutions. Tell me the condition or symptom you want to understand, and I will explain it in a simple, conversational way. I am not a substitute for medical care.';
}

chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = messageInput.value.trim();
  if (!value) return;

  addMessage(value, 'user');
  messageInput.value = '';
  // try AI first, fallback to rule-based
  (async ()=>{
    // retrieve trusted sources
    let kb = null;
    try { kb = await postJson('/knowledge/search', { query: value }); } catch(e){ kb = null; }

    // call structured assistant
    try {
      const assistRes = await postJson('/ai/assist', { message: value, profile: loadUserProfile(), kb: (kb && kb.results) || [], language: LANG });
      if (assistRes && assistRes.assistant) {
        const a = assistRes.assistant;
        // build a friendly reply from structured fields
        let out = '';
        if (a.symptom_summary) out += `Summary: ${a.symptom_summary}\n\n`;
        if (a.plain_explanation) out += `Explanation: ${a.plain_explanation}\n\n`;
        if (a.precautions) out += `Precautions: ${a.precautions}\n\n`;
        if (a.prevention) out += `Prevention: ${a.prevention}\n\n`;
        if (a.solutions) out += `Solutions: ${a.solutions}\n\n`;
        if (a.general_education) out += `Education: ${a.general_education}\n\n`;
        if (a.recommendation) out += `Recommendation: ${a.recommendation}\n\n`;
        if (a.citations && a.citations.length) out += 'Sources:\n' + a.citations.map(c=>`- ${c.source}: ${c.snippet}`).join('\n');
        if (a.disclaimer) out += `\n\nDisclaimer: ${a.disclaimer}`;
        streamBotReply(out.trim());
        return;
      }
    } catch (e) { console.error('assist call failed', e); }

    // fallback to original AI / rule-based flow
    const ai = await fetchAIReply(value);
    const sourcesText = (kb && kb.results && kb.results.length) ? '\n\nSources:\n' + kb.results.map(r=>`- ${r.source.replace(/_/g,' ')}: ${r.snippet}`).join('\n') : '';
    if (ai) { streamBotReply(ai + sourcesText); return; }
    const reply = getBotReply(value) + sourcesText;
    streamBotReply(reply);
  })();
});
// Parallax removed to restore normal input interaction.
