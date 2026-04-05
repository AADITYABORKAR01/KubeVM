package storage

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// AttachVolumeRequest is the request body for attaching a volume to a VM.
type AttachVolumeRequest struct {
	Name      string `json:"name" binding:"required"`
	Type      string `json:"type"`      // "dataVolume"|"persistentVolumeClaim"|"containerDisk"
	ClaimName string `json:"claimName"`
	ReadOnly  bool   `json:"readOnly"`
	Bus       string `json:"bus"` // "virtio"|"scsi"|"sata"
	Serial    string `json:"serial"`
}

// SetVolumeStrategyRequest is the request body for setting the volume update strategy.
type SetVolumeStrategyRequest struct {
	Strategy string `json:"strategy" binding:"required"`
}

// ListVolumes godoc
// @Summary      List volumes attached to a VM
// @Description  Returns all volumes defined in the VM spec
// @Tags         storage
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {array}   kubevirtv1.Volume
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/volumes [get]
func (h *Handler) ListVolumes(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	volumes := []kubevirtv1.Volume{}
	if vm.Spec.Template != nil {
		volumes = vm.Spec.Template.Spec.Volumes
	}
	c.JSON(http.StatusOK, volumes)
}

// AttachVolume godoc
// @Summary      Attach a volume to a VM
// @Description  Adds a new volume entry to the VM spec via JSON merge patch
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body AttachVolumeRequest true "Volume spec"
// @Success      200  {object}  kubevirtv1.VirtualMachine
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/volumes [post]
func (h *Handler) AttachVolume(c *gin.Context) {
	var req AttachVolumeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	vmName := c.Param("name")
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, vmName, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	if vm.Spec.Template == nil {
		apierrors.BadRequest(c, "VM has no template spec")
		return
	}

	// Build volume source based on type
	var vs kubevirtv1.VolumeSource
	switch req.Type {
	case "persistentVolumeClaim":
		vs = kubevirtv1.VolumeSource{
			PersistentVolumeClaim: &kubevirtv1.PersistentVolumeClaimVolumeSource{
				PersistentVolumeClaimVolumeSource: corev1.PersistentVolumeClaimVolumeSource{
					ClaimName: req.ClaimName,
					ReadOnly:  req.ReadOnly,
				},
			},
		}
	case "dataVolume":
		vs = kubevirtv1.VolumeSource{
			DataVolume: &kubevirtv1.DataVolumeSource{
				Name: req.ClaimName,
			},
		}
	case "containerDisk":
		vs = kubevirtv1.VolumeSource{
			ContainerDisk: &kubevirtv1.ContainerDiskSource{
				Image: req.ClaimName,
			},
		}
	default:
		vs = kubevirtv1.VolumeSource{
			PersistentVolumeClaim: &kubevirtv1.PersistentVolumeClaimVolumeSource{
				PersistentVolumeClaimVolumeSource: corev1.PersistentVolumeClaimVolumeSource{
					ClaimName: req.ClaimName,
					ReadOnly:  req.ReadOnly,
				},
			},
		}
	}

	newVolume := kubevirtv1.Volume{
		Name:         req.Name,
		VolumeSource: vs,
	}
	vm.Spec.Template.Spec.Volumes = append(vm.Spec.Template.Spec.Volumes, newVolume)

	// Also add a disk entry
	bus := kubevirtv1.DiskBus(req.Bus)
	if bus == "" {
		bus = "virtio"
	}
	newDisk := kubevirtv1.Disk{
		Name:   req.Name,
		Serial: req.Serial,
		DiskDevice: kubevirtv1.DiskDevice{
			Disk: &kubevirtv1.DiskTarget{Bus: bus},
		},
	}
	vm.Spec.Template.Spec.Domain.Devices.Disks = append(vm.Spec.Template.Spec.Domain.Devices.Disks, newDisk)

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"volumes": vm.Spec.Template.Spec.Volumes,
					"domain": map[string]interface{}{
						"devices": map[string]interface{}{
							"disks": vm.Spec.Template.Spec.Domain.Devices.Disks,
						},
					},
				},
			},
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, vmName, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// DetachVolume godoc
// @Summary      Detach a volume from a VM
// @Description  Removes a volume entry from the VM spec via JSON merge patch
// @Tags         storage
// @Produce      json
// @Param        name path string true "VM name"
// @Param        vol  path string true "Volume name"
// @Success      200  {object}  kubevirtv1.VirtualMachine
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/volumes/{vol} [delete]
func (h *Handler) DetachVolume(c *gin.Context) {
	ctx := context.Background()
	vmName := c.Param("name")
	volName := c.Param("vol")

	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, vmName, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		apierrors.BadRequest(c, "VM has no template spec")
		return
	}

	// Filter out the volume
	found := false
	filteredVolumes := make([]kubevirtv1.Volume, 0, len(vm.Spec.Template.Spec.Volumes))
	for _, vol := range vm.Spec.Template.Spec.Volumes {
		if vol.Name == volName {
			found = true
			continue // skip = detach
		}
		filteredVolumes = append(filteredVolumes, vol)
	}
	if !found {
		apierrors.NotFound(c, "volume", volName)
		return
	}

	// Filter out the disk
	filteredDisks := make([]kubevirtv1.Disk, 0, len(vm.Spec.Template.Spec.Domain.Devices.Disks))
	for _, d := range vm.Spec.Template.Spec.Domain.Devices.Disks {
		if d.Name != volName {
			filteredDisks = append(filteredDisks, d)
		}
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"volumes": filteredVolumes,
					"domain": map[string]interface{}{
						"devices": map[string]interface{}{
							"disks": filteredDisks,
						},
					},
				},
			},
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, vmName, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// UpdateVolume godoc
// @Summary      Update a volume on a VM
// @Description  Replaces a named volume entry in the VM spec via JSON merge patch
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        vol  path string true "Volume name"
// @Param        body body AttachVolumeRequest true "Updated volume spec"
// @Success      200  {object}  kubevirtv1.VirtualMachine
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/volumes/{vol} [put]
func (h *Handler) UpdateVolume(c *gin.Context) {
	var req AttachVolumeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	vmName := c.Param("name")
	volName := c.Param("vol")

	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, vmName, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	if vm.Spec.Template == nil {
		apierrors.BadRequest(c, "VM has no template spec")
		return
	}

	// Build updated volume source
	var vs kubevirtv1.VolumeSource
	switch req.Type {
	case "dataVolume":
		vs = kubevirtv1.VolumeSource{
			DataVolume: &kubevirtv1.DataVolumeSource{Name: req.ClaimName},
		}
	case "containerDisk":
		vs = kubevirtv1.VolumeSource{
			ContainerDisk: &kubevirtv1.ContainerDiskSource{Image: req.ClaimName},
		}
	default:
		vs = kubevirtv1.VolumeSource{
			PersistentVolumeClaim: &kubevirtv1.PersistentVolumeClaimVolumeSource{
				PersistentVolumeClaimVolumeSource: corev1.PersistentVolumeClaimVolumeSource{
					ClaimName: req.ClaimName,
					ReadOnly:  req.ReadOnly,
				},
			},
		}
	}

	// Replace volume by name
	volumes := vm.Spec.Template.Spec.Volumes
	found := false
	for i, v := range volumes {
		if v.Name == volName {
			volumes[i].VolumeSource = vs
			found = true
			break
		}
	}
	if !found {
		apierrors.NotFound(c, "volume", volName)
		return
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"volumes": volumes,
				},
			},
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, vmName, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// SetVolumeStrategy godoc
// @Summary      Set volume update strategy for a VM
// @Description  Patches spec.updateVolumesStrategy on the VirtualMachine object
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body SetVolumeStrategyRequest true "Strategy"
// @Success      200  {object}  kubevirtv1.VirtualMachine
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/volumes/strategy [put]
func (h *Handler) SetVolumeStrategy(c *gin.Context) {
	var req SetVolumeStrategyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	vmName := c.Param("name")

	// updateVolumesStrategy is a field introduced in newer kubevirt versions.
	// We apply it via a raw merge patch so the code compiles against v1.2.0 API
	// regardless of whether the typed field is present in the struct.
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"updateVolumesStrategy": req.Strategy,
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}

	updated, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Patch(
		ctx, vmName, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}
