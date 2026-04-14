/**
 * User Service for Supabase Auth
 * Uses Supabase Auth (auth.users) for authentication
 * Uses public.users for profile data only
 */

const { supabase, executeQuery } = require('../config/supabase');
const { AppError, AuthError } = require('../utils/errors');

let usersSchemaCache = null;

const AUTH_LIST_PAGE_SIZE = 200;

const canSelectColumn = async (table, column) => {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
};

const getUsersSchema = async () => {
  if (usersSchemaCache) {
    return usersSchemaCache;
  }

  usersSchemaCache = {
    id: await canSelectColumn('users', 'id'),
    email: await canSelectColumn('users', 'email'),
    role: await canSelectColumn('users', 'role'),
    username: await canSelectColumn('users', 'username'),
    full_name: await canSelectColumn('users', 'full_name'),
    password_hash: await canSelectColumn('users', 'password_hash'),
    is_active: await canSelectColumn('users', 'is_active'),
    email_verified: await canSelectColumn('users', 'email_verified')
  };

  return usersSchemaCache;
};

const buildProfilePayload = async (userId, role, additionalData = {}) => {
  const schema = await getUsersSchema();

  if (!schema.id) {
    throw new AppError('users.id column is required but not available', 500);
  }

  const payload = { id: userId };

  if (schema.email && additionalData.email !== undefined) {
    payload.email = String(additionalData.email || '').trim().toLowerCase();
  }

  if (schema.role && role !== undefined) {
    payload.role = role;
  }

  if (schema.username && additionalData.username !== undefined) {
    payload.username = additionalData.username;
  }

  if (schema.full_name && additionalData.full_name !== undefined) {
    payload.full_name = additionalData.full_name;
  }

  return payload;
};

const findAuthUserByEmail = async (email) => {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (!normalizedEmail) {
    return null;
  }

  let page = 1;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: AUTH_LIST_PAGE_SIZE
    });

    if (error) {
      throw new AppError(error.message, error.status || 500, 'SUPABASE_AUTH_ERROR', error);
    }

    const users = Array.isArray(data?.users) ? data.users : [];
    const match = users.find((user) => String(user?.email || '').toLowerCase() === normalizedEmail);
    if (match) {
      return match;
    }

    if (users.length < AUTH_LIST_PAGE_SIZE) {
      break;
    }

    page += 1;
  }

  return null;
};

/**
 * Create new user using Supabase Auth + profile in public.users
 * @param {string} email - User email
 * @param {string} password - User password
 * @param {string} role - User role (default: 'store')
 * @param {Object} additionalData - Additional profile data (e.g., username, full_name)
 * @returns {Promise<Object>} Created user object
 */
