package compute

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
)

type setResourcesRequest struct {
	CPURequest string `json:"cpuRequest"`
	CPULimit   string `json:"cpuLimit"`
	MemRequest string `json:"memRequest"`
	MemLimit   string `json:"memLimit"`
}

type nodeAssignmentRequest struct {
	NodeName     string                 `json:"nodeName"`
	NodeSelector map[string]string      `json:"nodeSelector"`
	// Affinity accepts a raw Kubernetes Affinity object (NodeAffinity, PodAffinity, PodAntiAffinity).
	Affinity     map[string]interface{} `json:"affinity"`
}

// GetResources godoc
// @Summary      Get resource requests/limits
// @Description  Returns CPU and memory requests and limits for a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/resources [get]
func (h *Handler) GetResources(c *gin.Context) {
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		c.JSON(http.StatusOK, gin.H{"resources": nil})
		return
	}
	c.JSON(http.StatusOK, vm.Spec.Template.Spec.Domain.Resources)
}

// SetResources godoc
// @Summary      Set resource requests/limits
// @Description  Sets CPU and memory requests and limits for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body setResourcesRequest true "Resource config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/resources [put]
func (h *Handler) SetResources(c *gin.Context) {
	var req setResourcesRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	requests := corev1.ResourceList{}
	limits := corev1.ResourceList{}

	if req.CPURequest != "" {
		qty, err := resource.ParseQuantity(req.CPURequest)
		if err != nil {
			apierrors.BadRequest(c, fmt.Sprintf("invalid cpuRequest %q: %v", req.CPURequest, err))
			return
		}
		requests[corev1.ResourceCPU] = qty
	}
	if req.MemRequest != "" {
		qty, err := resource.ParseQuantity(req.MemRequest)
		if err != nil {
			apierrors.BadRequest(c, fmt.Sprintf("invalid memRequest %q: %v", req.MemRequest, err))
			return
		}
		requests[corev1.ResourceMemory] = qty
	}
	if req.CPULimit != "" {
		qty, err := resource.ParseQuantity(req.CPULimit)
		if err != nil {
			apierrors.BadRequest(c, fmt.Sprintf("invalid cpuLimit %q: %v", req.CPULimit, err))
			return
		}
		limits[corev1.ResourceCPU] = qty
	}
	if req.MemLimit != "" {
		qty, err := resource.ParseQuantity(req.MemLimit)
		if err != nil {
			apierrors.BadRequest(c, fmt.Sprintf("invalid memLimit %q: %v", req.MemLimit, err))
			return
		}
		limits[corev1.ResourceMemory] = qty
	}

	if len(requests) > 0 {
		vm.Spec.Template.Spec.Domain.Resources.Requests = requests
	}
	if len(limits) > 0 {
		vm.Spec.Template.Spec.Domain.Resources.Limits = limits
	}

	// VirtualMachineInterface.Update does not accept UpdateOptions
	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Update(ctx, vm)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// GetNodeAssignment godoc
// @Summary      Get node assignment
// @Description  Returns node selector and affinity configuration for a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/node [get]
func (h *Handler) GetNodeAssignment(c *gin.Context) {
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		c.JSON(http.StatusOK, gin.H{"nodeSelector": nil, "affinity": nil, "nodeName": ""})
		return
	}
	nodeName := ""
	if vm.Spec.Template.Spec.NodeSelector != nil {
		nodeName = vm.Spec.Template.Spec.NodeSelector["kubernetes.io/hostname"]
	}
	c.JSON(http.StatusOK, gin.H{
		"nodeSelector": vm.Spec.Template.Spec.NodeSelector,
		"affinity":     vm.Spec.Template.Spec.Affinity,
		"nodeName":     nodeName,
	})
}

// SetNodeAssignment godoc
// @Summary      Set node assignment
// @Description  Sets node selector and/or specific node for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body nodeAssignmentRequest true "Node assignment config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/node [put]
func (h *Handler) SetNodeAssignment(c *gin.Context) {
	var req nodeAssignmentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if req.NodeName != "" || req.NodeSelector != nil {
		selector := make(map[string]string)
		for k, v := range req.NodeSelector {
			selector[k] = v
		}
		if req.NodeName != "" {
			selector["kubernetes.io/hostname"] = req.NodeName
		}
		vm.Spec.Template.Spec.NodeSelector = selector
	}
	if req.Affinity != nil {
		raw, err := json.Marshal(req.Affinity)
		if err != nil {
			apierrors.BadRequest(c, "invalid affinity: "+err.Error())
			return
		}
		var affinity corev1.Affinity
		if err := json.Unmarshal(raw, &affinity); err != nil {
			apierrors.BadRequest(c, "invalid affinity shape: "+err.Error())
			return
		}
		vm.Spec.Template.Spec.Affinity = &affinity
	}
	// VirtualMachineInterface.Update does not accept UpdateOptions
	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Update(ctx, vm)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}
