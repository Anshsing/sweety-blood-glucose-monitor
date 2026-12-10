require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const app = require('./app');
const { initDb } = require('./db');

const PORT = process.env.PORT || 5000;

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Sweety API running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
