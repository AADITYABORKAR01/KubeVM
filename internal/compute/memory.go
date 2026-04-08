package compute

import (
	"context"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

type hotplugMemoryRequest struct {
	AddMemoryMB int64 `json:"addMemoryMb" binding:"required,min=256"`
}

type hugepagesRequest struct {
	PageSize string `json:"pageSize" binding:"required"` // "2Mi" or "1Gi"
}

type memoryDumpRequest struct {
	ClaimName string `json:"claimName" binding:"required"`
}

// GetMemoryConfig godoc
// @Summary      Get memory config
// @Description  Returns memory configuration of a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/memory [get]
func (h *Handler) GetMemoryConfig(c *gin.Context) {
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		c.JSON(http.StatusOK, gin.H{"memory": nil, "hugepages": nil})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"memory":    vm.Spec.Template.Spec.Domain.Resources.Requests,
		"hugepages": vm.Spec.Template.Spec.Domain.Memory,
	})
}

// HotplugMemory godoc
// @Summary      Hotplug memory
// @Description  Adds memory to a running VirtualMachine via hotplug
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body hotplugMemoryRequest true "Memory to add in MB"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/memory/hotplug [put]
func (h *Handler) HotplugMemory(c *gin.Context) {
	var req hotplugMemoryRequest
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

	if vm.Spec.Template == nil {
		apierrors.InternalError(c, fmt.Errorf("VM has no template spec"))
		return
	}

	// Determine current memory: prefer Domain.Memory.Guest, fall back to Resources.Requests.
	// VMs created via this API set memory only in Resources.Requests, so Domain.Memory.Guest is nil.
	var currentBytes int64
	if vm.Spec.Template.Spec.Domain.Memory != nil && vm.Spec.Template.Spec.Domain.Memory.Guest != nil {
		currentBytes = vm.Spec.Template.Spec.Domain.Memory.Guest.Value()
	} else if reqs := vm.Spec.Template.Spec.Domain.Resources.Requests; reqs != nil {
		if mem, ok := reqs[corev1.ResourceMemory]; ok {
			currentBytes = mem.Value()
		}
	}

	if currentBytes == 0 {
		apierrors.BadRequest(c, "could not determine current VM memory; ensure the VM spec has memory configured")
		return
	}

	addBytes := req.AddMemoryMB * 1024 * 1024
	newTotal := resource.NewQuantity(currentBytes+addBytes, resource.BinarySI)

	// Validate against maxGuest so KubeVirt doesn't reject the hotplug.
	if vm.Spec.Template.Spec.Domain.Memory != nil && vm.Spec.Template.Spec.Domain.Memory.MaxGuest != nil {
		maxBytes := vm.Spec.Template.Spec.Domain.Memory.MaxGuest.Value()
		if currentBytes+addBytes > maxBytes {
			apierrors.BadRequest(c, fmt.Sprintf("requested total (%s) would exceed maxGuest (%s)", newTotal.String(), vm.Spec.Template.Spec.Domain.Memory.MaxGuest.String()))
			return
		}
	}

	// Only update domain.memory.guest (not maxGuest — that must be set at VM creation
	// and cannot be changed on a running VM).
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"memory": map[string]interface{}{
							"guest": newTotal.String(),
						},
						"resources": map[string]interface{}{
							"requests": map[string]interface{}{
								"memory": newTotal.String(),
							},
						},
					},
				},
			},
		},
	}
	h.applyVMPatch(c, patch)
}

// SetHugepages godoc
// @Summary      Configure hugepages
// @Description  Sets hugepage size for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body hugepagesRequest true "Hugepage config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/memory/hugepages [put]
func (h *Handler) SetHugepages(c *gin.Context) {
	var req hugepagesRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"memory": map[string]interface{}{
							"hugepages": map[string]interface{}{"pageSize": req.PageSize},
						},
					},
				},
			},
		},
	}
	h.applyVMPatch(c, patch)
}

// TriggerMemoryDump godoc
// @Summary      Trigger memory dump
// @Description  Creates a memory dump of a VirtualMachine to a PVC
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body memoryDumpRequest true "Memory dump config"
// @Success      202
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/memory/dump [post]
func (h *Handler) TriggerMemoryDump(c *gin.Context) {
	var req memoryDumpRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	ctx := context.Background()
	name := c.Param("name")
	// VirtualMachineMemoryDumpRequest requires Phase to be set; use Associating as initial phase.
	err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).MemoryDump(ctx, name, &kubevirtv1.VirtualMachineMemoryDumpRequest{
		ClaimName: req.ClaimName,
		Phase:     kubevirtv1.MemoryDumpAssociating,
	})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusAccepted, gin.H{"message": "memory dump initiated", "claimName": req.ClaimName})
}
