package lifecycle

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
	poolv1 "kubevirt.io/api/pool/v1alpha1"
)

// CreatePoolRequest is the request body for creating a VM pool.
type CreatePoolRequest struct {
	Name     string `json:"name"     binding:"required"`
	Replicas int32  `json:"replicas" binding:"required"`
}

// ListPools godoc
// @Summary      List VM pools
// @Description  Returns all VirtualMachinePool objects in the configured namespace
// @Tags         lifecycle
// @Produce      json
// @Success      200  {object}  poolv1.VirtualMachinePoolList
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/pools [get]
func (h *Handler) ListPools(c *gin.Context) {
	ctx := context.Background()
	ns := h.clients.Namespace
	list, err := h.clients.KubeVirt.VirtualMachinePool(ns).List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, list)
}

// CreatePool godoc
// @Summary      Create a VM pool
// @Description  Creates a new VirtualMachinePool
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        body body CreatePoolRequest true "Pool spec"
// @Success      201  {object}  poolv1.VirtualMachinePool
// @Failure      400  {object}  apierrors.APIError
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/pools [post]
func (h *Handler) CreatePool(c *gin.Context) {
	ctx := context.Background()
	ns := h.clients.Namespace

	var req CreatePoolRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	replicas := req.Replicas
	pool := &poolv1.VirtualMachinePool{
		ObjectMeta: metav1.ObjectMeta{
			Name:      req.Name,
			Namespace: ns,
		},
		Spec: poolv1.VirtualMachinePoolSpec{
			Replicas: &replicas,
			Selector: &metav1.LabelSelector{
				MatchLabels: map[string]string{
					"kubevirt.io/pool": req.Name,
				},
			},
			VirtualMachineTemplate: &poolv1.VirtualMachineTemplateSpec{
				ObjectMeta: metav1.ObjectMeta{
					Labels: map[string]string{
						"kubevirt.io/pool": req.Name,
					},
				},
				Spec: kubevirtv1.VirtualMachineSpec{
					RunStrategy: func() *kubevirtv1.VirtualMachineRunStrategy {
						s := kubevirtv1.RunStrategyAlways
						return &s
					}(),
					Template: &kubevirtv1.VirtualMachineInstanceTemplateSpec{
						ObjectMeta: metav1.ObjectMeta{
							Labels: map[string]string{
								"kubevirt.io/pool": req.Name,
							},
						},
						Spec: kubevirtv1.VirtualMachineInstanceSpec{
							Domain: kubevirtv1.DomainSpec{},
						},
					},
				},
			},
		},
	}

	created, err := h.clients.KubeVirt.VirtualMachinePool(ns).Create(ctx, pool, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// GetPool godoc
// @Summary      Get a VM pool
// @Description  Returns a specific VirtualMachinePool
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "Pool name"
// @Success      200  {object}  poolv1.VirtualMachinePool
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/pools/{name} [get]
func (h *Handler) GetPool(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	pool, err := h.clients.KubeVirt.VirtualMachinePool(ns).Get(ctx, name, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, pool)
}

// UpdatePool godoc
// @Summary      Update a VM pool
// @Description  Replaces a VirtualMachinePool with the provided spec
// @Tags         lifecycle
// @Accept       json
// @Produce      json
// @Param        name path string          true "Pool name"
// @Param        body body CreatePoolRequest true "Updated pool spec"
// @Success      200  {object}  poolv1.VirtualMachinePool
// @Failure      400  {object}  apierrors.APIError
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/pools/{name} [put]
func (h *Handler) UpdatePool(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace

	var req CreatePoolRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	existing, err := h.clients.KubeVirt.VirtualMachinePool(ns).Get(ctx, name, metav1.GetOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	replicas := req.Replicas
	existing.Spec.Replicas = &replicas

	updated, err := h.clients.KubeVirt.VirtualMachinePool(ns).Update(ctx, existing, metav1.UpdateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, updated)
}

// DeletePool godoc
// @Summary      Delete a VM pool
// @Description  Deletes a VirtualMachinePool
// @Tags         lifecycle
// @Produce      json
// @Param        name path string true "Pool name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /lifecycle/pools/{name} [delete]
func (h *Handler) DeletePool(c *gin.Context) {
	ctx := context.Background()
	name := c.Param("name")
	ns := h.clients.Namespace
	if err := h.clients.KubeVirt.VirtualMachinePool(ns).Delete(ctx, name, metav1.DeleteOptions{}); err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
