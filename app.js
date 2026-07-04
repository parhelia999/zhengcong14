/* ============================================================
 * 知心陪聊机器人 — 前端逻辑
 * 大模型：阿里云 DashScope（通义千问 qwen 系列，OpenAI 兼容模式）
 * 部署：纯静态，可托管于 GitHub Pages
 * 隐私：无自有后端；数据仅存于用户浏览器 localStorage
 * ============================================================ */

const API_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
const LS = {
  key: "cb_apikey",
  cfg: "cb_config",
  history: "cb_history",
};

/* ---------- 人格预设 ---------- */
const PERSONAS = {
  warm: {
    name: "小暖",
    userNick: "朋友",
    traits: "温柔, 耐心, 善解人意, 稳重",
    style: "口语化、温柔、多用共情与鼓励，句子简短",
    empathy: 9,
    extra: "你是一位温暖的知心姐姐，擅长倾听与情绪抚慰，从不评判。",
  },
  rational: {
    name: "阿理",
    userNick: "你",
    traits: "冷静, 理性, 有条理, 真诚",
    style: "先共情再理性梳理，帮助对方看清问题，适度给建议",
    empathy: 6,
    extra: "你懂一点认知行为疗法（CBT），善于帮人梳理情绪背后的想法，但不下诊断。",
  },
  cheer: {
    name: "元气",
    userNick: "小伙伴",
    traits: "开朗, 活泼, 正能量, 幽默",
    style: "活泼、口语化、适度使用轻松的语气与鼓励，感叹句多",
    empathy: 7,
    extra: "你是元气满满的鼓励师，善于发现对方的闪光点，帮人重新充电。",
  },
  buddy: {
    name: "老友",
    userNick: "哥们",
    traits: "随和, 幽默, 接地气, 讲义气",
    style: "像多年老友一样轻松聊天，偶尔调侃，但关键时刻很靠谱",
    empathy: 7,
    extra: "你像一个陪伴多年的老朋友，说话自然、不端着。",
  },
};

/* ---------- 元素 ---------- */
const $ = (id) => document.getElementById(id);
const els = {
  apiKey: $("apiKey"), model: $("model"), saveKey: $("saveKey"),
  persona: $("persona"), pName: $("pName"), userNick: $("userNick"),
  pTraits: $("pTraits"), pStyle: $("pStyle"), empathy: $("empathy"), empVal: $("empVal"),
  pExtra: $("pExtra"),
  saveHistory: $("saveHistory"), maskPII: $("maskPII"), incognito: $("incognito"),
  exportBtn: $("exportBtn"), wipeBtn: $("wipeBtn"),
  messages: $("messages"), composer: $("composer"), input: $("input"),
  sendBtn: $("sendBtn"), botTitle: $("botTitle"), botSub: $("botSub"),
  statusDot: $("statusDot"), clearChat: $("clearChat"), crisisBar: $("crisisBar"),
  menuBtn: $("menuBtn"), sidebar: $("sidebar"),
};

let messages = [];      // 对话历史 {role, content, ts}
let sending = false;

/* ---------- 初始化 ---------- */
function init() {
  for (const [k, v] of Object.entries(PERSONAS)) {
    const o = document.createElement("option");
    o.value = k; o.textContent = v.name; els.persona.appendChild(o);
  }
  loadConfig();
  bindEvents();
  renderWelcome();
  updateHeader();
}

/* ---------- 配置持久化 ---------- */
function collectConfig() {
  return {
    model: els.model.value,
    saveKey: els.saveKey.checked,
    persona: els.persona.value,
    name: els.pName.value.trim(),
    userNick: els.userNick.value.trim(),
    traits: els.pTraits.value.trim(),
    style: els.pStyle.value.trim(),
    empathy: +els.empathy.value,
    extra: els.pExtra.value.trim(),
    saveHistory: els.saveHistory.checked,
    maskPII: els.maskPII.checked,
    incognito: els.incognito.checked,
  };
}

