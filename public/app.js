const conversation = document.querySelector('#conversation');
const welcome = document.querySelector('#welcome');
const form = document.querySelector('#composer');
const input = document.querySelector('#message-input');
const newChat = document.querySelector('#new-chat');
const clearChat = document.querySelector('#clear-chat');
const traceList = document.querySelector('#trace-list');
const enabledCount = document.querySelector('#enabled-count');
const agentToggles = [...document.querySelectorAll('#agent-toggles input')];
const messages = [];

function enabledAgents() {
  return agentToggles.filter((toggle) => toggle.checked).map((toggle) => toggle.value);
}

function updateAgentControls() {
  const enabled = enabledAgents().length;
  enabledCount.textContent = `${enabled} / ${agentToggles.length} on`;
  agentToggles.forEach((toggle) => toggle.closest('.agent-toggle').classList.toggle('is-off', !toggle.checked));
}

function renderTrace(trace = []) {
  traceList.replaceChildren();
  if (!trace.length) {
    const empty = document.createElement('div');
    empty.className = 'trace-empty';
    empty.textContent = 'Your next prompt will appear here.';
    traceList.append(empty);
    return;
  }

  trace.forEach((step, index) => {
    const item = document.createElement('div');
    item.className = 'trace-step';
    item.innerHTML = `<span class="trace-number">0${index + 1}</span><div><strong></strong><span></span></div>`;
    item.querySelector('strong').textContent = step.label;
    item.querySelector('div span').textContent = step.detail;
    traceList.append(item);
  });
}

function scrollToLatest() {
  conversation.scrollTo({ top: conversation.scrollHeight, behavior: 'smooth' });
}

function addMessage(role, content, pending = false, agent = 'General Homework Helper') {
  welcome?.remove();
  const element = document.createElement('article');
  element.className = `message ${role}${pending ? ' pending' : ''}`;
  element.innerHTML = role === 'assistant'
    ? `<div class="avatar">R</div><div class="message-body"><div class="message-meta">${agent} <span>· just now</span></div><div class="message-copy"></div></div>`
    : `<div class="message-body"><div class="message-meta">You <span>· just now</span></div><div class="message-copy"></div></div>`;
  element.querySelector('.message-copy').textContent = content;
  conversation.append(element);
  scrollToLatest();
  return element;
}

function setBusy(busy) {
  input.disabled = busy;
  form.classList.toggle('is-busy', busy);
  form.querySelector('.send-button').textContent = busy ? '…' : '↑';
}

async function readApiResponse(response) {
  const rawBody = await response.text();
  let data = {};

  if (rawBody.trim()) {
    try {
      data = JSON.parse(rawBody);
    } catch {
      throw new Error(`The server returned invalid data (HTTP ${response.status}).`);
    }
  }

  if (!response.ok) {
    throw new Error(data.error || `The request failed (HTTP ${response.status}).`);
  }
  if (!data.message) {
    throw new Error(`The server returned an empty response (HTTP ${response.status}).`);
  }

  return data;
}

async function sendMessage(content) {
  const cleanContent = content.trim();
  if (!cleanContent || input.disabled) return;
  messages.push({ role: 'user', content: cleanContent });
  addMessage('user', cleanContent);
  input.value = '';
  input.style.height = 'auto';
  setBusy(true);
  const pending = addMessage('assistant', 'Thinking…', true);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, enabledAgents: enabledAgents() }),
    });
    const data = await readApiResponse(response);
    pending.querySelector('.message-meta').firstChild.textContent = data.agent || 'General Homework Helper';
    pending.querySelector('.message-copy').textContent = data.message;
    pending.classList.remove('pending');
    messages.push({ role: 'assistant', content: data.message });
    renderTrace(data.trace);
  } catch (error) {
    pending.remove();
    addMessage('assistant', `I couldn't reach the model. ${error.message}`);
    renderTrace([{ label: 'Request failed', detail: error.message }]);
  } finally {
    setBusy(false);
    input.focus();
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  sendMessage(input.value);
});

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

input.addEventListener('input', () => {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 150)}px`;
});

document.querySelectorAll('[data-prompt]').forEach((button) => {
  button.addEventListener('click', () => {
    input.value = button.dataset.prompt;
    input.focus();
    input.dispatchEvent(new Event('input'));
  });
});

function resetChat() {
  messages.length = 0;
  conversation.innerHTML = '';
  conversation.append(welcomeTemplate());
  document.querySelectorAll('[data-prompt]').forEach((button) => button.addEventListener('click', suggestionClick));
  input.value = '';
  renderTrace();
  input.focus();
}

function welcomeTemplate() {
  const element = document.createElement('div');
  element.className = 'welcome';
  element.id = 'welcome';
  element.innerHTML = '<div class="welcome-kicker">Ready when you are</div><h2>What are we<br /><em>learning</em> today?</h2><p>Ask a question, work through an assignment, or get unstuck. Your homework helper will bring in the right subject specialist.</p><div class="suggestions"><button data-prompt="Help me turn a vague idea into a clear plan">Turn an idea into a plan <span>↗</span></button><button data-prompt="Give me three creative directions for a small project">Find creative directions <span>↗</span></button><button data-prompt="What should I focus on today?">Find my focus <span>↗</span></button></div>';
  return element;
}

function suggestionClick(event) {
  input.value = event.currentTarget.dataset.prompt;
  input.focus();
  input.dispatchEvent(new Event('input'));
}

newChat.addEventListener('click', resetChat);
clearChat.addEventListener('click', resetChat);
agentToggles.forEach((toggle) => toggle.addEventListener('change', updateAgentControls));
updateAgentControls();
input.focus();
