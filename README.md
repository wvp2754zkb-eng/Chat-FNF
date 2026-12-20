# chatgbd

A branded AI chat mobile starter built with Expo / React Native / TypeScript and a small Express API.

## Included

- iOS and Android app from one React Native codebase
- Dark charcoal interface with crimson accents
- Conversation list, new chat, local chat persistence
- Message sending, loading/error states, copy and share
- Express backend that calls the OpenAI Responses API
- API-side input validation and basic rate limiting
- Unit tests for request validation

## Architecture

```text
Expo app (iOS / Android)
  ├── App.tsx
  ├── AsyncStorage (local conversation history)
  └── POST /api/chat
          |
          v
Express API (server/)
  ├── request validation
  ├── rate limiting
  └── OpenAI Responses API
          |
          v
        AI model
```

The API key exists only on the server. Never put it in `EXPO_PUBLIC_*` variables or mobile source code.

## Requirements

- Node.js 20.19+ recommended
- npm
- Expo Go on a physical phone, or an iOS Simulator / Android Emulator
- An OpenAI API key with API billing enabled

## 1. Install the mobile app dependencies

From the project root:

```bash
npm install
cp .env.example .env
```

Set `EXPO_PUBLIC_API_URL` in `.env`:
- iOS Simulator: `http://localhost:3001`
- Android Emulator: `http://10.0.2.2:3001`
- Physical phone: `http://YOUR_COMPUTER_LAN_IP:3001`

Your phone and computer must be on the same Wi-Fi network for the physical-device option.

## 2. Configure and start the backend

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` and set `OPENAI_API_KEY`. Optionally change `OPENAI_MODEL` to a model available to your API project.

Start the server:

```bash
npm run dev
```

Check it:

```bash
curl http://localhost:3001/health
```

Expected response:

```json
{"ok":true,"service":"chatgbd-api"}
```

## 3. Start the app

In a second terminal, return to the project root:

```bash
npm start
```

Scan the QR code with Expo Go, or press `i` / `a` for a simulator/emulator.

## 4. Run tests

Backend validation tests:

```bash
cd server
npm test
```

Type-check the app:

```bash
cd ..
npm run typecheck
```

## Before production

This is a runnable MVP starter, not a production-hardened ChatGPT clone. Before public release:

- Add user authentication and per-account data isolation.
- Store conversation history in a database if cross-device sync is required.
- Add persistent, distributed rate limits and per-user quotas.
- Restrict CORS to your deployed app/API origins.
- Add abuse monitoring, billing controls, request timeouts, and observability.
- Add privacy disclosures, account deletion, and data-retention controls.
- Add streaming UI, markdown/code rendering, attachments, and accessibility QA.
- Replace `com.example.chatgbd` with your own registered bundle/package identifiers.
- Review app-store requirements and branding/trademark availability.

## Notes

The mobile app currently receives a complete answer in one JSON response. The server uses the Responses API without streaming in this first MVP to keep the Expo networking layer straightforward. Streaming can be added as a follow-up using the Responses API event stream.