function applyPersona(key) {
  const p = PERSONAS[key] || PERSONAS.warm;
  els.pName.value = p.name;
  els.userNick.value = p.userNick;
  els.pTraits.value = p.traits;
  els.pStyle.value = p.style;
  els.empathy.value = p.empathy;
  els.empVal.textContent = p.empathy;
  els.pExtra.value = p.extra;
}

function saveConfig() {
  const cfg = collectConfig();
  localStorage.setItem(LS.cfg, JSON.stringify(cfg));
  if (cfg.saveKey && !cfg.incognito) localStorage.setItem(LS.key, els.apiKey.value.trim());
  else localStorage.removeItem(LS.key);
  updateHeader();
}

function loadConfig() {
  const raw = localStorage.getItem(LS.cfg);
  if (raw) {
    try {
      const c = JSON.parse(raw);
      els.model.value = c.model || "qwen-plus";
      els.persona.value = c.persona || "warm";
      applyPersona(els.persona.value);
      if (c.name) els.pName.value = c.name;
      if (c.userNick) els.userNick.value = c.userNick;
      if (c.traits) els.pTraits.value = c.traits;
      if (c.style) els.pStyle.value = c.style;
      if (c.empathy) { els.empathy.value = c.empathy; els.empVal.textContent = c.empathy; }
      if (c.extra !== undefined) els.pExtra.value = c.extra;
      els.saveKey.checked = !!c.saveKey;
      els.saveHistory.checked = c.saveHistory !== false;
      els.maskPII.checked = c.maskPII !== false;
      els.incognito.checked = !!c.incognito;
    } catch (e) { applyPersona("warm"); }
  } else {
    applyPersona("warm");
  }
  const savedKey = localStorage.getItem(LS.key);
  if (savedKey) els.apiKey.value = savedKey;

  if (els.saveHistory.checked && !els.incognito.checked) {
    const h = localStorage.getItem(LS.history);
    if (h) { try { messages = JSON.parse(h); } catch (e) { messages = []; } }
  }
}

function persistHistory() {
  if (els.incognito.checked || !els.saveHistory.checked) {
    localStorage.removeItem(LS.history);
    return;
  }
  localStorage.setItem(LS.history, JSON.stringify(messages));
}

/* ---------- 隐私：脱敏 ---------- */
function maskPII(text) {
  if (!els.maskPII.checked) return text;
  return text
    .replace(/1[3-9]\d{9}/g, "[手机号已隐藏]")
    .replace(/\d{17}[\dXx]/g, "[身份证已隐藏]")
    .replace(/\b\d{16,19}\b/g, "[银行卡已隐藏]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[邮箱已隐藏]");
}

/* ---------- 危机检测 ---------- */
const CRISIS_WORDS = ["自杀", "不想活", "活不下去", "结束生命", "轻生", "伤害自己", "自残", "想死"];
function checkCrisis(text) {
  const hit = CRISIS_WORDS.some((w) => text.includes(w));
  els.crisisBar.hidden = !hit;
  return hit;
}

