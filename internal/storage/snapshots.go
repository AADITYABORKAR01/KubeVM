package storage

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	snapshotv1alpha1 "kubevirt.io/api/snapshot/v1alpha1"
)

// CreateSnapshotRequest is the request body for creating a VM snapshot.
type CreateSnapshotRequest struct {
	// Name is the snapshot object name. Defaults to "<vmname>-snapshot-<ts>" if empty.
	Name string `json:"name"`
}

// RestoreSnapshotRequest is the request body for restoring from a snapshot.
type RestoreSnapshotRequest struct {
	// RestoreName is the name for the VirtualMachineRestore object. Generated if empty.
	RestoreName string `json:"restoreName"`
}

// ListSnapshots godoc
// @Summary      List snapshots for a VM
// @Description  Returns all VirtualMachineSnapshot objects whose source is the given VM
// @Tags         storage
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {array}   snapshotv1alpha1.VirtualMachineSnapshot
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/snapshots [get]
func (h *Handler) ListSnapshots(c *gin.Context) {
	ctx := context.Background()
	list, err := h.clients.KubeVirt.VirtualMachineSnapshot(h.clients.Namespace).List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	vmName := c.Param("name")
	filtered := make([]snapshotv1alpha1.VirtualMachineSnapshot, 0)
	for _, snap := range list.Items {
		if snap.Spec.Source.Name == vmName {
			filtered = append(filtered, snap)
		}
	}
	c.JSON(http.StatusOK, filtered)
}

// CreateSnapshot godoc
// @Summary      Create a snapshot of a VM
// @Description  Creates a VirtualMachineSnapshot resource pointing at the given VM
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body CreateSnapshotRequest false "Snapshot options"
// @Success      201  {object}  snapshotv1alpha1.VirtualMachineSnapshot
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/snapshots [post]
func (h *Handler) CreateSnapshot(c *gin.Context) {
	var req CreateSnapshotRequest
	// Body is optional — ignore bind error
	_ = c.ShouldBindJSON(&req)

	ctx := context.Background()
	vmName := c.Param("name")

	snapName := req.Name
	if snapName == "" {
		snapName = fmt.Sprintf("%s-snap-%d", vmName, time.Now().Unix())
	}

	snap := &snapshotv1alpha1.VirtualMachineSnapshot{
		ObjectMeta: metav1.ObjectMeta{
			Name:      snapName,
			Namespace: h.clients.Namespace,
		},
		Spec: snapshotv1alpha1.VirtualMachineSnapshotSpec{
			Source: corev1.TypedLocalObjectReference{
				APIGroup: strPtr("kubevirt.io"),
				Kind:     "VirtualMachine",
				Name:     vmName,
			},
		},
	}

	created, err := h.clients.KubeVirt.VirtualMachineSnapshot(h.clients.Namespace).Create(ctx, snap, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// DeleteSnapshot godoc
// @Summary      Delete a VM snapshot
// @Description  Deletes a VirtualMachineSnapshot resource
// @Tags         storage
// @Produce      json
// @Param        name path string true "VM name"
// @Param        snap path string true "Snapshot name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/snapshots/{snap} [delete]
func (h *Handler) DeleteSnapshot(c *gin.Context) {
	ctx := context.Background()
	snapName := c.Param("snap")

	err := h.clients.KubeVirt.VirtualMachineSnapshot(h.clients.Namespace).Delete(ctx, snapName, metav1.DeleteOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// RestoreSnapshot godoc
// @Summary      Restore a VM from a snapshot
// @Description  Creates a VirtualMachineRestore resource targeting the VM from the given snapshot
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        snap path string true "Snapshot name"
// @Param        body body RestoreSnapshotRequest false "Restore options"
// @Success      201  {object}  snapshotv1alpha1.VirtualMachineRestore
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/snapshots/{snap}/restore [post]
func (h *Handler) RestoreSnapshot(c *gin.Context) {
	var req RestoreSnapshotRequest
	_ = c.ShouldBindJSON(&req)

	ctx := context.Background()
	vmName := c.Param("name")
	snapName := c.Param("snap")

	restoreName := req.RestoreName
	if restoreName == "" {
		restoreName = fmt.Sprintf("%s-restore-%d", vmName, time.Now().Unix())
	}

	restore := &snapshotv1alpha1.VirtualMachineRestore{
		ObjectMeta: metav1.ObjectMeta{
			Name:      restoreName,
			Namespace: h.clients.Namespace,
		},
		Spec: snapshotv1alpha1.VirtualMachineRestoreSpec{
			Target: corev1.TypedLocalObjectReference{
				APIGroup: strPtr("kubevirt.io"),
				Kind:     "VirtualMachine",
				Name:     vmName,
			},
			VirtualMachineSnapshotName: snapName,
		},
	}

	created, err := h.clients.KubeVirt.VirtualMachineRestore(h.clients.Namespace).Create(ctx, restore, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// strPtr returns a pointer to the given string value.
func strPtr(s string) *string { return &s }
