const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
require('dotenv').config();

const bcrypt = require('bcryptjs');
const { randomUUID: uuidv4 } = require('crypto');
const { supabase } = require('../config/supabase');

/**
 * Seed initial admin user using environment variables ADMIN_EMAIL & ADMIN_PASSWORD.
 * Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin
 */
async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Administrator').trim();

  if (!email || !password) {
    console.error('❌ ADMIN_EMAIL dan ADMIN_PASSWORD wajib diisi pada environment atau file .env');
    process.exit(1);
  }

  if (password === 'change_this_secure_password') {
    console.error('❌ Ganti ADMIN_PASSWORD dari nilai placeholder sebelum menjalankan seed admin.');
    process.exit(1);
  }

  if (password.length < 6) {
    console.error('❌ ADMIN_PASSWORD minimal 6 karakter.');
    process.exit(1);
  }

  // Ensure role column exists before seeding
  const { error: schemaError } = await supabase.from('ppt_users').select('id, role').limit(1);
  if (schemaError) {
    console.error('❌ Kolom role pada ppt_users belum tersedia atau koneksi gagal:', schemaError.message);
    console.error('   Jalankan SQL migration di backend/supabase-migration.sql terlebih dahulu pada Supabase SQL Editor.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const { data: existingUser, error: lookupError } = await supabase
    .from('ppt_users')
    .select('id, email, name, role')
    .eq('email', email)
    .maybeSingle();

  if (lookupError) {
    console.error('❌ Gagal memeriksa akun existing:', lookupError.message);
    process.exit(1);
  }

  if (existingUser) {
    const { error: updateError } = await supabase
      .from('ppt_users')
      .update({
        password_hash: passwordHash,
        role: 'admin',
        name: existingUser.name || name,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingUser.id);

    if (updateError) {
      console.error('❌ Gagal memperbarui akun admin:', updateError.message);
      process.exit(1);
    }

    console.log(`✅ Akun admin existing diperbarui dengan role="admin" untuk ${email}.`);
    return;
  }

  const { error: insertError } = await supabase.from('ppt_users').insert({
    id: uuidv4(),
    email,
    password_hash: passwordHash,
    name,
    role: 'admin',
  });

  if (insertError) {
    console.error('❌ Gagal membuat akun admin:', insertError.message);
    process.exit(1);
  }

  console.log(`✅ Akun admin berhasil dibuat untuk ${email}.`);
  console.log('ℹ️  Segera ganti password admin melalui halaman /profile setelah login pertama.');
}

if (require.main === module) {
  seedAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Seed admin gagal:', err);
      process.exit(1);
    });
}

module.exports = { seedAdmin };
