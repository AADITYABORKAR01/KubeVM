package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
	gorqlite "github.com/rqlite/gorqlite"
	"go.uber.org/zap"

	"github.com/mayankgongal/industrial-project/internal/db"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
)

type auditEntry struct {
	ID        string `json:"id"`
	VMName    string `json:"vmName"`
	Action    string `json:"action"`
	Payload   string `json:"payload"`
	Status    string `json:"status"`
	CreatedAt string `json:"createdAt"`
}

func registerAuditRoutes(rg *gin.RouterGroup, database *db.DB, logger *zap.Logger) {
	rg.GET("", func(c *gin.Context) {
		vmName := c.Query("vm_name")
		action := c.Query("action")
		status := c.Query("status")
		limit := c.DefaultQuery("limit", "100")
		offset := c.DefaultQuery("offset", "0")

		query := "SELECT id, vm_name, action, payload, status, created_at FROM audit_log WHERE 1=1"
		args := []interface{}{}

		if vmName != "" {
			query += " AND vm_name = ?"
			args = append(args, vmName)
		}
		if action != "" {
			query += " AND action LIKE ?"
			args = append(args, "%"+action+"%")
		}
		if status != "" {
			query += " AND status = ?"
			args = append(args, status)
		}
		query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
		args = append(args, limit, offset)

		results, err := database.Query([]gorqlite.ParameterizedStatement{{
			Query:     query,
			Arguments: args,
		}})
		if err != nil || len(results) == 0 {
			apierrors.InternalError(c, err)
			return
		}
		rows := results[0]
		var entries []auditEntry
		for rows.Next() {
			var e auditEntry
			if err := rows.Scan(&e.ID, &e.VMName, &e.Action, &e.Payload, &e.Status, &e.CreatedAt); err != nil {
				continue
			}
			entries = append(entries, e)
		}
		if entries == nil {
			entries = []auditEntry{}
		}
		c.JSON(http.StatusOK, entries)
	})
}
