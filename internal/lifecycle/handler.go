package lifecycle

import (
	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/db"
	"github.com/mayankgongal/industrial-project/internal/k8s"
	"go.uber.org/zap"
)

// Handler holds dependencies for all lifecycle endpoints.
type Handler struct {
	clients *k8s.Clients
	db      *db.DB
	logger  *zap.Logger
}

// NewHandler creates a new lifecycle Handler.
func NewHandler(clients *k8s.Clients, db *db.DB, logger *zap.Logger) *Handler {
	return &Handler{clients: clients, db: db, logger: logger}
}

// RegisterRoutes registers all lifecycle routes on the given RouterGroup.
func (h *Handler) RegisterRoutes(rg *gin.RouterGroup) {
	// Power operations
	rg.POST("/vms/:name/start", h.StartVM)
	rg.POST("/vms/:name/stop", h.StopVM)
	rg.POST("/vms/:name/restart", h.RestartVM)
	rg.POST("/vms/:name/pause", h.PauseVM)
	rg.POST("/vms/:name/resume", h.ResumeVM)
	rg.POST("/vms/:name/reset", h.ResetVM)
	rg.POST("/vms/:name/console", h.GetConsoleAccess)
	rg.POST("/vms/:name/vnc", h.GetVNCAccess)
	rg.POST("/vms/:name/ssh", h.InjectSSHKey)

	// Run / rollout strategies
	rg.GET("/vms/:name/strategy", h.GetRunStrategy)
	rg.PUT("/vms/:name/strategy", h.SetRunStrategy)
	rg.GET("/vms/:name/rollout", h.GetRolloutStrategy)
	rg.PUT("/vms/:name/rollout", h.SetRolloutStrategy)

	// Startup scripts (cloud-init)
	rg.GET("/vms/:name/startup", h.GetStartupScript)
	rg.PUT("/vms/:name/startup", h.SetStartupScript)

	// Instance types
	rg.GET("/instancetypes", h.ListInstanceTypes)
	rg.POST("/instancetypes", h.CreateInstanceType)
	rg.GET("/instancetypes/:name", h.GetInstanceType)
	rg.DELETE("/instancetypes/:name", h.DeleteInstanceType)

	// Preferences
	rg.GET("/preferences", h.ListPreferences)
	rg.POST("/preferences", h.CreatePreference)
	rg.DELETE("/preferences/:name", h.DeletePreference)

	// Templates
	rg.GET("/templates", h.ListTemplates)
	rg.POST("/templates", h.CreateTemplate)
	rg.GET("/templates/:name", h.GetTemplate)
	rg.DELETE("/templates/:name", h.DeleteTemplate)
	rg.POST("/templates/:name/instantiate", h.InstantiateTemplate)

	// VM Pools
	rg.GET("/pools", h.ListPools)
	rg.POST("/pools", h.CreatePool)
	rg.GET("/pools/:name", h.GetPool)
	rg.PUT("/pools/:name", h.UpdatePool)
	rg.DELETE("/pools/:name", h.DeletePool)

	// ReplicaSets
	rg.GET("/replicasets", h.ListReplicaSets)
	rg.POST("/replicasets", h.CreateReplicaSet)
	rg.PUT("/replicasets/:name/scale", h.ScaleReplicaSet)
	rg.DELETE("/replicasets/:name", h.DeleteReplicaSet)
}
