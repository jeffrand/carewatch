import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type DbInstance = DatabaseSync;

export function createDatabase(dbPath?: string): DbInstance {
  const targetPath = dbPath ?? process.env.CAREWATCH_DB_PATH ?? path.resolve(process.cwd(), 'data', 'carewatch.db');

  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (targetPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
  }
  return db;
}
