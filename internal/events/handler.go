package events

import (
	"io"

	"github.com/gin-gonic/gin"
	"go.uber.org/zap"
)

// Handler registers SSE event streaming endpoints.
type Handler struct {
	broker *Broker
	logger *zap.Logger
}

// NewHandler creates a new events Handler.
func NewHandler(broker *Broker, logger *zap.Logger) *Handler {
	return &Handler{broker: broker, logger: logger}
}

// RegisterRoutes registers SSE routes onto the provided RouterGroup.
func (h *Handler) RegisterRoutes(rg *gin.RouterGroup) {
	rg.GET("/vms", h.StreamAllVMEvents)
	rg.GET("/vms/:name", h.StreamVMEvents)
	rg.GET("/migrations", h.StreamMigrationEvents)
	rg.GET("/storage", h.StreamStorageEvents)
}

// StreamAllVMEvents godoc
// @Summary      Stream all VM events
// @Description  SSE stream of all VirtualMachine state changes
// @Tags         events
// @Produce      text/event-stream
// @Success      200
// @Router       /events/vms [get]
func (h *Handler) StreamAllVMEvents(c *gin.Context) {
	h.stream(c, "*")
}

// StreamVMEvents godoc
// @Summary      Stream VM events
// @Description  SSE stream of state changes for a specific VirtualMachine
// @Tags         events
// @Produce      text/event-stream
// @Param        name path string true "VM name"
// @Success      200
// @Router       /events/vms/{name} [get]
func (h *Handler) StreamVMEvents(c *gin.Context) {
	h.stream(c, c.Param("name"))
}

// StreamMigrationEvents godoc
// @Summary      Stream migration events
// @Description  SSE stream of live migration state changes
// @Tags         events
// @Produce      text/event-stream
// @Success      200
// @Router       /events/migrations [get]
func (h *Handler) StreamMigrationEvents(c *gin.Context) {
	h.stream(c, "migration.*")
}

// StreamStorageEvents godoc
// @Summary      Stream storage events
// @Description  SSE stream of volume and snapshot events
// @Tags         events
// @Produce      text/event-stream
// @Success      200
// @Router       /events/storage [get]
func (h *Handler) StreamStorageEvents(c *gin.Context) {
	h.stream(c, "storage.*")
}

func (h *Handler) stream(c *gin.Context, key string) {
	ch := h.broker.Subscribe(key)
	defer h.broker.Unsubscribe(key, ch)

	c.Stream(func(_ io.Writer) bool {
		select {
		case event, ok := <-ch:
			if !ok {
				return false
			}
			c.SSEvent("message", event)
			return true
		case <-c.Request.Context().Done():
			return false
		}
	})
}
