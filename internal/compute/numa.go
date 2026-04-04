package compute

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
)

type numaRequest struct {
	GuestMappingPassthrough bool `json:"guestMappingPassthrough"`
}

// GetNUMA godoc
// @Summary      Get NUMA topology
// @Description  Returns NUMA configuration of a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/numa [get]
func (h *Handler) GetNUMA(c *gin.Context) {
	ctx := context.Background()
	opts := &metav1.GetOptions{}
	vm, err := h.clients.KubeVirt.VirtualMachine(h.clients.Namespace).Get(ctx, c.Param("name"), opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	// Guard against nil CPU to avoid a nil-pointer panic.
	if vm.Spec.Template.Spec.Domain.CPU == nil {
		c.JSON(http.StatusOK, gin.H{})
		return
	}
	c.JSON(http.StatusOK, vm.Spec.Template.Spec.Domain.CPU.NUMA)
}

// SetNUMA godoc
// @Summary      Set NUMA topology
// @Description  Configures NUMA topology for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body numaRequest true "NUMA config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/numa [put]
func (h *Handler) SetNUMA(c *gin.Context) {
	var req numaRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	var numaConfig interface{}
	if req.GuestMappingPassthrough {
		numaConfig = map[string]interface{}{"guestMappingPassthrough": map[string]interface{}{}}
	} else {
		numaConfig = nil
	}
	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"template": map[string]interface{}{
				"spec": map[string]interface{}{
					"domain": map[string]interface{}{
						"cpu": map[string]interface{}{"numa": numaConfig},
					},
				},
			},
		},
	}
	h.applyVMPatch(c, patch)
}
