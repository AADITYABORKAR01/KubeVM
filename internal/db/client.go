package db

import (
	"fmt"

	gorqlite "github.com/rqlite/gorqlite"
)

// DB wraps the rqlite connection.
type DB struct {
	conn *gorqlite.Connection
}

// New opens a connection to rqlite at the given address.
func New(addr string) (*DB, error) {
	conn, err := gorqlite.Open(addr)
	if err != nil {
		return nil, fmt.Errorf("opening rqlite connection to %s: %w", addr, err)
	}
	return &DB{conn: conn}, nil
}

// Query executes a read query and returns the results.
func (d *DB) Query(stmts []gorqlite.ParameterizedStatement) ([]gorqlite.QueryResult, error) {
	results, err := d.conn.QueryParameterized(stmts)
	if err != nil {
		return nil, fmt.Errorf("rqlite query: %w", err)
	}
	return results, nil
}

// Exec executes one or more write statements.
func (d *DB) Exec(stmts []gorqlite.ParameterizedStatement) error {
	_, err := d.conn.WriteParameterized(stmts)
	if err != nil {
		return fmt.Errorf("rqlite exec: %w", err)
	}
	return nil
}

// Close closes the rqlite connection.
func (d *DB) Close() {
	d.conn.Close()
}
