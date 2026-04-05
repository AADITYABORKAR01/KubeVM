package storage

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	exportv1alpha1 "kubevirt.io/api/export/v1alpha1"
)

// CreateExportRequest is the request body for creating a VM export.
type CreateExportRequest struct {
	// TokenSecretRef is the name of a pre-existing secret holding the export token.
	// Leave empty to let KubeVirt generate one.
	TokenSecretRef string `json:"tokenSecretRef"`
}

// CreateExport godoc
// @Summary      Create a VM export
// @Description  Creates a VirtualMachineExport resource for the given VM
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body CreateExportRequest false "Export options"
// @Success      201  {object}  exportv1alpha1.VirtualMachineExport
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/export [post]
func (h *Handler) CreateExport(c *gin.Context) {
	var req CreateExportRequest
	_ = c.ShouldBindJSON(&req)

	ctx := context.Background()
	vmName := c.Param("name")

	spec := exportv1alpha1.VirtualMachineExportSpec{
		Source: corev1.TypedLocalObjectReference{
			APIGroup: strPtr("kubevirt.io"),
			Kind:     "VirtualMachine",
			Name:     vmName,
		},
	}
	if req.TokenSecretRef != "" {
		spec.TokenSecretRef = &req.TokenSecretRef
	}

	export := &exportv1alpha1.VirtualMachineExport{
		ObjectMeta: metav1.ObjectMeta{
			Name:      vmName + "-export",
			Namespace: h.clients.Namespace,
		},
		Spec: spec,
	}

	created, err := h.clients.KubeVirt.VirtualMachineExport(h.clients.Namespace).Create(ctx, export, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// GetExport godoc
// @Summary      Get the VM export object
// @Description  Returns the VirtualMachineExport resource for the given VM
// @Tags         storage
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {object}  exportv1alpha1.VirtualMachineExport
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/export [get]
func (h *Handler) GetExport(c *gin.Context) {
	ctx := context.Background()
	vmName := c.Param("name")

	export, err := h.clients.KubeVirt.VirtualMachineExport(h.clients.Namespace).Get(ctx, vmName+"-export", metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, export)
}

// DeleteExport godoc
// @Summary      Delete a VM export
// @Description  Deletes the VirtualMachineExport resource for the given VM
// @Tags         storage
// @Produce      json
// @Param        name path string true "VM name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/export [delete]
func (h *Handler) DeleteExport(c *gin.Context) {
	ctx := context.Background()
	vmName := c.Param("name")

	err := h.clients.KubeVirt.VirtualMachineExport(h.clients.Namespace).Delete(ctx, vmName+"-export", metav1.DeleteOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
