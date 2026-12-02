import { askOpenCode } from './opencode.mjs';

const first = await askOpenCode({ prompt: 'Remember this for later: my favorite UI framework is WPF.' });
console.log('FIRST', first.sessionId, first.text);

const second = await askOpenCode({
  prompt: 'What is my favorite UI framework? Answer with one word.',
  sessionId: first.sessionId,
});
console.log('SECOND', second.sessionId, second.text);
if (!second.text || !/WPF/i.test(second.text)) process.exitCode = 1;
