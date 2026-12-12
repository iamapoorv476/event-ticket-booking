import { createApp } from "./app";

const DEFAULT_PORT = 4000;
const port = Number(process.env.PORT ?? DEFAULT_PORT);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PORT value: ${process.env.PORT}`);
}

createApp().listen(port, () => {
  console.log(`Event Ticket Booking API listening on http://localhost:${port}`);
});