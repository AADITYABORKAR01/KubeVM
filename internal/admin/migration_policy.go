package admin

import (
	"context"
	"net/http"

	"github.com/gin-gonic/gin"
	apierrors "github.com/mayankgongal/industrial-project/internal/errors"
	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	migrationsv1 "kubevirt.io/api/migrations/v1alpha1"
)

// CreateMigrationPolicyRequest is the request body for creating a migration policy.
type CreateMigrationPolicyRequest struct {
	Name                  string            `json:"name" binding:"required"`
	BandwidthPerMigration string            `json:"bandwidthPerMigration"`
	CompletionTimeout     int64             `json:"completionTimeoutPerGiB"`
	AllowAutoConverge     bool              `json:"allowAutoConverge"`
	AllowPostCopy         bool              `json:"allowPostCopy"`
	Selectors             map[string]string `json:"selectors"`
}

// ListMigrationPolicies godoc
// @Summary      List migration policies
// @Description  Returns all KubeVirt MigrationPolicy objects
// @Tags         admin
// @Produce      json
// @Success      200  {object}  migrationsv1.MigrationPolicyList
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/migration-policies [get]
func (h *Handler) ListMigrationPolicies(c *gin.Context) {
	ctx := context.Background()

	list, err := h.clients.KubeVirt.MigrationPolicy().List(ctx, metav1.ListOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.JSON(http.StatusOK, list)
}

// CreateMigrationPolicy godoc
// @Summary      Create a migration policy
// @Description  Creates a new KubeVirt MigrationPolicy
// @Tags         admin
// @Accept       json
// @Produce      json
// @Param        body  body  CreateMigrationPolicyRequest  true  "Migration policy spec"
// @Success      201  {object}  migrationsv1.MigrationPolicy
// @Failure      400  {object}  apierrors.APIError
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/migration-policies [post]
func (h *Handler) CreateMigrationPolicy(c *gin.Context) {
	var req CreateMigrationPolicyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}

	spec := migrationsv1.MigrationPolicySpec{}

	if req.BandwidthPerMigration != "" {
		q, err := resource.ParseQuantity(req.BandwidthPerMigration)
		if err != nil {
			apierrors.BadRequest(c, "invalid bandwidthPerMigration: "+err.Error())
			return
		}
		spec.BandwidthPerMigration = &q
	}

	if req.CompletionTimeout != 0 {
		t := req.CompletionTimeout
		spec.CompletionTimeoutPerGiB = &t
	}

	allowAutoConverge := req.AllowAutoConverge
	spec.AllowAutoConverge = &allowAutoConverge

	allowPostCopy := req.AllowPostCopy
	spec.AllowPostCopy = &allowPostCopy

	if len(req.Selectors) > 0 {
		spec.Selectors = &migrationsv1.Selectors{
			VirtualMachineInstanceSelector: migrationsv1.LabelSelector(req.Selectors),
		}
	}

	policy := &migrationsv1.MigrationPolicy{
		ObjectMeta: metav1.ObjectMeta{
			Name: req.Name,
		},
		Spec: spec,
	}

	ctx := context.Background()
	created, err := h.clients.KubeVirt.MigrationPolicy().Create(ctx, policy, metav1.CreateOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.JSON(http.StatusCreated, created)
}

// DeleteMigrationPolicy godoc
// @Summary      Delete a migration policy
// @Description  Deletes a KubeVirt MigrationPolicy by name
// @Tags         admin
// @Produce      json
// @Param        name  path  string  true  "Migration policy name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /admin/migration-policies/{name} [delete]
func (h *Handler) DeleteMigrationPolicy(c *gin.Context) {
	name := c.Param("name")
	ctx := context.Background()

	err := h.clients.KubeVirt.MigrationPolicy().Delete(ctx, name, metav1.DeleteOptions{})
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	c.Status(http.StatusNoContent)
}