async function createUser(email, password, role = 'store', additionalData = {}) {
  try {
    // Validate email
    if (!email || !email.includes('@')) {
      throw new AppError('Invalid email address', 400);
    }

    // Validate password
    if (!password || password.length < 8) {
      throw new AppError('Password must be at least 8 characters', 400);
    }

    const normalizedEmail = email.toLowerCase();

    const existingAuthUser = await findAuthUserByEmail(normalizedEmail);
    const existingProfile = await findUserByEmail(normalizedEmail);

    if (existingAuthUser) {
      throw new AppError('User with this email already exists', 409);
    }

    if (existingProfile) {
      throw new AppError(
        'Account profile exists without authentication record. Please contact support to re-sync this account.',
        409,
        'PROFILE_AUTH_OUT_OF_SYNC'
      );
    }

    // 1. Create user in Supabase Auth (auth.users)
    // Use signUp flow for store registration so Auth remains the source of truth.
    let { data: authData, error: authError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          role,
          ...additionalData
        }
      }
    });

    if (authError) {
      // Handle specific auth errors
      const authMessage = String(authError?.message || '');
      const normalizedAuthMessage = authMessage.toLowerCase();
      const authCode = String(authError?.code || '').toLowerCase();

      const confirmationDeliveryFailure =
        normalizedAuthMessage.includes('error sending confirmation email')
        || authCode === 'unexpected_failure';

      if (confirmationDeliveryFailure) {
        // signUp can fail when SMTP/email template settings are broken.
        // Keep auth as source-of-truth by ensuring the auth user exists.
        const possiblyCreatedUser = await findAuthUserByEmail(normalizedEmail);
        if (possiblyCreatedUser?.id) {
          authData = { user: possiblyCreatedUser };
          authError = null;
        } else {
          const { data: fallbackAuthData, error: fallbackAuthError } = await supabase.auth.admin.createUser({
            email: normalizedEmail,
            password,
            email_confirm: true,
            user_metadata: {
              role,
              ...additionalData
            }
          });

          if (fallbackAuthError) {
            throw new AppError(fallbackAuthError.message, fallbackAuthError.status || 500, 'SUPABASE_AUTH_ERROR', fallbackAuthError);
          }

          if (!fallbackAuthData?.user?.id) {
            throw new AppError('Failed to create user in Supabase Auth after signUp fallback', 500, 'SUPABASE_AUTH_FALLBACK_FAILED');
          }

          authData = { user: fallbackAuthData.user };
          authError = null;
        }
      }
    }

    if (authError) {
      const authMessage = String(authError?.message || '');
      const normalizedAuthMessage = authMessage.toLowerCase();
      const authCode = String(authError?.code || '').toLowerCase();

      const isDuplicateEmail =
        /already\s+registered|user\s+already\s+registered|already\s+been\s+registered|email\s+address\s+already/i.test(normalizedAuthMessage)
        || authCode === 'email_exists';

      if (isDuplicateEmail) {
        throw new AppError('User with this email already exists', 409);
      }

      if (Number(authError?.status) === 422) {
        throw new AppError(authMessage || 'Invalid registration data', 400, 'VALIDATION_ERROR', authError);
      }

      throw new AppError(authError.message, authError.status || 500, 'SUPABASE_AUTH_ERROR', authError);
    }

    if (!authData?.user?.id) {
      throw new AppError('Failed to create user', 500);
    }

    const authUserId = authData.user.id;

    // 2. Create profile in public.users using the same ID.
    // Registration must not proceed unless this row exists, because stores.owner_id
    // may reference public.users(id) via foreign key.
    const profileData = await buildProfilePayload(authUserId, role, {
      ...additionalData,
      email: normalizedEmail
    });

    if (String(profileData.id) !== String(authUserId)) {
      throw new AppError('Profile ID mismatch. Expected profile id to match auth user id.', 500);
    }

    try {
      await executeQuery(() =>
        supabase
          .from('users')
          .upsert(profileData, { onConflict: 'id' })
          .select()
          .single()
      );
    } catch (profileError) {
      const message = String(profileError?.message || '').toLowerCase();
      const pgCode = String(profileError?.details?.code || profileError?.code || '').toLowerCase();

      // Compensating rollback: if profile creation fails, remove auth user to avoid drift.
      try {
        const { error: rollbackError } = await supabase.auth.admin.deleteUser(authUserId);
        if (rollbackError) {
          console.error('Failed to rollback auth user after profile failure:', rollbackError.message);
        }
      } catch (rollbackError) {
        console.error('Unexpected rollback failure while deleting auth user:', rollbackError.message);
      }

      if (message.includes('duplicate key') || message.includes('users_email') || message.includes('users_email_key')) {
        throw new AppError(
          'Registration conflict: email exists in profile table but not in auth. Please run profile/auth reconciliation.',
          409,
          'PROFILE_AUTH_OUT_OF_SYNC'
        );
      }

      if (message.includes('row-level security') || message.includes('violates row-level security') || pgCode === '42501') {
        throw new AppError('Registration blocked by database security policy. Please contact support or verify users INSERT RLS policy.', 500, 'RLS_INSERT_BLOCKED');
      }

      if (message.includes('foreign key') || pgCode === '23503') {
        throw new AppError('Registration failed due to profile linkage error. Please try again.', 500, 'PROFILE_LINK_ERROR');
      }

      throw profileError;
    }

    return {
      id: authUserId,
      email: authData.user.email,
      role: role,
      ...additionalData
    };
  } catch (error) {
    console.error('Error creating user:', error);
    throw error;
  }
}

/**
 * Find user by email in public.users profile table (best-effort helper)
 */
async function findUserByEmail(email) {
  try {
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail) {
      return null;
    }

    const schema = await getUsersSchema();

    if (!schema.email) {
      // Legacy email lookup is unavailable if the users table has no email column.
      return null;
    }

    const selectFields = ['id'];
    if (schema.email) selectFields.push('email');
    if (schema.role) selectFields.push('role');
    if (schema.username) selectFields.push('username');
    if (schema.full_name) selectFields.push('full_name');
    if (schema.password_hash) selectFields.push('password_hash');
    if (schema.is_active) selectFields.push('is_active');
    if (schema.email_verified) selectFields.push('email_verified');

    return await executeQuery(() =>
      supabase
        .from('users')
        .select(selectFields.join(', '))
        .eq('email', normalizedEmail)
        .maybeSingle()
    );
  } catch (error) {
    console.error('Error finding user profile by email:', error);
    return null;
  }
}

