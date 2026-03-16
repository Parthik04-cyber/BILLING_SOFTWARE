// Update or create admin user in MongoDB with bcrypt-hashed password
// Usage:
//   Set ADMIN_EMAIL and ADMIN_PASSWORD in your environment, then run:
//     NODE_ENV=production ADMIN_EMAIL="your@email"
//     ADMIN_PASSWORD="strong-password" node scripts/updateMongoAdmin.js

require('dotenv').config({ path: __dirname + '/../.env' });

const bcrypt = require('bcryptjs');
const { connectMongo, getDb } = require('../config/mongo');

async function updateAdmin() {
  const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'parthikchadotara@gmail.com';
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

  if (!ADMIN_PASSWORD) {
    console.error('❌ ADMIN_PASSWORD environment variable is required.');
    process.exit(1);
  }

  try {
    await connectMongo();
    const db = getDb();
    const users = db.collection('users');

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

    const result = await users.updateOne(
      { role: 'admin' },
      {
        $set: {
          email: ADMIN_EMAIL,
          passwordHash,
          role: 'admin',
          updatedAt: new Date(),
        },
        $setOnInsert: {
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      console.log('✅ Admin user created with email:', ADMIN_EMAIL);
    } else {
      console.log('✅ Admin user updated with email:', ADMIN_EMAIL);
    }

    process.exit(0);
  } catch (err) {
    console.error('❌ Failed to update admin user:', err.message);
    process.exit(1);
  }
}

updateAdmin();