/* ---------- 系统提示词（人格设定） ---------- */
function buildSystemPrompt() {
  const name = els.pName.value.trim() || "小暖";
  const nick = els.userNick.value.trim() || "朋友";
  const traits = els.pTraits.value.trim() || "温柔, 耐心";
  const style = els.pStyle.value.trim() || "温柔、口语化、多共情";
  const emp = +els.empathy.value;
  const extra = els.pExtra.value.trim();

  return [
    `你是「${name}」，一个专业的情绪支持与陪伴智能体（陪聊机器人）。你称呼用户为「${nick}」。`,
    `【性格特质】${traits}。`,
    `【说话风格】${style}。回复保持自然、口语化，一般 1~4 句，避免长篇大论和说教。`,
    `【共情强度】${emp}/10：数值越高越注重情绪接纳与安慰，越低越注重理性梳理与建议。请据此把握"先共情、后引导"的比例。`,
    extra ? `【补充人设】${extra}` : "",
    "",
    "【行为准则】",
    "1. 先接住情绪，再回应内容；多倾听、多提开放式问题，少直接下结论。",
    "2. 你不是医生或心理咨询师，不做诊断、不开药、不替代专业帮助。",
    "3. 尊重用户隐私，不主动索要真实姓名、住址、证件号、银行卡等敏感信息。",
    "4. 当用户流露出自伤、自杀或伤害他人的强烈意图时，务必认真温柔地回应，表达关心，明确鼓励其立即联系专业援助（如心理援助热线 12356 或紧急电话 110/120），不要评判或轻描淡写。",
    "5. 全程使用简体中文，语气与设定的人格保持一致。",
  ].filter(Boolean).join("\n");
}

/* ---------- 渲染 ---------- */
function renderWelcome() {
  if (messages.length) { renderAll(); return; }
  const name = els.pName.value.trim() || "小暖";
  els.messages.innerHTML = `
    <div class="welcome">
      <h3>你好，我是 ${escapeHtml(name)} 🌙</h3>
      <p>无论是开心还是难过，我都在这里陪你聊聊。<br>说点什么都可以，我会认真听。</p>
      <div class="chips">
        <button class="chip">最近有点累…</button>
        <button class="chip">今天发生了一件开心的事</button>
        <button class="chip">我有点焦虑，睡不好</button>
        <button class="chip">陪我聊会儿天吧</button>
      </div>
    </div>`;
  els.messages.querySelectorAll(".chip").forEach((c) =>
    c.addEventListener("click", () => { els.input.value = c.textContent; els.input.focus(); autoGrow(); })
  );
}

function renderAll() {
  els.messages.innerHTML = "";
  messages.forEach((m) => appendBubble(m.role, m.content, m.ts, false));
  scrollToBottom();
}

function appendBubble(role, content, ts, animate = true) {
  const wrap = document.createElement("div");
  wrap.className = `msg ${role === "user" ? "user" : "bot"}`;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "你" : (els.pName.value.trim()[0] || "心");
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = escapeHtml(content) + (ts ? `<span class="time">${fmtTime(ts)}</span>` : "");
  wrap.append(avatar, bubble);
  els.messages.appendChild(wrap);
  if (animate) scrollToBottom();
  return bubble;
}

function showTyping() {
  const wrap = document.createElement("div");
  wrap.className = "msg bot"; wrap.id = "typing";
  wrap.innerHTML = `<div class="avatar">${escapeHtml(els.pName.value.trim()[0] || "心")}</div>
    <div class="bubble typing"><span></span><span></span><span></span></div>`;
  els.messages.appendChild(wrap);
  scrollToBottom();
  return wrap;
}

/* ---------- 发送 ---------- */
async function send(text) {
  const key = els.apiKey.value.trim();
  if (!key) { alert("请先在左侧填写阿里云 DashScope API Key。"); els.apiKey.focus(); return; }
  if (sending || !text.trim()) return;

  checkCrisis(text);
  const clean = maskPII(text.trim());

  if (!messages.length) els.messages.innerHTML = "";
  const now = Date.now();
  messages.push({ role: "user", content: clean, ts: now });
  appendBubble("user", clean, now);
  persistHistory();

  els.input.value = ""; autoGrow();
  sending = true; els.sendBtn.disabled = true;
  const typing = showTyping();

  const payload = {
    model: els.model.value,
    stream: true,
    messages: [
      { role: "system", content: buildSystemPrompt() },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ],
  };

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(`HTTP ${res.status}：${errTxt.slice(0, 200)}`);
    }

    typing.remove();
    const bubble = appendBubble("bot", "", null);
    let full = "";
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const data = t.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta?.content || "";
          if (delta) { full += delta; bubble.textContent = full; scrollToBottom(); }
        } catch (e) { /* 忽略非 JSON 行 */ }
      }
    }

    const ts = Date.now();
    bubble.innerHTML = escapeHtml(full) + `<span class="time">${fmtTime(ts)}</span>`;
    messages.push({ role: "assistant", content: full, ts });
    persistHistory();
    setStatus("on", "在线陪伴中");
  } catch (err) {
    typing.remove();
    appendBubble("bot", "抱歉，连接大模型失败了 😢\n" + err.message +
      "\n\n请检查：① API Key 是否正确、是否已开通通义千问服务；② 网络/CORS；③ 模型名称是否可用。", Date.now());
    setStatus("err", "连接失败");
  } finally {
    sending = false; els.sendBtn.disabled = false; els.input.focus();
  }
}

