/**
 * ADMIN USER CREATION
 * 
 * This project uses Supabase (PostgreSQL) for all database operations and authentication.
 * 
 * To create an admin user:
 * 
 * 1. Go to your Supabase Dashboard: https://supabase.com/dashboard
 * 2. Navigate to Authentication > Users
 * 3. Click "Add User" and create a new user with your admin email/password
 * 4. Go to Table Editor > profiles (or users table)
 * 5. Find the newly created user and set their 'role' field to 'admin'
 * 
 * Alternatively, you can use SQL in the Supabase SQL Editor:
 * 
 * UPDATE profiles 
 * SET role = 'admin' 
 * WHERE email = 'your-admin-email@example.com';
 * 
 * For more information, see: docs/SETUP.md
 */

console.log('ℹ️  Please create admin users through Supabase Dashboard');
console.log('📚 See: https://supabase.com/dashboard');

