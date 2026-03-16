require('dotenv').config({ path: __dirname + '/../.env' });

const bcrypt = require('bcryptjs');
const { connectMongo, getDb } = require('../config/mongo');

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  const password = process.argv[3];

  if (!email) {
    console.error('Usage: node scripts/checkLogin.js <email> [password]');
    process.exit(1);
  }

  await connectMongo();
  const db = getDb();
  const users = db.collection('users');

  const user = await users.findOne(
    { email },
    { projection: { _id: 1, email: 1, role: 1, passwordHash: 1, username: 1 } }
  );

  console.log('db:', db.databaseName);
  console.log('user_found:', Boolean(user));

  if (!user) {
    process.exit(0);
  }

  const hasHash = typeof user.passwordHash === 'string' && user.passwordHash.length > 0;
  const looksBcrypt = hasHash && /^\$2[aby]\$\d{2}\$/.test(user.passwordHash);
  console.log('role:', user.role || null);
  console.log('has_passwordHash:', hasHash);
  console.log('passwordHash_looks_bcrypt:', looksBcrypt);

  if (password !== undefined) {
    if (!hasHash) {
      console.log('password_matches:', false);
      process.exit(0);
    }
    const match = await bcrypt.compare(String(password), user.passwordHash);
    console.log('password_matches:', match);
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});