/**
 * Find user profile by ID from public.users
 * @param {string} userId - User UUID
 * @returns {Promise<Object|null>} User profile or null
 */
async function findUserById(userId) {
  try {
    const profile = await executeQuery(() =>
      supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .maybeSingle()
    );

    return profile;
  } catch (error) {
    console.error('Error finding user profile by ID:', error);
    return null;
  }
}

/**
 * Verify user password (deprecated - Supabase Auth handles this)
 */
async function verifyPassword(plainPassword, hashedPassword) {
  console.warn('verifyPassword is deprecated - use authenticateUser with Supabase Auth');
  return false;
}

/**
 * Authenticate user using Supabase Auth
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {Promise<Object>} User object with profile data
 */
async function authenticateUser(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  // Authenticate with Supabase Auth
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password
  });

  if (error || !data?.user) {
    console.error('Supabase authentication failed:', error?.message || 'Unknown auth error');
    throw new AuthError('Invalid credentials');
  }

  // Get profile data from public.users if it exists
  let profile = await findUserById(data.user.id);

  // If profile doesn't exist, create it automatically
  if (!profile) {
    console.log('Profile not found for user, creating automatically...');
    const role = data.user.user_metadata?.role || 'store';
    const username = data.user.user_metadata?.username || null;

    try {
      // Only insert fields that we know exist (id, role, username)
      const profileData = await buildProfilePayload(data.user.id, role, {
        username,
        email: normalizedEmail
      });

      if (String(profileData.id) !== String(data.user.id)) {
        throw new AppError('Profile ID mismatch. Expected profile id to match auth user id.', 500);
      }

      profile = await executeQuery(() =>
        supabase
          .from('users')
          .insert(profileData)
          .select()
          .single()
      );
      console.log('Profile created successfully for user:', data.user.id);
    } catch (profileError) {
      console.warn('Could not create profile automatically:', profileError.message);
      // Continue without profile - use metadata from auth
    }
  }

  return {
    id: data.user.id,
    email: data.user.email,
    role: profile?.role || data.user.user_metadata?.role || 'store',
    username: profile?.username || data.user.user_metadata?.username || null
  };
}

/**
 * Update user password using Supabase Auth
 */
async function updatePassword(userId, newPassword) {
  try {
    if (!newPassword || newPassword.length < 8) {
      throw new AppError('Password must be at least 8 characters', 400);
    }

    // Use Supabase Auth to update password
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword
    });

    if (error) {
      throw new AppError('Failed to update password: ' + error.message, 500);
    }

    return true;
  } catch (error) {
    console.error('Error updating password:', error);
    throw error;
  }
}

/**
 * Update user profile in public.users
 */
async function updateUser(userId, updates) {
  try {
    // Allowed profile fields
    const allowedFields = ['role', 'username', 'full_name'];
    const sanitizedUpdates = {};

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        sanitizedUpdates[field] = updates[field];
      }
    }

    if (Object.keys(sanitizedUpdates).length === 0) {
      throw new AppError('No valid fields to update', 400);
    }

    const profile = await executeQuery(() =>
      supabase
        .from('users')
        .update(sanitizedUpdates)
        .eq('id', userId)
        .select()
        .single()
    );

    return profile;
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
}

/**
 * Delete user from Supabase Auth and profile
 */
async function deleteUser(userId) {
  try {
    // Delete from Supabase Auth
    const { error: authError } = await supabase.auth.admin.deleteUser(userId);
    if (authError) {
      console.warn('Error deleting from auth:', authError.message);
    }

    // Delete profile from public.users (may cascade delete automatically)
    try {
      await executeQuery(() =>
        supabase
          .from('users')
          .delete()
          .eq('id', userId)
      );
    } catch (profileError) {
      console.warn('Error deleting profile:', profileError.message);
    }

    return true;
  } catch (error) {
    console.error('Error deleting user:', error);
    throw error;
  }
}

/**
 * Get all user profiles (admin only)
 * Note: This gets profiles from public.users, not auth data
 */
async function getAllUsers() {
  try {
    const profiles = await executeQuery(() =>
      supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false })
    );

    return profiles || [];
  } catch (error) {
    console.error('Error getting all users:', error);
    throw error;
  }
}

module.exports = {
  createUser,
  findUserByEmail,
  authenticateUser,
  findUserById,
  verifyPassword,
  updatePassword,
  updateUser,
  deleteUser,
  getAllUsers
};
