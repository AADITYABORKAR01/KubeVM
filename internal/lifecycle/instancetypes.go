package lifecycle

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/api/resource"
	instancetypev1beta1 "kubevirt.io/api/instancetype/v1beta1"
)

// CreateInstanceTypeRequest is the request body for creating an instance type.
type CreateInstanceTypeRequest struct {
	Name   string `json:"name"   binding:"required"`
	CPU    uint32 `json:"cpu"    binding:"required"`
	Memory string `json:"memory" binding:"required"` // e.g. "2Gi"
}

// CreatePreferenceRequest is the request body for creating a preference.
type CreatePreferenceRequest struct {
	Name                 string `json:"name"                 binding:"required"`
	PreferredCPUTopology string `json:"preferredCpuTopology"` // "sockets"|"cores"|"threads"
}

// ListInstanceTypes godoc
// @Summary      List instance types
// @Description  Returns all VirtualMachineInstancetype objects in the configured namespace
// @Tags         lifecycle
// @Produce      json
// @Success      200  {object}  instancetypev1beta1.VirtualMachineInstancetypeList
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/instancetypes [get]
func (h *Handler) ListInstanceTypes(c *gin.Context) {
	ctx := context.Background()
	ns := h.clients.Namespace
	list, err := h.clients.KubeVirt.VirtualMachineInstancetype(ns).List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list)
}

// CreateInstanceType godoc
// @Summary      Create an instance type
// @Description  Creates a new VirtualMachineInstancetype
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        body body CreateInstanceTypeRequest true "Instance type spec"
// @Success      201  {object}  instancetypev1beta1.VirtualMachineInstancetype
// @Failure      400  {object}  apierrors.APIError
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/instancetypes [post]
func (h *Handler) CreateInstanceType(c *gin.Context) {
	ctx := context.Background()
	ns := h.clients.Namespace

	var req CreateInstanceTypeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	memQty, err := resource.ParseQuantity(req.Memory)
	if err != nil {
		apierrors.BadRequest(c, "invalid memory quantity: "+err.Error())
		return
	}

	it := &instancetypev1beta1.VirtualMachineInstancetype{
		ObjectMeta: metav1.ObjectMeta{
			Name:      req.Name,
			Namespace: ns,
		},
		Spec: instancetypev1beta1.VirtualMachineInstancetypeSpec{
			CPU: instancetypev1beta1.CPUInstancetype{
				Guest: req.CPU,
			},
			Memory: instancetypev1beta1.MemoryInstancetype{
				Guest: memQty,
			},
		},
	}

	created, err := h.clients.KubeVirt.VirtualMachineInstancetype(ns).Create(ctx, it, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// GetInstanceType godoc
// @Summary      Get an instance type
// @Description  Returns a specific VirtualMachineInstancetype
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "Instance type name"
// @Success      200  {object}  instancetypev1beta1.VirtualMachineInstancetype
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/instancetypes/{name} [get]
func (h *Handler) GetInstanceType(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	it, err := h.clients.KubeVirt.VirtualMachineInstancetype(ns).Get(ctx, name, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, it)
}

// DeleteInstanceType godoc
// @Summary      Delete an instance type
// @Description  Deletes a VirtualMachineInstancetype
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "Instance type name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/instancetypes/{name} [delete]
func (h *Handler) DeleteInstanceType(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachineInstancetype(ns).Delete(ctx, name, metav1.DeleteOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// ListPreferences godoc
// @Summary      List preferences
// @Description  Returns all VirtualMachinePreference objects in the configured namespace
// @Tags         lifecycle
// @Produce      json
// @Success      200  {object}  instancetypev1beta1.VirtualMachinePreferenceList
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/preferences [get]
func (h *Handler) ListPreferences(c *gin.Context) {
	ctx := context.Background()
	ns := h.clients.Namespace
	list, err := h.clients.KubeVirt.VirtualMachinePreference(ns).List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list)
}

// CreatePreference godoc
// @Summary      Create a preference
// @Description  Creates a new VirtualMachinePreference
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        body body CreatePreferenceRequest true "Preference spec"
// @Success      201  {object}  instancetypev1beta1.VirtualMachinePreference
// @Failure      400  {object}  apierrors.APIError
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/preferences [post]
func (h *Handler) CreatePreference(c *gin.Context) {
	ctx := context.Background()
	ns := h.clients.Namespace

	var req CreatePreferenceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	pref := &instancetypev1beta1.VirtualMachinePreference{
		ObjectMeta: metav1.ObjectMeta{
			Name:      req.Name,
			Namespace: ns,
		},
		Spec: instancetypev1beta1.VirtualMachinePreferenceSpec{},
	}

	if req.PreferredCPUTopology != "" {
		topology := instancetypev1beta1.PreferredCPUTopology(req.PreferredCPUTopology)
		pref.Spec.CPU = &instancetypev1beta1.CPUPreferences{
			PreferredCPUTopology: &topology,
		}
	}

	created, err := h.clients.KubeVirt.VirtualMachinePreference(ns).Create(ctx, pref, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// DeletePreference godoc
// @Summary      Delete a preference
// @Description  Deletes a VirtualMachinePreference
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "Preference name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/preferences/{name} [delete]
func (h *Handler) DeletePreference(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachinePreference(ns).Delete(ctx, name, metav1.DeleteOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
