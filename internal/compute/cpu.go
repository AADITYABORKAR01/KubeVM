package compute

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
)

type hotplugCPURequest struct {
	Sockets uint32 `json:"sockets" binding:"required,min=1"`
}

type dedicatedCPURequest struct {
	Enabled               bool `json:"enabled"`
	IsolateEmulatorThread bool `json:"isolateEmulatorThread"`
}

type overcommitRequest struct {
	CPUOvercommitRatio float64 `json:"cpuOvercommitRatio"`
}

// GetCPUConfig godoc
// @Summary      Get CPU config
// @Description  Returns the CPU configuration of a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/cpu [get]
func (h *Handler) GetCPUConfig(c *gin.Context) {
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		c.JSON(http.StatusOK, gin.H{"cpu": nil})
		return
	}
	c.JSON(http.StatusOK, vm.Spec.Template.Spec.Domain.CPU)
}

// HotplugCPU godoc
// @Summary      Hotplug vCPUs
// @Description  Adds CPU sockets to a running VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body hotplugCPURequest true "Sockets to set"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/cpu/hotplug [put]
func (h *Handler) HotplugCPU(c *gin.Context) {
	var req hotplugCPURequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	maxSockets := uint32(4)
	if vm.Spec.Template != nil && vm.Spec.Template.Spec.Domain.CPU != nil {
		if vm.Spec.Template.Spec.Domain.CPU.MaxSockets > 0 {
			maxSockets = vm.Spec.Template.Spec.Domain.CPU.MaxSockets
		}
	}
	if req.Sockets > maxSockets {
		apierrors.BadRequest(c, fmt.Sprintf("sockets %d exceeds maxSockets %d", req.Sockets, maxSockets))
		return
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"cpu": map[string]interface{}{"sockets": req.Sockets},
					},
				},
			},
		},
	}
	h.applyVMPatch(c, patch)
}

// SetDedicatedCPU godoc
// @Summary      Set dedicated CPU pinning
// @Description  Enables or disables dedicated CPU placement for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body dedicatedCPURequest true "Dedicated CPU config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/cpu/dedicated [put]
func (h *Handler) SetDedicatedCPU(c *gin.Context) {
	var req dedicatedCPURequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"cpu": map[string]interface{}{
							"dedicatedCpuPlacement": req.Enabled,
							"isolateEmulatorThread": req.IsolateEmulatorThread,
						},
					},
				},
			},
		},
	}
	h.applyVMPatch(c, patch)
}

// SetCPUOvercommit godoc
// @Summary      Set CPU overcommit ratio
// @Description  Sets the CPU overcommit ratio for a VirtualMachine node
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body overcommitRequest true "Overcommit config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/cpu/overcommit [put]
func (h *Handler) SetCPUOvercommit(c *gin.Context) {
	var req overcommitRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"cpu": map[string]interface{}{
							"overcommitGuestOverhead": req.CPUOvercommitRatio > 0,
						},
					},
				},
			},
		},
		"metadata": map[string]interface{}{
			"annotations": map[string]interface{}{
				"kubevirt.io/cpuOvercommitRatio": fmt.Sprintf("%g", req.CPUOvercommitRatio),
			},
		},
	}
	h.applyVMPatch(c, patch)
}

// applyVMPatch is a helper that applies a JSON merge patch to a VM.
func (h *Handler) applyVMPatch(c *gin.Context, patch interface{}) {
	name := c.Param("name")
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}
	ctx := context.Background()
	opts := &metav1.PatchOptions{}
	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, name, types.MergePatchType, patchBytes, opts,
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}