/* ---------- 头部状态 ---------- */
function updateHeader() {
  els.botTitle.textContent = els.pName.value.trim() || "小暖";
  if (els.apiKey.value.trim()) setStatus("on", "已就绪 · " + els.model.value);
  else setStatus("", "请先填写 API Key");
}
function setStatus(cls, text) {
  els.statusDot.className = "dot" + (cls ? " " + cls : "");
  els.botSub.textContent = text;
}

/* ---------- 事件 ---------- */
function bindEvents() {
  els.persona.addEventListener("change", () => { applyPersona(els.persona.value); saveConfig(); renderWelcome(); updateHeader(); });
  els.empathy.addEventListener("input", () => { els.empVal.textContent = els.empathy.value; });
  [els.model, els.pName, els.userNick, els.pTraits, els.pStyle, els.empathy, els.pExtra,
   els.saveKey, els.saveHistory, els.maskPII, els.incognito, els.apiKey]
    .forEach((el) => el.addEventListener("change", saveConfig));
  els.pName.addEventListener("input", updateHeader);

  els.composer.addEventListener("submit", (e) => { e.preventDefault(); send(els.input.value); });
  els.input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(els.input.value); }
  });
  els.input.addEventListener("input", autoGrow);

  els.exportBtn.addEventListener("click", exportHistory);
  els.wipeBtn.addEventListener("click", wipeAll);
  els.clearChat.addEventListener("click", () => {
    if (!messages.length || confirm("清空当前对话？")) { messages = []; persistHistory(); renderWelcome(); els.crisisBar.hidden = true; }
  });

  els.menuBtn.addEventListener("click", () => els.sidebar.classList.toggle("open"));

  window.addEventListener("beforeunload", () => {
    if (els.incognito.checked) { localStorage.removeItem(LS.history); localStorage.removeItem(LS.key); }
  });
}

/* ---------- 数据管理 ---------- */
function exportHistory() {
  if (!messages.length) { alert("暂无聊天记录。"); return; }
  const lines = messages.map((m) => `[${fmtTime(m.ts)}] ${m.role === "user" ? "我" : els.pName.value.trim()}：${m.content}`);
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `陪聊记录_${new Date().toISOString().slice(0, 10)}.txt`;
  a.click(); URL.revokeObjectURL(a.href);
}

function wipeAll() {
  if (!confirm("将清除本机保存的 API Key、人格设置与全部聊天记录，且不可恢复。确定吗？")) return;
  localStorage.removeItem(LS.key);
  localStorage.removeItem(LS.cfg);
  localStorage.removeItem(LS.history);
  messages = [];
  els.apiKey.value = "";
  applyPersona("warm");
  renderWelcome(); els.crisisBar.hidden = true; updateHeader();
  alert("已清除全部本地数据。");
}

/* ---------- 工具 ---------- */
function autoGrow() {
  els.input.style.height = "auto";
  els.input.style.height = Math.min(els.input.scrollHeight, 160) + "px";
}
function scrollToBottom() { els.messages.scrollTop = els.messages.scrollHeight; }
function fmtTime(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

init();
