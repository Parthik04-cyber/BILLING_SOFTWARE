/**
 * MongoDB to Supabase Migration Script
 * Migrates user data from MongoDB to Supabase PostgreSQL
 */

require('dotenv').config();
const { MongoClient } = require('mongodb');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function migrateUsers() {
  let mongoClient;

  try {
    console.log('🚀 Starting MongoDB to Supabase migration...\n');

    // Connect to MongoDB
    console.log('📦 Connecting to MongoDB...');
    mongoClient = new MongoClient(process.env.MONGODB_URI);
    await mongoClient.connect();
    console.log('✅ Connected to MongoDB\n');

    const db = mongoClient.db();
    const usersCollection = db.collection('users');

    // Fetch all users from MongoDB
    const mongoUsers = await usersCollection.find({}).toArray();
    console.log(`📊 Found ${mongoUsers.length} users in MongoDB\n`);

    if (mongoUsers.length === 0) {
      console.log('⚠️  No users to migrate');
      return;
    }

    // Migrate each user
    let successCount = 0;
    let errorCount = 0;

    for (const user of mongoUsers) {
      try {
        console.log(`Migrating: ${user.email}`);

        // Insert user into Supabase
        const { data, error } = await supabase
          .from('users')
          .insert({
            email: user.email,
            password_hash: user.password, // MongoDB stores bcrypt hash in 'password' field
            role: user.role || 'store',
            is_active: true,
            email_verified: true
          })
          .select()
          .single();

        if (error) {
          if (error.code === '23505') {
            // Unique constraint violation - user already exists
            console.log(`  ⚠️  Already exists: ${user.email}`);
            
            // Update existing user
            const { error: updateError } = await supabase
              .from('users')
              .update({
                password_hash: user.password,
                role: user.role || 'store'
              })
              .eq('email', user.email);

            if (updateError) {
              console.error(`  ❌ Update failed: ${updateError.message}`);
              errorCount++;
            } else {
              console.log(`  ✅ Updated: ${user.email}`);
              successCount++;
            }
          } else {
            console.error(`  ❌ Error: ${error.message}`);
            errorCount++;
          }
        } else {
          console.log(`  ✅ Migrated: ${user.email} (ID: ${data.id})`);
          successCount++;

          // Update stores table to link to new user ID
          if (user.role === 'store') {
            const { error: storeError } = await supabase
              .from('stores')
              .update({ owner_id: data.id })
              .eq('owner_id', user._id.toString());

            if (storeError) {
              console.error(`  ⚠️  Store update warning: ${storeError.message}`);
            }
          }
        }
      } catch (err) {
        console.error(`  ❌ Exception: ${err.message}`);
        errorCount++;
      }
    }

    console.log('\n📊 Migration Summary:');
    console.log(`   ✅ Success: ${successCount}`);
    console.log(`   ❌ Errors: ${errorCount}`);
    console.log(`   📦 Total: ${mongoUsers.length}`);

    console.log('\n✨ Migration completed!');
    console.log('\n📝 Next Steps:');
    console.log('   1. Verify users in Supabase dashboard');
    console.log('   2. Test authentication with migrated users');
    console.log('   3. Update authController.js to use Supabase users table');
    console.log('   4. Remove MongoDB dependency after verification');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    if (mongoClient) {
      await mongoClient.close();
      console.log('\n📦 MongoDB connection closed');
    }
  }
}

// Run migration
if (require.main === module) {
  migrateUsers()
    .then(() => {
      console.log('\n✅ Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Script failed:', error);
      process.exit(1);
    });
}

module.exports = { migrateUsers };
