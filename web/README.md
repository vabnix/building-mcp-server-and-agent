# web

Next.js front end for the profile API. One page: a searchable, paginated list on the left, details and an edit form on the right, and an "Ask AI" button that opens a chat with the agent.

```bash
npm install
npm run dev     # http://localhost:3000
```

It expects the API on port 4000 and the agent on port 4100. Change them in `.env.local` if needed:

```
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_AGENT_URL=http://localhost:4100
```

The main files:

- `src/components/ProfileManager.tsx`: list, details, create/edit/delete
- `src/components/ProfileForm.tsx`: the profile form
- `src/components/ChatPanel.tsx`: the assistant chat
- `src/lib/api.ts`, `src/lib/agent.ts`: small clients for the API and the agent
