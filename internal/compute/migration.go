package compute

import (
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/mayankgongal/industrial-project/internal/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	kubevirtv1 "kubevirt.io/api/core/v1"
)

type migrationPolicyRequest struct {
	CompletionTimeoutPerGiB int64  `json:"completionTimeoutPerGiB"`
	BandwidthPerMigration   string `json:"bandwidthPerMigration"`
	AllowAutoConverge       bool   `json:"allowAutoConverge"`
	AllowPostCopy           bool   `json:"allowPostCopy"`
}

// GetMigrationStatus godoc
// @Summary      Get migration status
// @Description  Returns live migration status for a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      200
// @Failure      404  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/migration [get]
func (h *Handler) GetMigrationStatus(c *gin.Context) {
	name := c.Param("name")
	opts := &metav1.ListOptions{LabelSelector: "kubevirt.io/vmi-name=" + name}
	// VirtualMachineInstanceMigrationInterface does not accept context.Context
	migrations, err := h.clients.KubeVirt.VirtualMachineInstanceMigration(h.clients.Namespace).List(opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusOK, migrations)
}

// StartMigration godoc
// @Summary      Start live migration
// @Description  Initiates a live migration for a VirtualMachine
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      201
// @Failure      409  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/migration [post]
func (h *Handler) StartMigration(c *gin.Context) {
	name := c.Param("name")
	migrationName := fmt.Sprintf("%s-migration-%s", name, uuid.New().String()[:8])
	migration := &kubevirtv1.VirtualMachineInstanceMigration{
		ObjectMeta: metav1.ObjectMeta{
			Name:      migrationName,
			Namespace: h.clients.Namespace,
		},
		Spec: kubevirtv1.VirtualMachineInstanceMigrationSpec{
			VMIName: name,
		},
	}
	opts := &metav1.CreateOptions{}
	// VirtualMachineInstanceMigrationInterface does not accept context.Context
	created, err := h.clients.KubeVirt.VirtualMachineInstanceMigration(h.clients.Namespace).Create(migration, opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.JSON(http.StatusCreated, created)
}

// CancelMigration godoc
// @Summary      Cancel live migration
// @Description  Cancels an in-progress live migration for a VM
// @Tags         compute
// @Produce      json
// @Param        name path string true "VM name"
// @Success      204
// @Failure      404  {object}  apierrors.APIError
// @Failure      500  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/migration [delete]
func (h *Handler) CancelMigration(c *gin.Context) {
	name := c.Param("name")

	// Find active migrations for this VM
	opts := &metav1.ListOptions{LabelSelector: "kubevirt.io/vmi-name=" + name}
	migrations, err := h.clients.KubeVirt.VirtualMachineInstanceMigration(h.clients.Namespace).List(opts)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}

	if len(migrations.Items) == 0 {
		apierrors.NotFound(c, "migration", name)
		return
	}

	// Cancel the first active migration found
	migrationName := migrations.Items[0].Name
	delOpts := &metav1.DeleteOptions{}
	err = h.clients.KubeVirt.VirtualMachineInstanceMigration(h.clients.Namespace).Delete(
		migrationName, delOpts,
	)
	if err != nil {
		apierrors.K8sError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// SetMigrationPolicy godoc
// @Summary      Set migration policy
// @Description  Sets migration policy for a VirtualMachine
// @Tags         compute
// @Accept       json
// @Produce      json
// @Param        name path string true "VM name"
// @Param        body body migrationPolicyRequest true "Migration policy config"
// @Success      200
// @Failure      400  {object}  apierrors.APIError
// @Router       /compute/vms/{name}/migration/policy [put]
func (h *Handler) SetMigrationPolicy(c *gin.Context) {
	var req migrationPolicyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		apierrors.BadRequest(c, err.Error())
		return
	}
	annotations := map[string]interface{}{}
	if req.BandwidthPerMigration != "" {
		annotations["kubevirt.io/migrationBandwidth"] = req.BandwidthPerMigration
	}
	if req.CompletionTimeoutPerGiB > 0 {
		annotations["kubevirt.io/migrationCompletionTimeout"] = fmt.Sprintf("%d", req.CompletionTimeoutPerGiB)
	}
	if req.AllowAutoConverge {
		annotations["kubevirt.io/migrationAllowAutoConverge"] = "true"
	}
	if req.AllowPostCopy {
		annotations["kubevirt.io/migrationAllowPostCopy"] = "true"
	}
	patch := map[string]interface{}{
		"metadata": map[string]interface{}{
			"annotations": annotations,
		},
	}
	h.applyVMPatch(c, patch)
}
