import { config } from '../config.js';
import { hashPassword } from '../auth/password.js';
import { BENGALURU_VOLT, MUMBAI_TIDE } from '../cricket/squads.js';
import { pool } from './pool.js';

export async function seedDatabase(): Promise<void> {
  // Ensure default always-live `demo` match exists
  await pool.query(
    `INSERT INTO matches (id, title, venue, team_a, team_b, status, current_innings, total_overs, last_seq, cycle, simulator_running)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, 'live', 1, 20, 0, 1, $6)
     ON CONFLICT (id) DO NOTHING`,
    [
      'demo',
      'Mumbai Tide vs Bengaluru Volt',
      'Wankhede Floodlit Arena, Mumbai',
      JSON.stringify(MUMBAI_TIDE),
      JSON.stringify(BENGALURU_VOLT),
      config.simulatorEnabled,
    ],
  );

  // Ensure seeded admin account exists (idempotent)
  const existingAdmin = await pool.query('SELECT id FROM users WHERE email = $1', [
    config.adminEmail,
  ]);
  if (existingAdmin.rowCount === 0) {
    const hash = await hashPassword(config.adminPassword);
    await pool.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO NOTHING`,
      [config.adminEmail, hash, config.adminName],
    );
    console.log(`[seed] Created admin account: ${config.adminEmail}`);
  }
}
