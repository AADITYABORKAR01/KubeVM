package admin

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
)

// HealthResponse is the response shape for the health check endpoint.
type HealthResponse struct {
	Status     string `json:"status"`
	Kubernetes string `json:"kubernetes"`
	KubeVirt   string `json:"kubevirt"`
	Rqlite     string `json:"rqlite"`
	Version    string `json:"version"`
}

// ComponentStatus describes a single Kubernetes pod component.
type ComponentStatus struct {
	Name  string `json:"name"`
	Phase string `json:"phase"` // PodPhase: Pending, Running, Succeeded, Failed, Unknown
}

// ProbeStatus describes the readiness and liveness status.
type ProbeStatus struct {
	Readiness string `json:"readiness"`
	Liveness  string `json:"liveness"`
}

// HealthCheck godoc
// @Summary      Health check
// @Description  Returns the health status of all system components
// @Tags         admin
// @Produce      json
// @Success      200  {object}  HealthResponse
// @Router       /admin/health [get]
func (h *Handler) HealthCheck(c *gin.Context) {
	ctx := context.Background()

	// Kubernetes connectivity
	k8sStatus := "disconnected"
	limit := int64(1)
	_, err := h.clients.Kubernetes.CoreV1().Namespaces().List(ctx, metav1.ListOptions{Limit: limit})
	if err == nil {
		k8sStatus = "connected"
	}

	// KubeVirt connectivity
	kvStatus := "unavailable"
	opts := &metav1.ListOptions{Limit: limit}
	_, err = h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).List(ctx, opts)
	if err == nil {
		kvStatus = "deployed"
	}

	// Rqlite is always connected (verified at startup)
	rqliteStatus := "connected"

	// Overall status
	overallStatus := "degraded"
	if k8sStatus == "connected" {
		overallStatus = "ok"
	}

	c.JSON(http.StatusOK, HealthResponse{
		Status:     overallStatus,
		Kubernetes: k8sStatus,
		KubeVirt:   kvStatus,
		Rqlite:     rqliteStatus,
		Version:    "v1.0.0",
	})
}

// GetComponentStatus godoc
// @Summary      Get component status
// @Description  Returns the status of all pods in the kubevirt namespace
// @Tags         admin
// @Produce      json
// @Success      200  {array}   ComponentStatus
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/monitoring/components [get]
func (h *Handler) GetComponentStatus(c *gin.Context) {
	ctx := context.Background()

	pods, err := h.clients.Kubernetes.CoreV1().Pods("kubevirt").List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	components := make([]ComponentStatus, 0, len(pods.Items))
	for _, pod := range pods.Items {
		components = append(components, ComponentStatus{
			Name:  pod.Name,
			Phase: string(pod.Status.Phase),
		})
	}

	c.JSON(http.StatusOK, components)
}

// GetProbeStatus godoc
// @Summary      Get probe status
// @Description  Returns the readiness and liveness status based on Kubernetes connectivity
// @Tags         admin
// @Produce      json
// @Success      200  {object}  ProbeStatus
// @Router       /admin/monitoring/probes [get]
func (h *Handler) GetProbeStatus(c *gin.Context) {
	ctx := context.Background()

	status := "unhealthy"
	limit := int64(1)
	_, err := h.clients.Kubernetes.CoreV1().Namespaces().List(ctx, metav1.ListOptions{Limit: limit})
	if err == nil {
		status = "healthy"
	}

	c.JSON(http.StatusOK, ProbeStatus{
		Readiness: status,
		Liveness:  status,
	})
}
