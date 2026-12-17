import { app } from './app.js';
import { initDb } from './db.js';

const port = process.env.PORT || 4000;

async function start() {
  for (let i = 1; i <= 10; i++) {
    try {
      await initDb();
      break;
    } catch (e) {
      console.log(`DB not ready (attempt ${i}/10): ${e.message}`);
      if (i === 10) process.exit(1);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  app.listen(port, () => console.log(`HMS backend listening on ${port}`));
}

start();