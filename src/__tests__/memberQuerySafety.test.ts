import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

// Signed-in users have no SELECT on players.email / players.phone, so any query for all
// player columns made with a user's session fails with "permission denied". Server routes
// under src/app/api use the service role and are exempt.
const BANNED = [
  /players\s*\(\s*\*\s*\)/,
  /from\(\s*'players'\s*\)\s*\.select\(\s*'\*/,
  /from\(\s*'players'\s*\)\s*\.select\(\s*'[^']*\b(email|phone)\b/,
];

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' || entry.name === 'api' ? [] : walk(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

describe('signed-in queries never request player contact columns', () => {
  it.each(walk('src'))('%s', (file) => {
    const source = readFileSync(file, 'utf8');
    BANNED.forEach((pattern) => expect(source).not.toMatch(pattern));
  });
});
