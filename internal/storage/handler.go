package storage

import (
	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/db"
	"github.com/mayankgongal/industrial-project/internal/k8s"
	"go.uber.org/zap"
)

// Handler holds dependencies for all storage endpoints.
type Handler struct {
	clients *k8s.Clients
	db      *db.DB
	logger  *zap.Logger
}

// NewHandler creates a new storage Handler.
func NewHandler(clients *k8s.Clients, db *db.DB, logger *zap.Logger) *Handler {
	return &Handler{clients: clients, db: db, logger: logger}
}

// RegisterRoutes registers all storage routes on the given RouterGroup.
func (h *Handler) RegisterRoutes(rg *gin.RouterGroup) {
	// Volumes
	rg.GET("/vms/:name/volumes", h.ListVolumes)
	rg.POST("/vms/:name/volumes", h.AttachVolume)
	rg.DELETE("/vms/:name/volumes/:vol", h.DetachVolume)
	rg.PUT("/vms/:name/volumes/:vol", h.UpdateVolume)
	rg.PUT("/vms/:name/volumes/strategy", h.SetVolumeStrategy)

	// Hotplug
	rg.POST("/vms/:name/volumes/:vol/hotplug", h.HotplugVolume)
	rg.DELETE("/vms/:name/volumes/:vol/hotplug", h.UnplugVolume)
	rg.POST("/vms/:name/volumes/:vol/hotplug-from-pv", h.HotplugFromPV)

	// PersistentVolume and StorageClass listing (for hotplug/create dialogs)
	rg.GET("/k8s/pvs", h.ListAvailablePVs)
	rg.GET("/k8s/storageclasses", h.ListStorageClasses)

	// Snapshots
	rg.GET("/vms/:name/snapshots", h.ListSnapshots)
	rg.POST("/vms/:name/snapshots", h.CreateSnapshot)
	rg.DELETE("/vms/:name/snapshots/:snap", h.DeleteSnapshot)
	rg.POST("/vms/:name/snapshots/:snap/restore", h.RestoreSnapshot)

	// Clone
	rg.POST("/vms/:name/clone", h.CloneVM)

	// Export
	rg.POST("/vms/:name/export", h.CreateExport)
	rg.GET("/vms/:name/export", h.GetExport)
	rg.DELETE("/vms/:name/export", h.DeleteExport)

	// CDI
	rg.GET("/cdi/datasources", h.ListDataSources)
	rg.POST("/cdi/datasources", h.CreateDataSource)
	rg.DELETE("/cdi/datasources/:name", h.DeleteDataSource)
	rg.GET("/cdi/datavolumes", h.ListDataVolumes)
	rg.POST("/cdi/datavolumes", h.CreateDataVolume)
	rg.DELETE("/cdi/datavolumes/:name", h.DeleteDataVolume)
	rg.GET("/cdi/datavolumes/:name/progress", h.GetImportProgress)
}
