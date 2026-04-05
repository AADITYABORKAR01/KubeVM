package admin

import (
	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/db"
	"github.com/mayankgongal/industrial-project/internal/k8s"
	"go.uber.org/zap"
)

// Handler holds dependencies for all admin endpoints.
type Handler struct {
	clients *k8s.Clients
	db      *db.DB
	logger  *zap.Logger
}

// NewHandler creates a new admin Handler.
func NewHandler(clients *k8s.Clients, db *db.DB, logger *zap.Logger) *Handler {
	return &Handler{clients: clients, db: db, logger: logger}
}

// RegisterRoutes registers all admin routes on the given RouterGroup.
func (h *Handler) RegisterRoutes(rg *gin.RouterGroup) {
	// Monitoring
	rg.GET("/health", h.HealthCheck)
	rg.GET("/monitoring/components", h.GetComponentStatus)
	rg.GET("/monitoring/probes", h.GetProbeStatus)

	// Feature Gates
	rg.GET("/featuregates", h.ListFeatureGates)
	rg.PUT("/featuregates/:gate", h.SetFeatureGate)

	// Migration Policies
	rg.GET("/migration-policies", h.ListMigrationPolicies)
	rg.POST("/migration-policies", h.CreateMigrationPolicy)
	rg.DELETE("/migration-policies/:name", h.DeleteMigrationPolicy)

	// Nodes
	rg.GET("/nodes", h.ListNodes)
	rg.PUT("/nodes/:name/maintenance", h.SetNodeMaintenance)
	rg.DELETE("/nodes/:name/maintenance", h.ClearNodeMaintenance)
	rg.GET("/nodes/:name/vms", h.ListVMsOnNode)

	// KSM
	rg.GET("/ksm", h.GetKSMConfig)
	rg.PUT("/ksm", h.UpdateKSMConfig)
}
