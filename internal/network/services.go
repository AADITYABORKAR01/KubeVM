package network

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/util/intstr"
)

// ServicePort defines a port mapping for a VM service.
type ServicePort struct {
	Name       string `json:"name"`
	Port       int32  `json:"port"`
	TargetPort int32  `json:"targetPort"`
	Protocol   string `json:"protocol"` // "TCP"|"UDP"
}

// CreateServiceRequest is the request body for creating a Service.
type CreateServiceRequest struct {
	Name   string        `json:"name" binding:"required"`
	VMName string        `json:"vmName" binding:"required"`
	Type   string        `json:"type"` // "ClusterIP"|"NodePort"|"LoadBalancer"
	Ports  []ServicePort `json:"ports" binding:"required"`
}

// ListServices godoc
// @Summary      List VM services
// @Description  Returns all Kubernetes Services associated with VMs
// @Tags         network
// @Produce      json
// @Success      200  {array}   corev1.Service
// @Failure      500  {object}  errors.APIError
// @Router       /network/services [get]
func (h *Handler) ListServices(c *gin.Context) {
	ctx := context.Background()
	list, err := h.clients.Kubernetes.CoreV1().Services(h.clients.Namespace).List(ctx, metav1.ListOptions{
		LabelSelector: "managed-by=industrial-backend",
	})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list.Items)
}

// GetService godoc
// @Summary      Get a service
// @Description  Returns a specific Kubernetes Service
// @Tags         network
// @Produce      json
// @Param        name path string true "Service name"
// @Success      200  {object}  corev1.Service
// @Failure      404  {object}  errors.APIError
// @Failure      500  {object}  errors.APIError
// @Router       /network/services/{name} [get]
func (h *Handler) GetService(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	svc, err := h.clients.Kubernetes.CoreV1().Services(h.clients.Namespace).Get(ctx, name, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, svc)
}

// CreateService godoc
// @Summary      Create a service for a VM
// @Description  Creates a Kubernetes Service to expose a VM on the network
// @Tags         network
// @Accept       json
// @Produce      json
// @Param        request body CreateServiceRequest true "Service definition"
// @Success      201  {object}  corev1.Service
// @Failure      400  {object}  errors.APIError
// @Failure      500  {object}  errors.APIError
// @Router       /network/services [post]
func (h *Handler) CreateService(c *gin.Context) {
	var req CreateServiceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	svcType := corev1.ServiceTypeClusterIP
	switch req.Type {
	case "NodePort":
		svcType = corev1.ServiceTypeNodePort
	case "LoadBalancer":
		svcType = corev1.ServiceTypeLoadBalancer
	}

	ports := make([]corev1.ServicePort, 0, len(req.Ports))
	for _, p := range req.Ports {
		proto := corev1.ProtocolTCP
		if p.Protocol == "UDP" {
			proto = corev1.ProtocolUDP
		}
		ports = append(ports, corev1.ServicePort{
			Name:       p.Name,
			Port:       p.Port,
			TargetPort: intstr.FromInt(int(p.TargetPort)),
			Protocol:   proto,
		})
	}

	svc := &corev1.Service{
		ObjectMeta: metav1.ObjectMeta{
			Name:      req.Name,
			Namespace: h.clients.Namespace,
			Labels: map[string]string{
				"managed-by":     "industrial-backend",
				"kubevirt.io/vm": req.VMName,
			},
		},
		Spec: corev1.ServiceSpec{
			Type:     svcType,
			Selector: map[string]string{"kubevirt.io/vm": req.VMName},
			Ports:    ports,
		},
	}

	ctx := context.Background()
	created, err := h.clients.Kubernetes.CoreV1().Services(h.clients.Namespace).Create(ctx, svc, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// DeleteService godoc
// @Summary      Delete a service
// @Description  Deletes a Kubernetes Service
// @Tags         network
// @Produce      json
// @Param        name path string true "Service name"
// @Success      204
// @Failure      500  {object}  errors.APIError
// @Router       /network/services/{name} [delete]
func (h *Handler) DeleteService(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	err := h.clients.Kubernetes.CoreV1().Services(h.clients.Namespace).Delete(ctx, name, metav1.DeleteOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
