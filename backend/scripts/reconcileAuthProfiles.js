require('dotenv').config({ path: __dirname + '/../.env' });

const { supabase, executeQuery } = require('../config/supabase');

const APPLY = process.argv.includes('--apply');
const DELETE_ORPHANS = process.argv.includes('--delete-orphans');

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const listAllAuthUsers = async () => {
  const users = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`Failed to list auth users (page ${page}): ${error.message}`);
    }

    const batch = data?.users || [];
    users.push(...batch);

    if (batch.length < perPage) {
      break;
    }

    page += 1;
  }

  return users;
};

const chunkArray = (arr, size) => {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
};

const main = async () => {
  console.log('=== Auth/Profile Reconciliation ===');
  console.log('Mode:', APPLY ? 'APPLY' : 'DRY RUN');
  console.log('Delete orphans:', DELETE_ORPHANS ? 'YES' : 'NO');

  const usersHasRole = await canSelectColumn('users', 'role');

  const authUsers = await listAllAuthUsers();
  const profiles = await executeQuery(() =>
    supabase
      .from('users')
      .select(usersHasRole ? 'id,role' : 'id')
  );

  const authById = new Map(authUsers.map((u) => [u.id, u]));
  const profileById = new Map(profiles.map((p) => [p.id, p]));

  const authWithoutProfile = authUsers.filter((u) => !profileById.has(u.id));
  const profileWithoutAuth = profiles.filter((p) => !authById.has(p.id));

  console.log('auth_users_count:', authUsers.length);
  console.log('profile_users_count:', profiles.length);
  console.log('auth_without_profile_count:', authWithoutProfile.length);
  console.log('profile_without_auth_count:', profileWithoutAuth.length);

  if (authWithoutProfile.length) {
    console.log('auth_without_profile_examples:', authWithoutProfile.slice(0, 5).map((u) => u.id).join(','));
  }

  if (profileWithoutAuth.length) {
    console.log('profile_without_auth_examples:', profileWithoutAuth.slice(0, 5).map((p) => p.id).join(','));
  }

  if (!APPLY) {
    console.log('\nDry run complete. Re-run with --apply to create missing profiles.');
    if (profileWithoutAuth.length) {
      console.log('Use --delete-orphans with --apply to remove profile records that have no auth user.');
    }
    return;
  }

  let createdProfiles = 0;

  if (authWithoutProfile.length) {
    const payload = authWithoutProfile.map((u) => {
      const row = { id: u.id };
      if (usersHasRole) {
        row.role = u.user_metadata?.role || 'store';
      }
      return row;
    });

    for (const batch of chunkArray(payload, 200)) {
      await executeQuery(() =>
        supabase
          .from('users')
          .upsert(batch, { onConflict: 'id' })
      );
      createdProfiles += batch.length;
    }
  }

  let deletedOrphans = 0;
  if (DELETE_ORPHANS && profileWithoutAuth.length) {
    for (const batch of chunkArray(profileWithoutAuth, 200)) {
      const ids = batch.map((p) => p.id);
      await executeQuery(() =>
        supabase
          .from('users')
          .delete()
          .in('id', ids)
      );
      deletedOrphans += ids.length;
    }
  }

  console.log('\nApply complete:');
  console.log('profiles_created:', createdProfiles);
  console.log('orphans_deleted:', deletedOrphans);
};

main().catch((error) => {
  console.error('Reconciliation failed:', error.message);
  process.exit(1);
});
