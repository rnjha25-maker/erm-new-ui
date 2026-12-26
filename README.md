# ERM React UI

React frontend for the ERM application, built with Vite, Tailwind CSS and Recharts.

## Getting started

Use Node.js 22.12 or newer and npm.

    npm ci
    npm run dev

Open http://localhost:4200. The development server uses port 4200 by default.

## Build and preview

    npm run build
    npm run preview

The production build is written to dist/. Preview serves the built files locally on port 4200.

## Application modes

The default mode uses the bundled seed data in src/db/seed.json. UI changes can be retained in browser storage. The development server also supports saving seed records during local development.

To configure a backend for a build, create a local .env.local file:

    VITE_API_BASE_URL=http://localhost:8080
    VITE_USE_API=true

Restart the development server or rebuild after changing these values. Live API support is enabled per build and depends on the corresponding UI features and backend endpoints being connected. With VITE_USE_API unset or false, the UI uses local data by default.

## Project layout

- src/views/ - application screens and workflows
- src/components/ - reusable UI components
- src/api/ - API client, service modules and configuration
- src/db/ - local data store and seed data
- src/lib/ - shared application utilities
- public/ - static assets
- scripts/ - development and verification utilities

## Commands

- npm run dev - start the development server
- npm run build - create a production bundle
- npm run preview - preview the production bundle
- npm run verify - run the project verification script
- npm run verify:browser - run browser verification

Some verification scripts require a running application or additional local tooling. Review their requirements before running them.

## Related project

The ERM backend is maintained separately in https://github.com/rnjha25-maker/erm-backend.
