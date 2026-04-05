package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	gorqlite "github.com/rqlite/gorqlite"
	"go.uber.org/zap"

	"github.com/mayankgongal/industrial-project/internal/db"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
)

type sshKeyResponse struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	PublicKey string `json:"publicKey"`
	CreatedAt string `json:"createdAt"`
}

type addSSHKeyRequest struct {
	Name      string `json:"name" binding:"required"`
	PublicKey string `json:"publicKey" binding:"required"`
}

func registerSSHKeyRoutes(rg *gin.RouterGroup, database *db.DB, logger *zap.Logger) {
	rg.GET("", func(c *gin.Context) {
		results, err := database.Query([]gorqlite.ParameterizedStatement{{
			Query: "SELECT id, name, public_key, created_at FROM ssh_keys ORDER BY created_at DESC",
		}})
		if err != nil {
			apierrors.InternalError(c, err)
			return
		}
		if len(results) == 0 {
			c.JSON(http.StatusOK, []sshKeyResponse{})
			return
		}
		rows := results[0]
		if rows.Err != nil {
			apierrors.InternalError(c, rows.Err)
			return
		}
		var keys []sshKeyResponse
		for rows.Next() {
			var k sshKeyResponse
			if err := rows.Scan(&k.ID, &k.Name, &k.PublicKey, &k.CreatedAt); err != nil {
				continue
			}
			keys = append(keys, k)
		}
		if keys == nil {
			keys = []sshKeyResponse{}
		}
		c.JSON(http.StatusOK, keys)
	})

	rg.POST("", func(c *gin.Context) {
		var req addSSHKeyRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			apierrors.BadRequest(c, err.Error())
			return
		}
		id := uuid.New().String()
		if err := database.Exec([]gorqlite.ParameterizedStatement{{
			Query:     "INSERT INTO ssh_keys (id, name, public_key) VALUES (?, ?, ?)",
			Arguments: []interface{}{id, req.Name, req.PublicKey},
		}}); err != nil {
			apierrors.InternalError(c, err)
			return
		}
		c.JSON(http.StatusCreated, gin.H{"id": id, "name": req.Name})
	})

	rg.DELETE("/:id", func(c *gin.Context) {
		id := c.Param("id")
		if err := database.Exec([]gorqlite.ParameterizedStatement{{
			Query:     "DELETE FROM ssh_keys WHERE id = ?",
			Arguments: []interface{}{id},
		}}); err != nil {
			apierrors.InternalError(c, err)
			return
		}
		c.Status(http.StatusNoContent)
	})
}
