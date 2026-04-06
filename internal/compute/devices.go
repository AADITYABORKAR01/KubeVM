package compute

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

type assignDeviceRequest struct {
	Type string `json:"type" binding:"required"` // "hostdev" or "mediated"
	Name string `json:"name" binding:"required"`  // e.g. "vendor.com/device"
	Tag  string `json:"tag" binding:"required"`
}

// ListDevices godoc
// @Summary      List host devices
// @Description  Lists host devices and vGPUs assigned to a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/devices [get]
func (h *Handler) ListDevices(c *gin.Context) {
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		c.JSON(http.StatusOK, gin.H{"hostDevices": []interface{}{}, "gpus": []interface{}{}})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"hostDevices": vm.Spec.Template.Spec.Domain.Devices.HostDevices,
		"gpus":        vm.Spec.Template.Spec.Domain.Devices.GPUs,
	})
}

// AssignDevice godoc
// @Summary      Assign a host device
// @Description  Assigns a host device or mediated device/vGPU to a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body assignDeviceRequest true "Device assignment"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/devices [post]
func (h *Handler) AssignDevice(c *gin.Context) {
	var req assignDeviceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	ctx := context.Background()
	vmName := c.Param("name")
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, vmName, opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	if vm.Spec.Template == nil {
		apierrors.BadRequest(c, "VM has no template spec")
		return
	}

	if req.Type == "mediated" {
		vm.Spec.Template.Spec.Domain.Devices.GPUs = append(
			vm.Spec.Template.Spec.Domain.Devices.GPUs,
			kubevirtv1.GPU{Name: req.Tag, DeviceName: req.Name},
		)
	} else {
		vm.Spec.Template.Spec.Domain.Devices.HostDevices = append(
			vm.Spec.Template.Spec.Domain.Devices.HostDevices,
			kubevirtv1.HostDevice{Name: req.Tag, DeviceName: req.Name},
		)
	}

	// VirtualMachineInterface.Update does not accept UpdateOptions
	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Update(ctx, vm)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// RemoveDevice godoc
// @Summary      Remove a host device
// @Description  Removes a host device or vGPU from a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Param        device path string true "Device tag"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/devices/{device} [delete]
func (h *Handler) RemoveDevice(c *gin.Context) {
	vmName := c.Param("name")
	deviceTag := c.Param("device")
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, vmName, opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	if vm.Spec.Template == nil {
		apierrors.NotFound(c, "device", deviceTag)
		return
	}

	// Filter out from both HostDevices and GPUs using safe filtering
	var filtered []kubevirtv1.HostDevice
	for _, d := range vm.Spec.Template.Spec.Domain.Devices.HostDevices {
		if d.Name != deviceTag {
			filtered = append(filtered, d)
		}
	}
	vm.Spec.Template.Spec.Domain.Devices.HostDevices = filtered

	var filteredGPUs []kubevirtv1.GPU
	for _, g := range vm.Spec.Template.Spec.Domain.Devices.GPUs {
		if g.Name != deviceTag {
			filteredGPUs = append(filteredGPUs, g)
		}
	}
	vm.Spec.Template.Spec.Domain.Devices.GPUs = filteredGPUs

	// VirtualMachineInterface.Update does not accept UpdateOptions
	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Update(ctx, vm)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}
