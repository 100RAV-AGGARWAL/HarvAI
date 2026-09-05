# HarvAI Document Hub

HarvAI is a standalone React application for managing a governed document lifecycle. Demo data and workflow changes are persisted in the browser's local storage; no account, server, or external database is required.

## Development

You need Node.js and npm.

```sh
npm install
npm run dev
```

The development server is available at `http://localhost:8080`.

Use `npm run build` to create a production build and `npm run preview` to serve it locally. Use the local persona selector at `/auth` to switch roles. To reset the demo database, remove the `harvai-state` entry from your browser's local storage.

## Built with

- Vite
- TanStack Router
- TypeScript
- React
- Tailwind CSS
