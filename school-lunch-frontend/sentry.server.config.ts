// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever the server handles a request.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  // Your existing Sentry project DSN
  dsn: "https://221c8e3361265aecf05afb81a6dbf247@o4512635151777792.ingest.de.sentry.io/4512635165409360",

  // Capture 10% of performance traces to reduce overhead.
  tracesSampleRate: 0.1,

  // Prevent collection of user information and HTTP request bodies.
  // Important for protecting sensitive student data.
  dataCollection: {
    userInfo: false,
    httpBodies: [],
  },
});