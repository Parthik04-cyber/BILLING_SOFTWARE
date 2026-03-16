/**
 * User Service for Supabase Auth
 * Uses Supabase Auth (auth.users) for authentication
 * Uses public.users for profile data only
 */

const { supabase, executeQuery } = require('../config/supabase');
const { AppError, AuthError } = require('../utils/errors');

let usersSchemaCache = null;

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
    role: await canSelectColumn('users', 'role'),
    username: await canSelectColumn('users', 'username'),
    full_name: await canSelectColumn('users', 'full_name')
  };

  return usersSchemaCache;
};

const buildProfilePayload = async (userId, role, additionalData = {}) => {
  const schema = await getUsersSchema();

  if (!schema.id) {
    throw new AppError('users.id column is required but not available', 500);
  }

  const payload = { id: userId };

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

    // 1. Create user in Supabase Auth (auth.users)
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          role,
          ...additionalData
        },
        emailRedirectTo: process.env.PUBLIC_API_BASE_URL || 'http://localhost:5000'
      }
    });

    if (authError) {
      // Handle specific auth errors
      if (/already\s+registered|user\s+already\s+registered/i.test(authError.message)) {
        throw new AppError('User with this email already exists', 409);
      }
      throw new AppError(authError.message, authError.status || 500, 'SUPABASE_AUTH_ERROR', authError);
    }

    if (!authData?.user) {
      throw new AppError('Failed to create user', 500);
    }

    // 2. Create profile in public.users using the same ID.
    // Registration must not proceed unless this row exists, because stores.owner_id
    // may reference public.users(id) via foreign key.
    const profileData = await buildProfilePayload(authData.user.id, role, additionalData);

    await executeQuery(() =>
      supabase
        .from('users')
        .upsert(profileData, { onConflict: 'id' })
        .select()
        .single()
    );

    return {
      id: authData.user.id,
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
 * Find user by email (Supabase Auth handles this internally)
 * This function is deprecated - use authenticateUser instead
 */
async function findUserByEmail(email) {
  console.warn('findUserByEmail is deprecated - use authenticateUser or Supabase Auth methods');
  return null;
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
  const normalizedEmail = String(email || '').toLowerCase();

  // Authenticate with Supabase Auth
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password
  });

  if (error || !data?.user) {
    console.error('Authentication failed:', error?.message);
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
        username
      });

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
