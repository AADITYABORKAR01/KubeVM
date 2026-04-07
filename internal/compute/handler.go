package compute

import (
	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/db"
	"github.com/mayankgongal/industrial-project/internal/k8s"
	"go.uber.org/zap"
)

// Handler holds dependencies for all compute endpoints.
type Handler struct {
	clients *k8s.Clients
	db      *db.DB
	logger  *zap.Logger
}

// NewHandler creates a new compute Handler.
func NewHandler(clients *k8s.Clients, db *db.DB, logger *zap.Logger) *Handler {
	return &Handler{clients: clients, db: db, logger: logger}
}

// RegisterRoutes registers all compute routes on the given RouterGroup.
func (h *Handler) RegisterRoutes(rg *gin.RouterGroup) {
	rg.GET("/namespaces", h.ListNamespaces)

	// VMs
	rg.GET("/vms", h.ListVMs)
	rg.POST("/vms", h.CreateVM)
	rg.GET("/vms/:name", h.GetVM)
	rg.PUT("/vms/:name", h.UpdateVM)
	rg.DELETE("/vms/:name", h.DeleteVM)

	// CPU
	rg.GET("/vms/:name/cpu", h.GetCPUConfig)
	rg.PUT("/vms/:name/cpu/hotplug", h.HotplugCPU)
	rg.PUT("/vms/:name/cpu/dedicated", h.SetDedicatedCPU)
	rg.PUT("/vms/:name/cpu/overcommit", h.SetCPUOvercommit)

	// Memory
	rg.GET("/vms/:name/memory", h.GetMemoryConfig)
	rg.PUT("/vms/:name/memory/hotplug", h.HotplugMemory)
	rg.PUT("/vms/:name/memory/hugepages", h.SetHugepages)
	rg.POST("/vms/:name/memory/dump", h.TriggerMemoryDump)

	// NUMA
	rg.GET("/vms/:name/numa", h.GetNUMA)
	rg.PUT("/vms/:name/numa", h.SetNUMA)

	// Migration
	rg.GET("/vms/:name/migration", h.GetMigrationStatus)
	rg.POST("/vms/:name/migration", h.StartMigration)
	rg.DELETE("/vms/:name/migration", h.CancelMigration)
	rg.PUT("/vms/:name/migration/policy", h.SetMigrationPolicy)

	// Devices
	rg.GET("/vms/:name/devices", h.ListDevices)
	rg.POST("/vms/:name/devices", h.AssignDevice)
	rg.DELETE("/vms/:name/devices/:device", h.RemoveDevice)

	// Hardware
	rg.GET("/vms/:name/hardware", h.GetHardwareConfig)
	rg.PUT("/vms/:name/hardware/tpm", h.ConfigureTPM)
	rg.PUT("/vms/:name/hardware/uefi", h.ConfigureUEFI)
	rg.PUT("/vms/:name/hardware/vsock", h.ConfigureVSOCK)
	rg.PUT("/vms/:name/hardware/firmware", h.SetFirmware)

	// Resources & Node
	rg.GET("/vms/:name/resources", h.GetResources)
	rg.PUT("/vms/:name/resources", h.SetResources)
	rg.GET("/vms/:name/node", h.GetNodeAssignment)
	rg.PUT("/vms/:name/node", h.SetNodeAssignment)
}
