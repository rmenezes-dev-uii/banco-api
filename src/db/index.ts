import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "../models/schema.js";

const sqlite = new Database(process.env.DB_FILE ?? "banco.db");
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON"); // SQLite não impõe FKs por padrão

export const db = drizzle(sqlite, { schema });
export type DB = typeof db;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
