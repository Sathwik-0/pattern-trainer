# Pattern Trainer

Practise recognising which algorithm pattern a coding problem needs.

**Live:** https://pattern-trainerio.vercel.app

Paste a problem, guess the pattern and your confidence, then compare with the AI's analysis: why that pattern applies, the signals in the wording, approaches and similar problems.

- **Daily challenge**: one problem a day
- **Stats**: mastery per pattern, patterns you confuse, streak
- **Review queue**: problems you got wrong come back a day later

Your progress is stored in your browser. There is no account or database, so it doesn't sync between devices and is lost if you clear site data.

## Stack

Next.js 14, TypeScript, Tailwind CSS, Groq (`openai/gpt-oss-120b`).

## Run locally

```bash
npm install
npm run dev
```

Create `.env.local` with `GROQ_API_KEY=your_key`.

```bash
npm test
```
