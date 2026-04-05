package lifecycle

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

// RunStrategyResponse is the response for GetRunStrategy.
type RunStrategyResponse struct {
	Strategy kubevirtv1.VirtualMachineRunStrategy `json:"strategy"`
}

// SetRunStrategyRequest is the request body for SetRunStrategy.
type SetRunStrategyRequest struct {
	Strategy string `json:"strategy" binding:"required"`
}

// RolloutStrategyResponse is the response for GetRolloutStrategy.
type RolloutStrategyResponse struct {
	Strategy string `json:"strategy"`
}

// SetRolloutStrategyRequest is the request body for SetRolloutStrategy.
type SetRolloutStrategyRequest struct {
	Strategy string `json:"strategy" binding:"required"`
}

var validRunStrategies = map[string]bool{
	"Always":          true,
	"RerunOnFailure":  true,
	"Manual":          true,
	"Halted":          true,
	"Once":            true,
}

var validRolloutStrategies = map[string]bool{
	"Stage":      true,
	"LiveUpdate": true,
}

// GetRunStrategy godoc
// @Summary      Get the run strategy of a virtual machine
// @Description  Returns the current runStrategy field of a VirtualMachine
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {object}  RunStrategyResponse
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/strategy [get]
func (h *Handler) GetRunStrategy(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace

	vm, err := h.clients.KubeVirt.VirtualMachine(ns).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	strategy, err := vm.RunStrategy()
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}
	c.JSON(http.StatusOK, RunStrategyResponse{Strategy: strategy})
}

// SetRunStrategy godoc
// @Summary      Set the run strategy of a virtual machine
// @Description  Patches spec.runStrategy on a VirtualMachine
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        name path string              true "VM name"
// @Param        body body  SetRunStrategyRequest true "Run strategy"
// @Success      200  {object}  kubevirtv1.VirtualMachine
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/strategy [put]
func (h *Handler) SetRunStrategy(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace

	var req SetRunStrategyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	if !validRunStrategies[req.Strategy] {
		apierrors.BadRequest(c, "invalid run strategy: "+req.Strategy+"; valid values: Always, RerunOnFailure, Manual, Halted, Once")
		return
	}

	patch := map[string]interface{}{
		"spec": map[string]interface{}{
			"running":     nil,
			"runStrategy": req.Strategy,
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}
	updated, err := h.clients.KubeVirt.VirtualMachine(ns).Patch(
		ctx, name, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// GetRolloutStrategy godoc
// @Summary      Get the rollout strategy of a virtual machine
// @Description  Returns the current updateVolumesStrategy field of a VirtualMachine
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200  {object}  RolloutStrategyResponse
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/rollout [get]
func (h *Handler) GetRolloutStrategy(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace

	vm, err := h.clients.KubeVirt.VirtualMachine(ns).Get(ctx, name, &metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	strategy := ""
	if vm.Annotations != nil {
		if s, ok := vm.Annotations["kubevirt.io/vmRolloutStrategy"]; ok {
			strategy = s
		}
	}
	c.JSON(http.StatusOK, RolloutStrategyResponse{Strategy: strategy})
}

// SetRolloutStrategy godoc
// @Summary      Set the rollout strategy of a virtual machine
// @Description  Patches spec.updateVolumesStrategy on a VirtualMachine
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        name path string                 true "VM name"
// @Param        body body  SetRolloutStrategyRequest true "Rollout strategy"
// @Success      200  {object}  kubevirtv1.VirtualMachine
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/vms/{name}/rollout [put]
func (h *Handler) SetRolloutStrategy(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace

	var req SetRolloutStrategyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	if !validRolloutStrategies[req.Strategy] {
		apierrors.BadRequest(c, "invalid rollout strategy: "+req.Strategy+"; valid values: Stage, LiveUpdate")
		return
	}

	// updateVolumesStrategy is not a field in kubevirt.io/api v1.2.0 VirtualMachineSpec;
	// patch via annotations as a best-effort until the field is available.
	patch := map[string]interface{}{
		"metadata": map[string]interface{}{
			"annotations": map[string]interface{}{
				"kubevirt.io/vmRolloutStrategy": req.Strategy,
			},
		},
	}
	patchBytes, err := json.Marshal(patch)
	if err != nil {
		apierrors.InternalError(c, err)
		return
	}
	updated, err := h.clients.KubeVirt.VirtualMachine(ns).Patch(
		ctx, name, types.MergePatchType, patchBytes, &metav1.PatchOptions{},
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}
