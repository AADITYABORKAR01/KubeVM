package db

import (
	"fmt"

	gorqlite "github.com/rqlite/gorqlite"
)

// Migrate creates all required tables if they do not exist.
func (d *DB) Migrate() error {
	stmts := []gorqlite.ParameterizedStatement{
		{
			Query: `CREATE TABLE IF NOT EXISTS ssh_keys (
				id         TEXT PRIMARY KEY,
				name       TEXT NOT NULL,
				public_key TEXT NOT NULL,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP
			)`,
		},
		{
			Query: `CREATE TABLE IF NOT EXISTS audit_log (
				id         TEXT PRIMARY KEY,
				vm_name    TEXT,
				action     TEXT NOT NULL,
				payload    TEXT,
				status     TEXT NOT NULL,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP
			)`,
		},
		{
			Query: `CREATE TABLE IF NOT EXISTS vm_tags (
				vm_name TEXT NOT NULL,
				key     TEXT NOT NULL,
				value   TEXT NOT NULL,
				PRIMARY KEY (vm_name, key)
			)`,
		},
	}

	if err := d.Exec(stmts); err != nil {
		return fmt.Errorf("running migrations: %w", err)
	}
	return nil
}
