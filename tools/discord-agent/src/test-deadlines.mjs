import { formatDeadlines, parseDue } from './deadlines.mjs';

const first = parseDue('2026-12-15');
const second = parseDue('2026-12-18 17:30');
console.log('PARSED', first, second);

const content = formatDeadlines({
  nextId: 3,
  messageId: null,
  items: [
    {
      id: 1,
      title: 'Submit report',
      due: '2026-12-15',
      dueTs: first.ts,
      owner: 'Maria',
      link: 'https://example.com/report',
      createdBy: '1',
      createdAt: Date.now(),
    },
    {
      id: 2,
      title: 'Demo',
      due: '2026-12-18 17:30',
      dueTs: second.ts,
      owner: '',
      link: '',
      createdBy: '1',
      createdAt: Date.now(),
    },
  ],
});
console.log(content);
