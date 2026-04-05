package storage

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	corev1 "k8s.io/api/core/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	clonev1alpha1 "kubevirt.io/api/clone/v1alpha1"
)

// CloneVMRequest is the request body for cloning a VM.
type CloneVMRequest struct {
	TargetName      string `json:"targetName" binding:"required"`
	TargetNamespace string `json:"targetNamespace"`
}

// CloneVM godoc
// @Summary      Clone a virtual machine
// @Description  Creates a VirtualMachineClone resource to clone the source VM into a new VM
// @Tags         storage
// @Accept       json
// @Produce      json
// @Param        name path string true "Source VM name"
// @Param        body body CloneVMRequest true "Clone target"
// @Success      201  {object}  clonev1alpha1.VirtualMachineClone
// @Failure      400  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /storage/vms/{name}/clone [post]
func (h *Handler) CloneVM(c *gin.Context) {
	var req CloneVMRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	ctx := context.Background()
	vmName := c.Param("name")

	targetNS := req.TargetNamespace
	if targetNS == "" {
		targetNS = h.clients.Namespace
	}

	cloneName := vmName + "-clone-" + req.TargetName

	vmClone := &clonev1alpha1.VirtualMachineClone{
		ObjectMeta: metav1.ObjectMeta{
			Name:      cloneName,
			Namespace: h.clients.Namespace,
		},
		Spec: clonev1alpha1.VirtualMachineCloneSpec{
			Source: &corev1.TypedLocalObjectReference{
				APIGroup: strPtr("kubevirt.io"),
				Kind:     "VirtualMachine",
				Name:     vmName,
			},
			Target: &corev1.TypedLocalObjectReference{
				APIGroup: strPtr("kubevirt.io"),
				Kind:     "VirtualMachine",
				Name:     req.TargetName,
			},
		},
	}

	created, err := h.clients.KubeVirt.VirtualMachineClone(h.clients.Namespace).Create(ctx, vmClone, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}
