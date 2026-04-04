package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/mayankgongal/industrial-project/internal/db"
	gorqlite "github.com/rqlite/gorqlite"
)

// Audit returns a Gin middleware that writes audit log entries for mutating requests.
func Audit(database *db.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()

		method := c.Request.Method
		if method != http.MethodPost && method != http.MethodPut &&
			method != http.MethodPatch && method != http.MethodDelete {
			return
		}

		vmName := c.Param("name")
		action := method + " " + c.FullPath()
		status := "success"
		if c.Writer.Status() >= 400 {
			status = "error"
		}

		_ = database.Exec([]gorqlite.ParameterizedStatement{
			{
				Query:     "INSERT INTO audit_log (id, vm_name, action, status) VALUES (?, ?, ?, ?)",
				Arguments: []interface{}{uuid.New().String(), vmName, action, status},
			},
		})
	}
}
