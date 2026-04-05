package storage

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// HotplugVolumeRequest is the request body for hotplugging a volume.
type HotplugVolumeRequest struct {
	// ClaimName is the PVC or DataVolume name to hotplug.
	ClaimName string `json:"claimName" binding:"required"`
	// SourceType selects "dataVolume" or "persistentVolumeClaim" (default).
	SourceType string `json:"sourceType"`
	// Bus is the disk bus: virtio, scsi, or sata (default: virtio).
	Bus string `json:"bus"`
}

// HotplugVolume godoc
// @Summary      Hotplug a volume to a running VM
// @Description  Dynamically attaches a PVC or DataVolume to a running VirtualMachineInstance
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        vol  path string true "Volume name"
// @Param        body body HotplugVolumeRequest true "Hotplug request"
// @Success      204
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/volumes/{vol}/hotplug [post]
func (h *Handler) HotplugVolume(c *gin.Context) {
	var req HotplugVolumeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	vmName := c.Param("name")
	volName := c.Param("vol")

	bus := kubevirtv1.DiskBus(req.Bus)
	if bus == "" {
		bus = "virtio"
	}

	var hvs kubevirtv1.HotplugVolumeSource
	if req.SourceType == "dataVolume" {
		hvs = kubevirtv1.HotplugVolumeSource{
			DataVolume: &kubevirtv1.DataVolumeSource{Name: req.ClaimName},
		}
	} else {
		hvs = kubevirtv1.HotplugVolumeSource{
			PersistentVolumeClaim: &kubevirtv1.PersistentVolumeClaimVolumeSource{},
		}
		hvs.PersistentVolumeClaim.ClaimName = req.ClaimName
	}

	opts := &kubevirtv1.AddVolumeOptions{
		Name: volName,
		Disk: &kubevirtv1.Disk{
			Name: volName,
			DiskDevice: kubevirtv1.DiskDevice{
				Disk: &kubevirtv1.DiskTarget{Bus: bus},
			},
		},
		VolumeSource: &hvs,
	}

	if err := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).AddVolume(ctx, vmName, opts); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// UnplugVolume godoc
// @Summary      Unplug a hotplugged volume from a running VM
// @Description  Dynamically removes a hotplugged volume from a running VirtualMachineInstance
// @Tags         storage
// @Produce      json
// @Param        name path string true "VM name"
// @Param        vol  path string true "Volume name"
// @Success      204
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/volumes/{vol}/hotplug [delete]
func (h *Handler) UnplugVolume(c *gin.Context) {
	ctx := context.Background()
	vmName := c.Param("name")
	volName := c.Param("vol")

	opts := &kubevirtv1.RemoveVolumeOptions{
		Name: volName,
	}

	if err := h.clients.KubeVirt.VirtualMachineInstance(h.clients.Namespace).RemoveVolume(ctx, vmName, opts); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
