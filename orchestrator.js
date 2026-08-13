import { complete } from './llm.js';
import * as math from './agents/math.js';
import * as science from './agents/science.js';
import * as english from './agents/english.js';
import * as socialStudies from './agents/social-studies.js';
import * as computerScience from './agents/computer-science.js';

const agents = { math, science, english, 'social-studies': socialStudies, 'computer-science': computerScience };
const generalPrompt = `You are the General Homework Helper for the broad K-12 BC curriculum. Help the student clarify their question, identify the likely subject, and take a useful first step. Be concise, encouraging, age-appropriate, and transparent about uncertainty. If the question clearly belongs to a subject, still answer it directly.`;

function latestUserMessage(messages) {
  return [...messages].reverse().find((message) => message.role === 'user')?.content || '';
}

function parseRoute(result) {
  const normalized = result.trim().toLowerCase().replace(/```json|```/g, '').trim();
  try {
    const parsed = JSON.parse(normalized);
    return parsed.agent;
  } catch {
    return normalized.match(/math|science|english|social-studies|computer-science/)?.[0];
  }
}

async function chooseAgent(messages, enabledAgentIds) {
  const specialistList = Object.values(agents)
    .map(({ id, name }) => `${id}: ${name}${enabledAgentIds.includes(id) ? ' (on)' : ' (off)'}`)
    .join('\n');
  const prompt = `Identify the single best subject for the student's latest message. Return JSON only in this exact format: {"agent":"id"}. Use "general" if no specialist fits. Include an agent even when it is marked off; the application will handle its availability.\n\nSpecialists:\n${specialistList}\n\nLatest student message:\n${latestUserMessage(messages)}`;
  const result = await complete([
    { role: 'system', content: 'You are a precise homework question router. Do not answer the question.' },
    { role: 'user', content: prompt },
  ]);
  return parseRoute(result);
}

export async function answer(messages, enabledAgentIds = Object.keys(agents)) {
  const enabled = enabledAgentIds.filter((id) => agents[id]);
  const trace = [
    { label: 'Prompt received', detail: latestUserMessage(messages) },
    { label: 'Routing prompt sent', detail: enabled.length ? `${enabled.length} specialist${enabled.length === 1 ? '' : 's'} available` : 'No specialists enabled' },
  ];
  let selectedId = 'general';
  try {
    const route = await chooseAgent(messages, enabled);
    if (route && agents[route]) selectedId = route;
  } catch {
    selectedId = 'general';
  }

  const selectedAgent = agents[selectedId];
  const isDisabled = selectedAgent && !enabled.includes(selectedId);
  if (isDisabled) {
    trace.push({ label: 'Agent unavailable', detail: `${selectedAgent.name} is off` });
    return {
      message: `${selectedAgent.name} is off. Turn it back on to use it.`,
      agent: 'Orchestrator',
      agentId: 'disabled',
      trace,
    };
  }

  trace.push({ label: 'Agent triggered', detail: selectedAgent?.name || 'General Homework Helper' });
  const message = selectedAgent
    ? await selectedAgent.run(messages)
    : await complete([{ role: 'system', content: generalPrompt }, ...messages]);
  trace.push({ label: 'Response completed', detail: selectedAgent?.id || 'general' });

  return {
    message,
    agent: selectedAgent?.name || 'General Homework Helper',
    agentId: selectedId,
    trace,
  };
}
