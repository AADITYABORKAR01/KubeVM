package network

import (
	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/db"
	"github.com/mayankgongal/industrial-project/internal/k8s"
	"go.uber.org/zap"
)

// Handler holds dependencies for all network endpoints.
type Handler struct {
	clients *k8s.Clients
	db      *db.DB
	logger  *zap.Logger
}

// NewHandler creates a new network Handler.
func NewHandler(clients *k8s.Clients, db *db.DB, logger *zap.Logger) *Handler {
	return &Handler{clients: clients, db: db, logger: logger}
}

// RegisterRoutes registers all network routes on the given RouterGroup.
func (h *Handler) RegisterRoutes(rg *gin.RouterGroup) {
	// Interfaces
	rg.GET("/vms/:name/interfaces", h.ListInterfaces)
	rg.POST("/vms/:name/interfaces", h.AddInterface)
	rg.DELETE("/vms/:name/interfaces/:iface", h.RemoveInterface)
	rg.PUT("/vms/:name/interfaces/:iface", h.UpdateInterface)

	// Hotplug
	rg.POST("/vms/:name/interfaces/:iface/hotplug", h.HotplugInterface)
	rg.DELETE("/vms/:name/interfaces/:iface/hotplug", h.UnplugInterface)

	// DNS
	rg.GET("/dns", h.ListDNSRecords)
	rg.POST("/dns", h.CreateDNSRecord)
	rg.DELETE("/dns/:record", h.DeleteDNSRecord)

	// Network Policies
	rg.GET("/policies", h.ListNetworkPolicies)
	rg.POST("/policies", h.CreateNetworkPolicy)
	rg.DELETE("/policies/:name", h.DeleteNetworkPolicy)

	// Services
	rg.GET("/services", h.ListServices)
	rg.POST("/services", h.CreateService)
	rg.DELETE("/services/:name", h.DeleteService)
	rg.GET("/services/:name", h.GetService)
}
