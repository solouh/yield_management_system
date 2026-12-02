import { askOpenCode } from './opencode.mjs';

const result = await askOpenCode({
  prompt: 'What .NET version does YieldTrack target? Answer in one short sentence.',
});

console.log(JSON.stringify(result, null, 2));
if (result.error) process.exitCode = 1;
